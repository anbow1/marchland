"""Puts real weapon and shield models into a skinned soldier in place of the game's own box-built ones.

    python3 -I tools/weapons.py polearm <soldier.json> <weapon prop.json> <out.json> [--pick middle] [--tip steel|narrow] [--flip]
    python3 -I tools/weapons.py shield <soldier.json> <shield prop.json> <out.json> [--team 0.6] [--flip]
    python3 -I tools/weapons.py canon <weapon prop.json> <out.json> polearm|shield [--pick middle] [--tip steel|narrow] [--flip]

A soldier made by rigged.py carries his polearm on the bone 'Sword_joint' and his shield on 'Shield_joint': boxes
bound to the bone alone, in the rest pose. Those vertices are found, their extent taken (the polearm's line from
butt to steel head, the shield's plane and its flat top), and they give way to the prop baked by prop.py: turned so
its length (or its face) lies the same way, scaled to the same size, bound to the same bone. The box-built parts in
the side's colour (a pike's pennon) stay. 'canon' writes the prop alone turned to the game's frame for weapons
(length along -Z, the point forward; a shield's face up +Y, its point towards +Z), for the code-built figures.

Only the soldier's own files are read and written; the props come from prop.py. Standard library only."""

import json
import math
import sys


def load(path):
    with open(path) as f:
        return json.load(f)


def islands(tris, n):
    parent = list(range(n))

    def find(a):
        while parent[a] != a:
            parent[a] = parent[parent[a]]
            a = parent[a]
        return a

    for i in range(0, len(tris), 3):
        a, b, c = find(tris[i]), find(tris[i + 1]), find(tris[i + 2])
        parent[b] = a
        parent[find(c)] = a
    groups = {}
    for v in range(n):
        groups.setdefault(find(v), []).append(v)
    return list(groups.values())


