"""Builds Marchland's buildings as .glb files and an index of them.

    bl/bin/python tools/blender/build.py public/buildings              # every kind, levels 1-5
    bl/bin/python tools/blender/build.py public/buildings woodcutter   # one kind

Levels 4 and 5 (the second and third ages) are only that age's machines and street furniture, set before the
level-3 building's front (era.py era_front): the game joins them to the level-3 model and dresses both in the
age's surfaces (townView.ts), so the download holds each building once. Their index entries say "front": true.
The smithy and the watchtower are not built here at level 3 (their models came from elsewhere): no fronts.

Each file holds the building (one mesh, materials named after the game's surfaces), its moving parts
as further meshes named after the part (origin at the pivot), and empties named 'smoke' where smoke
rises. index.json lists the files with their triangle counts."""

import json
import os
import sys

import bpy

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from buildings import BUILDERS  # noqa: E402
from era import ERA_BUILDERS, bounds, era_front  # noqa: E402
from town import TOWN_BUILDERS, camp, house_b  # noqa: E402
from kit import Kit, export_glb  # noqa: E402

BUDGET = 12000
BUILDERS.update(ERA_BUILDERS)
BUILDERS.update(TOWN_BUILDERS)
# Not a building of a town: the invader's camp of the campaign (one look).
BUILDERS["camp"] = camp
# Kinds built at other levels than 1-5: the keep's own looks (level 3 is the Buckstone castle, keep_1.glb).
LEVELS = {"keepkit": (1, 2, 4, 5), "smithy": (1, 2, 3), "tower": (1, 2, 3), "camp": (1,)}
# Second looks (every other one of the kind in a town): built at levels 1-3 as '<kind>_<level>b.glb', key '<kind>:<level>b';
# at 4 and 5 the second look's level 3 takes the same front.
VARIANTS = {"house": house_b}


def build_with(builder, kind: str, level: int, path: str) -> int:
    """One file from a given builder (a second look), its moving parts and smoke as in build()."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    k = Kit(seed=sum(map(ord, kind)) * 11 + level)
    moving = builder(k, level)
    tris = k.triangles()
    k.to_object(f"{kind}_{level}b")
    for name, (part, pivot) in moving.items():
        tris += part.triangles()
        obj = part.to_object(name)
        obj.location = pivot
    for i, (x, y, z) in enumerate(k.smoke):
        empty = bpy.data.objects.new(f"smoke_{i}", None)
        empty.location = (x, y, z)
        bpy.context.scene.collection.objects.link(empty)
    export_glb(path)
    return tris


def build(kind: str, level: int, path: str) -> int:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    k = Kit(seed=sum(map(ord, kind)) * 7 + level)
    if level >= 4 and kind not in ("keepkit", "camp"):
        whole = Kit(seed=sum(map(ord, kind)) * 7 + 3)
        own = BUILDERS[kind](whole, 3)
        moving = era_front(k, kind, level, has_mover=bool(own), box=bounds(whole))
        whole.bm.free()
    else:
        moving = BUILDERS[kind](k, level)
    tris = k.triangles()
    k.to_object(f"{kind}_{level}")
    for name, (part, pivot) in moving.items():
        tris += part.triangles()
        obj = part.to_object(name)
        obj.location = pivot
    for i, (x, y, z) in enumerate(k.smoke):
        empty = bpy.data.objects.new(f"smoke_{i}", None)
        empty.location = (x, y, z)
        bpy.context.scene.collection.objects.link(empty)
    export_glb(path)
    return tris


def main() -> None:
    out = sys.argv[1]
    kinds = sys.argv[2:] or [k for k in BUILDERS if k not in LEVELS]
    os.makedirs(out, exist_ok=True)
    index_path = os.path.join(out, "index.json")
    index = json.load(open(index_path)) if os.path.exists(index_path) else {}
    for kind in kinds:
        for level in LEVELS.get(kind, (1, 2, 3, 4, 5)):
            name = f"{kind}_{level}.glb"
            tris = build(kind, level, os.path.join(out, name))
            index[f"{kind}:{level}"] = {"file": name, "triangles": tris, **({"front": True} if level >= 4 and kind != "keepkit" else {})}
            flag = "" if tris <= BUDGET else f"  OVER BUDGET ({BUDGET})"
            print(f"{kind} {level}: {tris} triangles{flag}")
        if kind in VARIANTS:
            for level in (1, 2, 3):
                name = f"{kind}_{level}b.glb"
                tris = build_with(VARIANTS[kind], kind, level, os.path.join(out, name))
                index[f"{kind}:{level}b"] = {"file": name, "triangles": tris}
                print(f"{kind} {level}b: {tris} triangles")
    with open(index_path, "w") as f:
        json.dump(dict(sorted(index.items())), f, indent=1)


main()
