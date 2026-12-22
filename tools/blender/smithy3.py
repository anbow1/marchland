"""The smithy's third level: the level-2 model (it came from elsewhere, see convert.py) with a second forge of our own
kit built on: a storey over its low shed and a great double stack behind it.

    bl/bin/python tools/blender/smithy3.py public/buildings     (then far.py public/buildings smithy)

The borrowed model is thinned a little to make room for it within the budget."""

import json
import os
import sys

import bpy

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import Kit, export_glb  # noqa: E402
from parts import ASHLAR, BEAM, EMBER, PLASTER, RUBBLE, SOOT, at, block, gables, roof, window  # noqa: E402

BUDGET = 12000
# The shed's plan in the borrowed model (m): the new storey stands on it.
SHED_X, SHED_Y, SHED_SX, SHED_SY, SHED_TOP = -2.5, 0.75, 3.3, 3.5, 2.5


def annex(k: Kit) -> None:
    m = k.mark()
    block(k, SHED_SX, SHED_SY, SHED_TOP, 2.6, PLASTER, True, front=[(-1.15, -0.45), (0.45, 1.15)])
    for x in (-0.8, 0.8):
        window(k, x, -SHED_SY / 2, SHED_TOP + 1.2, w=0.6, h=0.8)
    # The borrowed roof's own colour.
    ridge = roof(k, SHED_SX, SHED_SY, SHED_TOP + 2.6, 45, 0.4, 0.25, 0.2, "tiles#c26a4a")
    gables(k, SHED_SX, SHED_SY, SHED_TOP + 2.6, ridge, PLASTER)
    k.move_since(m, at(SHED_X, SHED_Y))
    # The second forge's stack: a broad stone foot with its mouth to the west, two flues side by side.
    x, y, top = -2.5, 4.0, ridge + 1.6
    k.box(x, y, 0, 2.6, 1.7, 3.4, RUBBLE)
    k.box(x, y, 3.4, 2.75, 1.85, 0.2, ASHLAR)
    k.box(x - 1.32, y, 0.5, 0.08, 0.9, 0.9, SOOT)
    k.box(x - 1.36, y, 0.55, 0.06, 0.6, 0.3, EMBER)
    for dx in (-0.6, 0.6):
        k.box(x + dx, y, 3.6, 0.95, 1.1, top - 3.6, RUBBLE)
        k.box(x + dx, y, top, 1.1, 1.25, 0.18, ASHLAR)
        k.smoke.append((x + dx, y, top + 0.3))
    k.box(x, y - 0.95, 2.9, 2.6, 0.2, 0.2, BEAM)


def main() -> None:
    out = sys.argv[-1]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=os.path.join(out, "smithy_2.glb"))
    body = next(o for o in bpy.context.scene.objects if o.type == "MESH")
    k = Kit(seed=3)
    annex(k)
    have = sum(len(p.vertices) - 2 for p in body.data.polygons)
    room = BUDGET - k.triangles()
    if have > room:
        bpy.context.view_layer.objects.active = body
        mod = body.modifiers.new("thin", "DECIMATE")
        mod.ratio = room / have
        bpy.ops.object.modifier_apply(modifier=mod.name)
    added = k.to_object("annex")
    smokes = sum(1 for o in bpy.context.scene.objects if o.type == "EMPTY")
    for i, at_ in enumerate(k.smoke):
        empty = bpy.data.objects.new(f"smoke_{smokes + i}", None)
        empty.location = at_
        bpy.context.scene.collection.objects.link(empty)
    bpy.ops.object.select_all(action="DESELECT")
    added.select_set(True)
    body.select_set(True)
    bpy.context.view_layer.objects.active = body
    bpy.ops.object.join()
    body.name = "smithy_3"
    export_glb(os.path.join(out, "smithy_3.glb"))
    index_path = os.path.join(out, "index.json")
    index = json.load(open(index_path))
    index["smithy:3"]["triangles"] = sum(len(p.vertices) - 2 for p in body.data.polygons)
    with open(index_path, "w") as f:
        json.dump(dict(sorted(index.items())), f, indent=1)
    print("smithy 3:", index["smithy:3"]["triangles"], "triangles")


main()