def pick_middle(prop):
    """A file of several weapons side by side: the pieces grouped by where they stand across, the middle group kept."""
    P = prop["positions"]
    n = len(P) // 3
    parts = islands(prop["triangles"], n)
    # The axis the weapons stand side by side along: the wider of the two short ones.
    ext = [max(P[i::3]) - min(P[i::3]) for i in range(3)]
    long_axis = ext.index(max(ext))
    across = max((k for k in range(3) if k != long_axis), key=lambda k: ext[k])
    centres = sorted((sum(P[v * 3 + across] for v in part) / len(part), idx) for idx, part in enumerate(parts))
    clusters, current, last = [], [], None
    for c, idx in centres:
        if last is not None and c - last > 0.15 * ext[across]:
            clusters.append(current)
            current = []
        current.append(idx)
        last = c
    clusters.append(current)
    keep = set(v for idx in clusters[len(clusters) // 2] for v in parts[idx])
    return subset(prop, keep)


def subset(prop, keep):
    order = sorted(keep)
    remap = {v: i for i, v in enumerate(order)}
    out = {k: v for k, v in prop.items() if k not in ("positions", "normals", "colours", "triangles")}
    for key in ("positions", "normals", "colours"):
        out[key] = [prop[key][v * 3 + k] for v in order for k in range(3)]
    t = prop["triangles"]
    out["triangles"] = [remap[t[i + j]] for i in range(0, len(t), 3) if all(t[i + j] in remap for j in range(3)) for j in range(3)]
    return out


def steelness(c):
    """How much a colour reads as steel: bright and without hue."""
    lo, hi = min(c), max(c)
    return hi - 3 * (hi - lo)


def canon(prop, kind, tip="steel", flip=False):
    """The prop in the weapons' frame: a polearm's length along Z, the point at -Z, its width along X; a shield's face
    along +Y (the side the boss stands out on), its long axis along Z with the narrower end (the point) at +Z."""
    P = prop["positions"]
    N = prop["normals"]
    C = prop["colours"]
    n = len(P) // 3
    lo = [min(P[k::3]) for k in range(3)]
    hi = [max(P[k::3]) for k in range(3)]
    mid = [(lo[k] + hi[k]) / 2 for k in range(3)]
    ext = [hi[k] - lo[k] for k in range(3)]
    order = sorted(range(3), key=lambda k: ext[k])  # thin, middle, long
    thin, middle, long_ = order
    if kind == "polearm":
        axes = {"z": long_, "x": middle, "y": thin}
    else:
        axes = {"y": thin, "z": long_, "x": middle}
    pts = [[P[v * 3 + axes["x"]] - mid[axes["x"]], P[v * 3 + axes["y"]] - mid[axes["y"]], P[v * 3 + axes["z"]] - mid[axes["z"]]] for v in range(n)]
    nrm = [[N[v * 3 + axes["x"]], N[v * 3 + axes["y"]], N[v * 3 + axes["z"]]] for v in range(n)]
    half = ext[axes["z"]] / 2
    end = lambda sign: [v for v in range(n) if pts[v][2] * sign > half * 0.8]  # noqa: E731
    sz = 1
    if kind == "polearm":
        if tip == "steel":
            # The point is the end whose colour reads most as steel.
            s = lambda vs: sum(steelness(C[v * 3:v * 3 + 3]) for v in vs) / max(1, len(vs))  # noqa: E731
            sz = -1 if s(end(-1)) >= s(end(1)) else 1
        else:
            # The point is the narrower end (a sabre's hilt has its guard).
            w = lambda vs: max((abs(pts[v][0]) for v in vs), default=0)  # noqa: E731
            sz = -1 if w(end(-1)) <= w(end(1)) else 1
        # Turned so the point lies at -Z.
        sz = -sz
    else:
        w = lambda vs: max((abs(pts[v][0]) for v in vs), default=0)  # noqa: E731
        # The point at +Z: the narrower end.
        sz = 1 if w(end(1)) <= w(end(-1)) else -1
    if flip:
        sz = -sz
    sy = 1
    if kind == "shield":
        # The face up: the side the boss stands out further on.
        up = max(p[1] for p in pts)
        down = -min(p[1] for p in pts)
        sy = 1 if up >= down else -1
    # A turn of 180° about the right axis keeps the handedness (and the triangles' winding).
    def turn(p):
        x, y, z = p
        if sz < 0 and sy < 0:
            return [x, -y, -z]
        if sz < 0:
            return [-x, y, -z]
        if sy < 0:
            return [-x, -y, z]
        return [x, y, z]

    # Mapping the old axes onto x, y, z may mirror the model: then one axis flips back.
    det = sign_of_perm([axes["x"], axes["y"], axes["z"]])
    out_p = [turn(p) for p in pts]
    out_n = [turn(q) for q in nrm]
    tris = list(prop["triangles"])
    if det < 0:
        out_p = [[-p[0], p[1], p[2]] for p in out_p]
        out_n = [[-q[0], q[1], q[2]] for q in out_n]
    return {"positions": out_p, "normals": out_n, "colours": [C[v * 3:v * 3 + 3] for v in range(n)], "triangles": tris, "size": [ext[axes["x"]], ext[axes["y"]], ext[axes["z"]]]}


def sign_of_perm(p):
    inversions = sum(1 for i in range(3) for j in range(i + 1, 3) if p[i] > p[j])
    return -1 if inversions % 2 else 1


def joint_vertices(soldier, joint):
    bone = soldier["bones"].index(joint)
    n = len(soldier["positions"]) // 3
    return [v for v in range(n) if soldier["skin"][v * 4] == bone and soldier["weights"][v * 4] > 0.99], bone


def replace(soldier, joint, weapon, place, team_of=lambda pos, nrm: 0.0, keep_team=True):
    """Drops the joint's box-built parts (but those in the side's colour, `keep_team`) and adds the weapon, each
    vertex put by `place` (canon frame -> soldier rest frame) and bound to the joint's bone."""
    old, bone = joint_vertices(soldier, joint)
    S = soldier["surface"]
    drop = set(v for v in old if not (keep_team and S[v * 3 + 2] > 0.5))
    t = soldier["triangles"]
    soldier["triangles"] = [t[i + j] for i in range(0, len(t), 3) if not any(t[i + j] in drop for j in range(3)) for j in range(3)]
    base = len(soldier["positions"]) // 3
    for p, q, c in zip(weapon["positions"], weapon["normals"], weapon["colours"]):
        wp, wn = place(p, q)
        soldier["positions"] += [round(x, 4) for x in wp]
        soldier["normals"] += [round(x, 4) for x in wn]
        soldier["colours"] += [round(x, 4) for x in c]
        metal = 1.0 if steelness(c) > 0.12 else 0.0
        soldier["surface"] += [metal, 0.45 if metal else 0.8, team_of(wp, wn)]
        soldier["skin"] += [bone, 0, 0, 0]
        soldier["weights"] += [1.0, 0.0, 0.0, 0.0]
    soldier["triangles"] += [base + i for i in weapon["triangles"]]
    return len(drop)


def extent(soldier, verts):
    P = soldier["positions"]
    lo = [min(P[v * 3 + k] for v in verts) for k in range(3)]
    hi = [max(P[v * 3 + k] for v in verts) for k in range(3)]
    return lo, hi


def normalized(v):
    l = math.sqrt(sum(x * x for x in v)) or 1
    return [x / l for x in v]


def cross(a, b):
    return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]


def frame_place(origin, ax, ay, az, scale, across=None):
    # `across`: a thinner scale for the weapon's width and depth (a pike 1:23 in its file is 1:100 in life).
    side = scale if across is None else across

    def place(p, q):
        wp = [origin[k] + p[0] * ax[k] * side + p[1] * ay[k] * side + p[2] * az[k] * scale for k in range(3)]
        wn = normalized([q[0] * ax[k] + q[1] * ay[k] + q[2] * az[k] for k in range(3)])
        return wp, wn

    return place


# A shaft no thicker than this across (m): twice a real pike's, so it reads from a strategy camera.
MAX_THICK_M = 0.07


def arm_polearm(soldier, weapon):
    verts, _ = joint_vertices(soldier, "Sword_joint")
    lo, hi = extent(soldier, verts)
    ext = [hi[k] - lo[k] for k in range(3)]
    axis = ext.index(max(ext))
    # The steel end: where the metal parts are.
    S = soldier["surface"]
    P = soldier["positions"]
    metal = [v for v in verts if S[v * 3] > 0.5 and S[v * 3 + 2] < 0.5] or verts
    centre = [(lo[k] + hi[k]) / 2 for k in range(3)]
    tip_side = 1 if sum(P[v * 3 + axis] for v in metal) / len(metal) > centre[axis] else -1
    # The weapon's -Z (its point) along the polearm towards the steel end.
    az = [0.0, 0.0, 0.0]
    az[axis] = -tip_side
    ay = [0.0, 1.0, 0.0] if axis != 1 else [0.0, 0.0, 1.0]
    ax = cross(ay, az)
    scale = ext[axis] / weapon["size"][2]
    across = min(scale, MAX_THICK_M / max(weapon["size"][0], weapon["size"][1]))
    return replace(soldier, "Sword_joint", weapon, frame_place(centre, ax, ay, az, scale, across))


def arm_shield(soldier, weapon, team):
    verts, _ = joint_vertices(soldier, "Shield_joint")
    lo, hi = extent(soldier, verts)
    ext = [hi[k] - lo[k] for k in range(3)]
    thin = ext.index(min(ext))
    long_ = ext.index(max(ext))
    centre = [(lo[k] + hi[k]) / 2 for k in range(3)]
    S = soldier["surface"]
    P = soldier["positions"]
    # The face is the side the box-built face in the side's colour lay on; the point where the outline narrows.
    face = [v for v in verts if S[v * 3 + 2] > 0.5] or verts
    face_side = 1 if sum(P[v * 3 + thin] for v in face) / len(face) >= centre[thin] else -1
    span = lambda sign: max((abs(P[v * 3 + 3 - thin - long_] - centre[3 - thin - long_]) for v in verts if (P[v * 3 + long_] - centre[long_]) * sign > ext[long_] * 0.35), default=0)  # noqa: E731
    point_side = 1 if span(1) <= span(-1) else -1
    ay = [0.0, 0.0, 0.0]
    ay[thin] = face_side
    az = [0.0, 0.0, 0.0]
    az[long_] = point_side
    ax = cross(ay, az)
    scale = max(ext[long_] / weapon["size"][2], ext[3 - thin - long_] / weapon["size"][0])
    up = ay

    def team_of(_pos, nrm):
        return team if sum(nrm[k] * up[k] for k in range(3)) > 0.5 else 0.0

    return replace(soldier, "Shield_joint", weapon, frame_place(centre, ax, ay, az, scale), team_of, keep_team=False)


def main():
    args = sys.argv[1:]
    mode = args[0]

    def option(name, default=None):
        return args[args.index(name) + 1] if name in args else default

    flip = "--flip" in args
    if mode == "canon":
        prop = load(args[1])
        if option("--pick") == "middle":
            prop = pick_middle(prop)
        weapon = canon(prop, args[3], option("--tip", "steel"), flip)
        out = {"source": prop.get("source", ""), "size": [round(x, 4) for x in weapon["size"]], "positions": [round(x, 4) for p in weapon["positions"] for x in p], "normals": [round(x, 4) for p in weapon["normals"] for x in p], "colours": [x for c in weapon["colours"] for x in c], "triangles": weapon["triangles"]}
        with open(args[2], "w") as f:
            json.dump(out, f, separators=(",", ":"))
        print(f"canon: {len(weapon['positions'])} vertices, size {out['size']}")
        return
    soldier = load(args[1])
    prop = load(args[2])
    if option("--pick") == "middle":
        prop = pick_middle(prop)
    weapon = canon(prop, "polearm" if mode == "polearm" else "shield", option("--tip", "steel"), flip)
    dropped = arm_polearm(soldier, weapon) if mode == "polearm" else arm_shield(soldier, weapon, float(option("--team", "0")))
    with open(args[3], "w") as f:
        json.dump(soldier, f, separators=(",", ":"))
    print(f"{mode}: {dropped} box vertices out, {len(weapon['positions'])} in")


main()
