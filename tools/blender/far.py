"""The buildings seen from afar: for every building file in an index (not the later ages' fronts, not the keep's
looks), a thinned copy '<file>_far.glb' of its body (moving parts and smoke left out: from afar the near model's
are used), and the index entry gets "far" and "farTriangles". The town view draws it once the camera is far off.

    bl/bin/python -I tools/blender/far.py public/buildings [kind ...]

Thinned by collapsing edges to FAR_SHARE of the triangles (never below FAR_MIN): at 160 m and more a building is
a few dozen pixels across, its window frames and barrels are not seen, its masses and colours are."""

import json
import os
import sys

import bpy

FAR_SHARE = 0.22
FAR_MIN = 300
MOVING = ("sails", "wheel", "leaf_l", "leaf_r")


def thin(path_in: str, path_out: str) -> int:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=path_in)
    bodies = [o for o in bpy.context.scene.objects if o.type == "MESH" and not o.name.startswith(MOVING)]
    for o in list(bpy.context.scene.objects):
        if o not in bodies:
            bpy.data.objects.remove(o, do_unlink=True)
    bpy.ops.object.select_all(action="DESELECT")
    for o in bodies:
        o.select_set(True)
    bpy.context.view_layer.objects.active = bodies[0]
    if len(bodies) > 1:
        bpy.ops.object.join()
    body = bpy.context.view_layer.objects.active
    tris = sum(len(p.vertices) - 2 for p in body.data.polygons)
    target = max(FAR_MIN, int(tris * FAR_SHARE))
    if tris > target:
        mod = body.modifiers.new("thin", "DECIMATE")
        mod.decimate_type = "COLLAPSE"
        mod.ratio = target / tris
        mod.use_collapse_triangulate = True
        bpy.ops.object.modifier_apply(modifier=mod.name)
    tris = sum(len(p.vertices) - 2 for p in body.data.polygons)
    # No normals: the game computes them (flat, as a thinned box model wants), and the file is a third smaller.
    bpy.ops.export_scene.gltf(filepath=path_out, export_format="GLB", export_yup=True, export_apply=True, export_materials="EXPORT", export_normals=False, export_texcoords=False, export_extras=False)
    return tris


def main() -> None:
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
    out = args[0]
    only = set(args[1:])
    index_path = os.path.join(out, "index.json")
    index = json.load(open(index_path))
    for key, entry in index.items():
        kind = key.split(":")[0]
        if entry.get("front") or kind in ("keepkit", "keep", "camp", "fortress", "gate", "wall") or (only and kind not in only):
            continue
        name = entry["file"][:-4] + "_far.glb"
        tris = thin(os.path.join(out, entry["file"]), os.path.join(out, name))
        entry["far"] = name
        entry["farTriangles"] = tris
        print(f"{key}: {entry['triangles']} -> {tris}")
    with open(index_path, "w") as f:
        json.dump(dict(sorted(index.items())), f, indent=1)


main()
