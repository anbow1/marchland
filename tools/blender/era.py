"""The later ages in Marchland's own kit: what stands before a building at levels 4 and 5, and the four buildings
of the second and third ages (gunsmith, powder mill, town hall, manufactory).

Levels 4 and 5 of every modelled building are its level-3 model (the game re-dresses its surfaces: red tile and
limewash for the early modern age, brick and slate for the 19th century, surfaceModel.ts ERA_LOOK) with the
age's machines and street furniture set before its front: a lantern on a post, a pump, a handcart and a workbench
with its treadle wheel in the second age; a gas lamp, a cast-iron pump, an iron-wheeled wagon and a small steam
engine whose flywheel turns while the building works in the third. The front looks along -Y (kit.py)."""

import math

from mathutils import Matrix, Vector

from parts import (LEATHER, ASHLAR, BEAM, BOARDS, BOARDS_DARK, CLOTH, EMBER, GLASS, IRON, PLASTER, RUBBLE, SACK, SOOT, STEEL, STONE_DARK, TEAM, TILES, at, barrel,
                   chimney, crate, door, footing, gables, lean_to, roof, sack, window)

BRICK = "brick"
SLATE = "slate"
CAST_IRON = "iron#2e3034"
BRASS = "steel#b89a50"
PAINT_GREEN = "beam#4a6a50"
LAMP = "ember#f0d890"
LEATHER_BELT = "leather#6b4a2f"
COAL = "charcoal#1e1c1b"
POWDER = "slag#3a3634"

# What sort of front each modelled kind gets at levels 4 and 5.
WORKSHOPS = {"smithy", "armourer", "smelter", "tannery", "butcher", "bakery", "fletcher", "winery", "gunsmith", "powderMill", "manufactory",
             "tavern", "brewery", "sawmill", "foundry"}
FIELDS = {"farm", "vineyard", "pigFarm", "stable"}
LIFTING = {"quarry", "ironMine", "storehouse"}
# Already turning something of their own (the game shows one moving part): no flywheel for these.
OWN_MOVER = {"windmill"}


# ---- street furniture and machines ------------------------------------------------------------------------


def lamp_post(k, x, y, era):
    """A lantern on a timber post (second age) or a gas lamp on a cast-iron column (third)."""
    if era == 2:
        k.box(x, y, 0, 0.16, 0.16, 2.6, BEAM, bevel=0.02)
        k.box(x, y - 0.25, 2.45, 0.08, 0.6, 0.08, BEAM)
        k.box(x, y - 0.5, 2.0, 0.26, 0.26, 0.36, LAMP)
        k.cylinder(x, y - 0.5, 2.36, 0.2, 0.02, 0.18, 4, IRON)
    else:
        k.cylinder(x, y, 0, 0.16, 0.12, 0.3, 8, CAST_IRON)
        k.cylinder(x, y, 0.3, 0.07, 0.05, 2.9, 8, CAST_IRON)
        k.box(x, y, 3.0, 0.4, 0.06, 0.06, CAST_IRON)
        k.cylinder(x, y, 3.06, 0.12, 0.2, 0.42, 4, LAMP)
        k.cylinder(x, y, 3.48, 0.24, 0.02, 0.2, 4, CAST_IRON)


def pump(k, x, y, era, turn=0.0):
    """A village pump with its trough: timber (second age) or cast iron (third)."""
    m = k.mark()
    if era == 2:
        k.box(0, 0, 0, 0.32, 0.32, 1.6, BOARDS_DARK, bevel=0.03)
        k.box(0, -0.22, 1.1, 0.08, 0.3, 0.08, BOARDS_DARK)
        k.beam((0.05, 0.1, 1.45), (0.1, 0.9, 1.15), 0.06, 0.06, BEAM)
    else:
        k.cylinder(0, 0, 0, 0.18, 0.14, 1.5, 10, PAINT_GREEN)
        k.cylinder(0, 0, 1.5, 0.2, 0.05, 0.2, 10, PAINT_GREEN)
        k.box(0, -0.22, 1.05, 0.07, 0.32, 0.07, CAST_IRON)
        k.beam((0.0, 0.12, 1.4), (0.05, 0.85, 1.05), 0.05, 0.05, CAST_IRON)
    k.box(0, -0.75, 0, 1.2, 0.55, 0.45, RUBBLE if era == 2 else ASHLAR, bevel=0.03)
    k.box(0, -0.75, 0.38, 1.0, 0.4, 0.08, "water#2a3a3a")
    k.move_since(m, at(x, y, 0, turn))


def handcart(k, x, y, turn=0.0, load=SACK):
    """A two-wheeled handcart with its shafts down, a few sacks or crates aboard."""
    m = k.mark()
    k.box(0, 0, 0.5, 1.0, 1.4, 0.08, BOARDS, bevel=0.02)
    for dx in (-0.48, 0.48):
        k.box(dx, 0, 0.58, 0.05, 1.4, 0.25, BOARDS)
        v = k.cylinder(0, 0, -0.04, 0.42, 0.42, 0.08, 12, BOARDS_DARK)
        k.place(v, Matrix.Translation((dx * 1.22, 0.1, 0.42)) @ Matrix.Rotation(math.pi / 2, 4, "Y"))
    for dx in (-0.35, 0.35):
        k.beam((dx, -0.7, 0.54), (dx, -1.7, 0.08), 0.06, 0.06, BEAM)
    if load == SACK:
        for i, (dx, dy) in enumerate(((-0.2, 0.25), (0.22, 0.2), (0.0, -0.3))):
            k.cylinder(dx, dy, 0.58, 0.2, 0.17, 0.45 if i < 2 else 0.4, 8, SACK, bevel=0.04)
    else:
        k.box(-0.18, 0.15, 0.58, 0.5, 0.5, 0.45, load, bevel=0.02)
        k.box(0.22, -0.25, 0.58, 0.45, 0.45, 0.4, load, bevel=0.02)
    k.move_since(m, at(x, y, 0, turn))


def wagon(k, x, y, turn=0.0, load=None):
    """A four-wheeled iron-tyred wagon (third age): spoked wheels, a box body painted, a load under a sheet."""
    m = k.mark()
    k.box(0, 0, 0.75, 1.4, 3.0, 0.1, PAINT_GREEN, bevel=0.02)
    for dx in (-0.68, 0.68):
        k.box(dx, 0, 0.85, 0.06, 3.0, 0.45, PAINT_GREEN)
    for dy in (-1.45, 1.45):
        k.box(0, dy, 0.85, 1.4, 0.06, 0.45, PAINT_GREEN)
    for dy, r in ((-1.0, 0.45), (1.0, 0.6)):
        for dx in (-0.82, 0.82):
            v = k.cylinder(0, 0, -0.05, r, r, 0.1, 14, BOARDS_DARK)
            k.place(v, Matrix.Translation((dx, dy, r)) @ Matrix.Rotation(math.pi / 2, 4, "Y"))
            v = k.cylinder(0, 0, -0.055, r + 0.03, r + 0.03, 0.03, 14, CAST_IRON)
            k.place(v, Matrix.Translation((dx * 1.04, dy, r)) @ Matrix.Rotation(math.pi / 2, 4, "Y"))
    k.beam((0, -1.5, 0.7), (0, -3.0, 0.45), 0.1, 0.1, BEAM)
    if load:
        k.box(0, 0.1, 0.9, 1.2, 2.6, 0.55, load, bevel=0.18)
    k.move_since(m, at(x, y, 0, turn))


def workbench(k, x, y, turn=0.0):
    """A joiner's bench with a vice and tools, and a treadle lathe's big wheel beside it (second age)."""
    m = k.mark()
    k.box(0, 0, 0.8, 2.0, 0.7, 0.1, BOARDS, bevel=0.02)
    for dx in (-0.85, 0.85):
        for dy in (-0.28, 0.28):
            k.box(dx, dy, 0, 0.1, 0.1, 0.8, BEAM)
    k.box(-0.7, -0.38, 0.6, 0.25, 0.1, 0.3, BOARDS_DARK)
    for i in range(4):
        k.box(-0.3 + i * 0.25, 0.0, 0.9, 0.05, 0.4, 0.04, STEEL if i % 2 else BEAM)
    v = k.cylinder(0, 0, -0.04, 0.6, 0.6, 0.08, 16, BOARDS_DARK)
    k.place(v, Matrix.Translation((1.35, 0.0, 0.7)) @ Matrix.Rotation(math.pi / 2, 4, "Y"))
    for dy in (-0.15, 0.15):
        k.box(1.35, dy, 0, 0.08, 0.08, 0.75, BEAM)
    k.move_since(m, at(x, y, 0, turn))


def flywheel(part, r=0.8):
    """A spoked flywheel about its own middle, its axle along Y: the part that turns (MOVING_PARTS 'wheel')."""
    v = part.cylinder(0, 0, -0.07, r, r, 0.14, 18, CAST_IRON)
    part.place(v, Matrix.Rotation(math.pi / 2, 4, "X"))
    v = part.cylinder(0, 0, -0.09, r * 0.2, r * 0.2, 0.18, 10, STEEL)
    part.place(v, Matrix.Rotation(math.pi / 2, 4, "X"))
    for i in range(6):
        a = i * math.pi / 3
        part.beam((0, 0, 0), (r * 0.92 * math.cos(a), 0, r * 0.92 * math.sin(a)), 0.08, 0.06, CAST_IRON, bevel=0.0)


def steam_engine(k, x, y, turn=0.0, wheel_r=0.75):
    """A small steam engine on a brick bed (third age): an upright boiler with its stack, a cylinder and the
    flywheel's bearings at the east end. Returns the flywheel's pivot in the model's space: the flywheel is a
    separate part (its axle along Y, so the game turns it about the model's forward axis)."""
    m = k.mark()
    k.box(0.25, 0, 0, 3.2, 1.2, 0.35, BRICK, bevel=0.03)
    k.cylinder(-0.75, 0, 0.35, 0.5, 0.5, 1.9, 14, CAST_IRON)
    k.cylinder(-0.75, 0, 2.25, 0.5, 0.18, 0.3, 14, CAST_IRON)
    k.cylinder(-0.75, 0, 2.55, 0.14, 0.12, 2.2, 10, CAST_IRON)
    k.cylinder(-0.75, 0, 4.75, 0.2, 0.2, 0.12, 10, CAST_IRON)
    k.box(-0.75, -0.5, 0.45, 0.3, 0.06, 0.25, EMBER)
    k.cylinder(-0.45, 0, 1.9, 0.1, 0.08, 0.3, 8, BRASS)
    v = k.cylinder(0, 0, -0.3, 0.2, 0.2, 0.6, 10, STEEL)
    k.place(v, Matrix.Translation((0.25, 0, 0.75)) @ Matrix.Rotation(math.pi / 2, 4, "Y"))
    k.beam((0.55, 0, 0.75), (1.35, 0, 0.45 + wheel_r), 0.06, 0.06, STEEL, bevel=0.0)
    wx = 1.15 + wheel_r * 0.5
    for dy in (-0.3, 0.3):
        k.box(wx, dy, 0.35, 0.16, 0.12, wheel_r + 0.2, CAST_IRON)
    place = at(x, y, 0, turn)
    k.smoke.append(tuple(place @ Vector((-0.75, 0, 4.9))))
    k.move_since(m, place)
    pivot = place @ Vector((wx, 0.0, 0.35 + wheel_r + 0.12))
    return (pivot.x, pivot.y, pivot.z)


def treadwheel_crane(k, x, y, turn=0.0):
    """A timber jib crane on a post (second age): the jib, the rope and a stone hanging from it."""
    m = k.mark()
    k.box(0, 0, 0, 0.9, 0.9, 0.3, RUBBLE, bevel=0.03)
    k.box(0, 0, 0.3, 0.28, 0.28, 4.2, BEAM, bevel=0.02)
    k.beam((0, 0, 3.4), (0, -2.6, 4.6), 0.2, 0.2, BEAM)
    k.beam((0, 0, 2.2), (0, -1.6, 3.9), 0.14, 0.14, BEAM)
    k.box(0, -2.55, 2.2, 0.03, 0.03, 2.35, "beam#b8a07a")
    k.box(0, -2.55, 1.6, 0.6, 0.6, 0.6, ASHLAR, bevel=0.05)
    k.move_since(m, at(x, y, 0, turn))


def steam_crane(k, x, y, turn=0.0):
    """An iron derrick (third age): a lattice jib on a cast-iron column, a tub on its chain."""
    m = k.mark()
    k.box(0, 0, 0, 1.2, 1.2, 0.35, ASHLAR, bevel=0.03)
    k.cylinder(0, 0, 0.35, 0.18, 0.15, 3.8, 10, CAST_IRON)
    for dx in (-0.12, 0.12):
        k.beam((dx, 0, 3.2), (dx, -3.0, 4.4), 0.07, 0.07, CAST_IRON, bevel=0.0)
    for i in range(5):
        t = i / 4
        k.beam((-0.12, -3.0 * t, 3.2 + 1.2 * t), (0.12, -3.0 * t, 3.2 + 1.2 * t), 0.04, 0.04, CAST_IRON, bevel=0.0)
    k.box(0, -2.95, 1.9, 0.03, 0.03, 2.5, CAST_IRON)
    k.cylinder(0, -2.95, 1.3, 0.4, 0.45, 0.6, 10, CAST_IRON)
    k.move_since(m, at(x, y, 0, turn))


def bench(k, x, y, turn=0.0):
    m = k.mark()
    k.box(0, 0, 0.42, 1.6, 0.38, 0.07, BOARDS, bevel=0.015)
    for dx in (-0.65, 0.65):
        k.box(dx, 0, 0, 0.1, 0.32, 0.42, BOARDS_DARK)
    k.move_since(m, at(x, y, 0, turn))


# ---- levels 4 and 5 of the medieval buildings ---------------------------------------------------------------


def bounds(k):
    xs = [v.co.x for v in k.bm.verts]
    ys = [v.co.y for v in k.bm.verts]
    return min(xs), max(xs), min(ys), max(ys)


def era_front(k, kind, level, has_mover=False, box=None):
    """Sets the age's things before the building's front: `box` is the level-3 building's extent (x0, x1, y0,
    y1), or the kit's own. Returns moving parts: the steam engine's flywheel, unless the building already turns
    something of its own."""
    era = level - 2
    x0, x1, y0, _ = box or bounds(k)
    # A strip before the front, kept within the plot (about 11 m square): the props stand at either side of the
    # door's line, the lamp at the right corner.
    y = max(y0 - 1.0, -5.0)
    left = max(x0 + 0.6, -4.6)
    right = min(x1 - 0.6, 4.6)
    lamp_post(k, right, y + 0.2, era)
    moving = {}
    if kind in LIFTING:
        (treadwheel_crane if era == 2 else steam_crane)(k, left + 0.4, y + 0.3, turn=math.pi / 2)
        load = {"quarry": STONE_DARK, "ironMine": "ore#7a4a3a"}.get(kind, SACK)
        if era == 3:
            wagon(k, right - 1.6, y - 0.6, turn=math.pi / 2 + 0.1, load=load)
        else:
            handcart(k, right - 1.4, y, turn=0.4, load=load)
    elif kind in FIELDS:
        if era == 2:
            handcart(k, left + 0.8, y, turn=-0.3)
            for i in range(3):
                sack(k, left + 2.0 + i * 0.5, y + 0.3)
        else:
            wagon(k, left + 1.0, y - 0.4, turn=math.pi / 2 - 0.15, load="straw#c9b678")
            pump(k, right - 1.4, y + 0.1, era, turn=math.pi)
    elif kind == "barracks":
        musket_rack(k, left + 1.2, y + 0.2, 6)
        (handcart if era == 2 else wagon)(k, right - 1.6, y - 0.3, turn=math.pi / 2, load=BOARDS_DARK)
    elif kind == "windmill":
        if era == 2:
            handcart(k, left + 0.9, y, turn=-0.3)
        else:
            wagon(k, left + 1.4, y - 0.4, turn=math.pi / 2, load=SACK)
    elif kind in WORKSHOPS:
        if era == 2:
            workbench(k, left + 1.2, y + 0.1)
            handcart(k, right - 1.5, y - 0.2, turn=0.5, load=SACK if kind == "bakery" else BOARDS)
        elif has_mover:
            wagon(k, left + 1.4, y - 0.4, turn=math.pi / 2, load=BOARDS_DARK)
        else:
            pivot = steam_engine(k, left + 0.9, y + 0.1)
            part = k.split_off()
            flywheel(part)
            moving["wheel"] = (part, pivot)
    else:
        # Homes, the fisher, the tower and the rest: a pump, a bench, a barrel.
        pump(k, left + 0.8, y + 0.2, era, turn=math.pi)
        bench(k, right - 1.3, y + 0.3)
        barrel(k, right - 2.4, y + 0.3, 0.85)
    return moving


# ---- the second and third ages' own buildings --------------------------------------------------------------


def musket_rack(k, x, y, n=6):
    k.box(x, y, 0.2, 0.25 * n + 0.3, 0.3, 0.08, BOARDS_DARK)
    k.box(x, y, 1.25, 0.25 * n + 0.3, 0.12, 0.08, BOARDS_DARK)
    for i in range(n):
        xx = x - 0.125 * (n - 1) + i * 0.25
        k.box(xx, y, 0.25, 0.05, 0.05, 1.45, BEAM)
        k.box(xx, y, 1.6, 0.025, 0.025, 0.25, STEEL)


def gunsmith(k, level):
    """The gunsmith's: a brick workshop under red tile with a boring mill driven by a big wheel at its side,
    a forge chimney, muskets racked under the eave and a proof butt in the yard. Level 2 adds a limewashed upper
    storey, level 3 a lean-to stocking shop and a proving range."""
    sx, sy = 6.6, 4.6
    plinth = 0.4
    footing(k, sx, sy, plinth, ASHLAR)
    k.box(0, 0, plinth, sx, sy, 2.8, BRICK)
    door(k, -1.6, -sy / 2, plinth, w=1.2)
    for x in (0.6, 2.2):
        window(k, x, -sy / 2, plinth + 0.9, w=0.9, h=1.0, shutters=False)
    eave = plinth + 2.8
    if level >= 2:
        k.box(0, 0, eave, sx, sy, 2.2, PLASTER)
        for x in (-2.0, 0.0, 2.0):
            window(k, x, -sy / 2, eave + 0.6, w=0.7, h=0.9, shutters=False)
        eave += 2.2
    ridge = roof(k, sx, sy, eave, 45, 0.45, 0.35, 0.2, TILES)
    gables(k, sx, sy, eave, ridge, BRICK, framed=False)
    chimney(k, sx / 2 - 1.0, 0.8, plinth, ridge + 1.2, w=0.9, surface=BRICK)
    k.smoke.append((sx / 2 - 1.0, 0.8, ridge + 1.4))
    # Muskets racked under a little pent roof by the door.
    musket_rack(k, 1.3, -sy / 2 - 0.35, 6)
    k.slab([(-0.2, -sy / 2 - 0.8, 2.0), (2.8, -sy / 2 - 0.8, 2.0), (2.8, -sy / 2, 2.5), (-0.2, -sy / 2, 2.5)], 0.08, TILES, BOARDS)
    # The boring mill's drive: a tall wheel in a frame by the west wall, facing the street (it turns while the
    # shop works), its belt running into the wall.
    wx = -sx / 2 - 1.1
    for dy in (-0.3, 0.3):
        k.box(wx, dy, 0, 0.22, 0.16, 2.2, BEAM, bevel=0.02)
    k.box(wx, 0, 2.2, 0.3, 0.9, 0.2, BEAM)
    k.beam((wx, 0.25, 1.3), (-sx / 2, 0.25, 2.2), 0.06, 0.04, LEATHER_BELT, bevel=0.0)
    part = k.split_off()
    v = part.cylinder(0, 0, -0.1, 0.95, 0.95, 0.2, 16, BOARDS_DARK)
    part.place(v, Matrix.Rotation(math.pi / 2, 4, "X"))
    for i in range(8):
        a = i * math.pi / 4
        part.beam((0, 0, 0), (0.88 * math.cos(a), 0, 0.88 * math.sin(a)), 0.08, 0.08, BEAM, bevel=0.0)
    # The yard: casks of powder for proving, crates of locks and barrels, a proof butt.
    for i in range(2 + level):
        crate(k, -2.6 + i * 0.75, -sy / 2 - 1.6, 0.55, turn=0.1 * i)
    barrel(k, 3.0, -sy / 2 - 1.4, 0.8)
    k.box(3.6, sy / 2 + 0.6, 0, 1.6, 0.6, 1.6, "straw#c9b678", bevel=0.1)
    k.box(3.6, sy / 2 + 0.28, 0.6, 0.5, 0.04, 0.5, TEAM)
    if level >= 3:
        lean_to(k, -sx / 2, sx / 2, sy / 2 + 0.05, sy / 2 + 1.9, 2.2, 3.0, TILES)
        for i in range(5):
            k.box(-2.0 + i * 1.0, sy / 2 + 1.1, 0, 0.9, 0.5, 0.85, BOARDS, bevel=0.02)
    return {"wheel": (part, (wx, 0.0, 1.3))}


def powder_mill(k, level):
    """The powder mill: low stone stamp sheds behind a blast bank, a water wheel driving the stamps, a drying
    house with a vented roof, and powder kegs stacked under cover. More sheds with the level."""
    # The stamp shed: long, low, ashlar under slate-grey shingles, its roof light enough to blow off.
    sx, sy = 5.6, 3.6
    footing(k, sx, sy, 0.3, RUBBLE)
    k.box(0, 0, 0.3, sx, sy, 2.3, ASHLAR)
    door(k, 1.4, -sy / 2, 0.3, w=1.1)
    window(k, -1.2, -sy / 2, 1.1, w=0.8, h=0.6, shutters=False)
    ridge = roof(k, sx, sy, 2.6, 32, 0.4, 0.3, 0.16, TILES)
    gables(k, sx, sy, 2.6, ridge, ASHLAR, framed=False)
    # The water wheel by the west gable, in its stone-lined race, the flume over it on trestles; its axle runs
    # back into a gear house against the gable.
    wx = -sx / 2 - 1.3
    k.box(wx, 0, -0.4, 2.8, 1.1, 0.42, "water#2a3a3a")
    for dx in (-1.45, 1.45):
        k.box(wx + dx, 0, -0.4, 0.3, 1.5, 0.7, RUBBLE, bevel=0.03)
    for dy in (-0.4, 0.4):
        k.box(wx, dy, 0, 0.25, 0.2, 1.3, BEAM, bevel=0.02)
    k.box(wx, 0.9, 0, 0.8, 0.9, 1.7, BOARDS_DARK)
    k.box(wx - 0.4, 0, 2.55, 0.9, 0.6, 0.25, BOARDS)
    k.box(wx - 0.4, 0, 0, 0.15, 0.15, 2.55, BEAM)
    part = k.split_off()
    v = part.cylinder(0, 0, -0.2, 1.1, 1.1, 0.4, 18, BOARDS_DARK)
    part.place(v, Matrix.Rotation(math.pi / 2, 4, "X"))
    for i in range(12):
        a = i * math.pi / 6
        part.beam((0.95 * math.cos(a), 0, 0.95 * math.sin(a)), (1.3 * math.cos(a), 0, 1.3 * math.sin(a)), 0.42, 0.06, BOARDS, bevel=0.0)
    # A blast bank of earth and stone before the shed, open at the door.
    k.box(-1.0, -sy / 2 - 1.3, 0, 3.6, 0.8, 1.2, RUBBLE, bevel=0.15)
    # Powder kegs under a pent roof at the east end, and on a handcart.
    lean_to(k, sx / 2, sx / 2 + 2.0, 1.6, -1.6, 1.8, 2.2, TILES)
    for i in range(4 + 2 * (level - 1)):
        barrel(k, sx / 2 + 0.55 + (i % 2) * 0.8, -1.1 + (i // 2) * 0.75, 0.62, BOARDS_DARK)
    handcart(k, 2.6, -sy / 2 - 1.8, turn=-0.4, load=BOARDS_DARK)
    if level >= 2:
        # The drying house behind: brick, a louvred ridge vent, a small iron stove's flue.
        m = k.mark()
        k.box(0, 0, 0, 3.2, 2.4, 2.2, BRICK)
        door(k, 0, -1.2, 0.0, w=0.9, h=1.8, step=False)
        r = roof(k, 3.2, 2.4, 2.2, 38, 0.3, 0.25, 0.14, TILES)
        gables(k, 3.2, 2.4, 2.2, r, BRICK, framed=False)
        k.box(0, 0, r + 0.1, 1.6, 0.5, 0.35, BOARDS_DARK)
        k.cylinder(1.2, 0.6, 1.0, 0.1, 0.1, r + 0.4, 8, CAST_IRON)
        k.move_since(m, at(-1.4, sy / 2 + 2.3, 0, math.pi))
    if level >= 3:
        # A second stamp shed beside the first, its own bank before it.
        m = k.mark()
        k.box(0, 0, 0, 3.6, 2.8, 2.0, ASHLAR)
        r = roof(k, 3.6, 2.8, 2.0, 32, 0.3, 0.25, 0.14, TILES)
        gables(k, 3.6, 2.8, 2.0, r, ASHLAR, framed=False)
        door(k, 0.8, -1.4, 0.0, w=0.9, h=1.7, step=False)
        k.move_since(m, at(2.4, sy / 2 + 2.6, 0, 0.0))
    return {"wheel": (part, (wx, 0.0, 1.3))}


def town_hall(k, level):
    """The town hall: an arcaded ground floor of dressed stone, limewashed upper storeys with tall windows under
    a hipped red-tile roof, a clock tower with an open lantern and an iron cupola over the middle; the town's
    banner on the tower. Level 2 adds dormers and a balcony, level 3 two corner turrets."""
    sx, sy = 9.0, 6.0
    footing(k, sx, sy, 0.4, ASHLAR)
    # The arcade: piers along the front, the hall's wall set back behind them.
    k.box(0, 0.6, 0.4, sx, sy - 1.2, 3.2, ASHLAR)
    for i in range(6):
        x = -sx / 2 + 0.3 + i * (sx - 0.6) / 5
        k.box(x, -sy / 2 + 0.3, 0.4, 0.55, 0.55, 3.2, ASHLAR, bevel=0.03)
    for i in range(5):
        x = -sx / 2 + 0.3 + (i + 0.5) * (sx - 0.6) / 5
        k.box(x, -sy / 2 + 0.3, 2.9, (sx - 0.6) / 5 - 0.55, 0.5, 0.7, ASHLAR)
        door(k, x, -sy / 2 + 1.2, 0.4, w=1.0, h=2.2, step=False, open_dark=i != 2)
    up = 3.6
    k.box(0, 0, up, sx, sy, 0.25, STONE_DARK)
    k.box(0, 0, up + 0.25, sx, sy, 4.6, PLASTER)
    for row in (0.8, 3.0):
        for i in range(5):
            x = -sx / 2 + 0.3 + (i + 0.5) * (sx - 0.6) / 5
            window(k, x, -sy / 2, up + 0.25 + row, w=0.8, h=1.4, shutters=False)
            window(k, x, sy / 2, up + 0.25 + row, face=1, w=0.8, h=1.4, shutters=False)
    eave = up + 4.85
    roof(k, sx, sy, eave, 42, 0.5, 0.5, 0.22, TILES, hip=2.2)
    if level >= 2:
        for x in (-2.6, 2.6):
            m = k.mark()
            k.box(0, 0, 0, 1.0, 1.0, 1.0, PLASTER)
            window(k, 0, -0.5, 0.15, w=0.5, h=0.65, shutters=False)
            roof(k, 1.0, 1.0, 1.0, 50, 0.15, 0.1, 0.1, TILES)
            k.move_since(m, at(x, -sy / 2 + 1.0, eave + 0.6))
        # A balcony over the middle arch, a banner hung from it in the town's colour.
        k.box(0, -sy / 2 - 0.35, up + 0.1, 2.4, 0.8, 0.12, ASHLAR)
        for i in range(7):
            k.box(-1.1 + i * 0.367, -sy / 2 - 0.7, up + 0.22, 0.06, 0.06, 0.8, CAST_IRON)
        k.box(0, -sy / 2 - 0.76, up - 1.4, 1.0, 0.04, 1.6, TEAM)
    # The clock tower over the middle of the front.
    tw = 2.4
    tz = eave + 1.2
    k.box(0, 0.2, eave - 0.6, tw, tw, 4.4, PLASTER)
    clock = k.cylinder(0, 0, -0.03, 0.7, 0.7, 0.06, 16, "plaster#f4ead6")
    k.place(clock, Matrix.Translation((0, 0.2 - tw / 2 - 0.03, tz + 1.6)) @ Matrix.Rotation(math.pi / 2, 4, "X"))
    for a in (0.3, 1.7):
        k.beam((0, 0.2 - tw / 2 - 0.08, tz + 1.6), (0.5 * math.sin(a), 0.2 - tw / 2 - 0.08, tz + 1.6 + 0.5 * math.cos(a)), 0.06, 0.03, CAST_IRON, bevel=0.0)
    top = eave + 3.8
    k.box(0, 0.2, top, tw + 0.3, tw + 0.3, 0.25, STONE_DARK)
    for dx in (-1, 1):
        for dy in (-1, 1):
            k.box(dx * (tw / 2 - 0.15), 0.2 + dy * (tw / 2 - 0.15), top + 0.25, 0.3, 0.3, 1.8, PLASTER)
    k.box(0, 0.2, top + 1.2, 0.5, 0.5, 0.7, "steel#b89a50")
    k.cylinder(0, 0.2, top + 2.05, 1.5, 1.0, 0.9, 8, CAST_IRON)
    k.cylinder(0, 0.2, top + 2.95, 1.0, 0.25, 1.1, 8, CAST_IRON)
    k.cylinder(0, 0.2, top + 4.05, 0.12, 0.02, 1.2, 6, CAST_IRON)
    k.box(0.3, 0.2, top + 4.4, 0.6, 0.03, 0.4, TEAM)
    if level >= 3:
        for x in (-sx / 2, sx / 2):
            k.cylinder(x, -sy / 2, up, 0.7, 0.7, 5.8, 12, PLASTER)
            k.cylinder(x, -sy / 2, up + 5.8, 0.85, 0.05, 2.2, 12, CAST_IRON)
    return {}


def manufactory(k, level):
    """The manufactory: a long brick mill of many windows under a slate north-light roof, a tall square chimney,
    an engine house before it with its flywheel turning while the works run, an iron wagon loading in the yard.
    Level 2 adds a third storey, level 3 a second hall."""
    sx, sy = 9.2, 5.6
    storeys = 2 if level == 1 else 3
    h = 2.8 * storeys
    footing(k, sx, sy, 0.4, ASHLAR)
    k.box(0, 0, 0.4, sx, sy, h, BRICK)
    for s in range(storeys):
        k.box(0, 0, 0.4 + 2.8 * s + 2.6, sx + 0.06, sy + 0.06, 0.12, ASHLAR)
        for i in range(7):
            x = -sx / 2 + 0.66 + i * (sx - 1.32) / 6
            if s == 0 and i == 3:
                continue
            window(k, x, -sy / 2, 0.4 + 2.8 * s + 0.7, w=0.85, h=1.5, shutters=False)
            # The back (towards the chimney) gets only dark panes: from the camera it is seldom seen.
            k.box(x, sy / 2 + 0.03, 0.4 + 2.8 * s + 0.7, 0.85, 0.06, 1.5, GLASS)
    door(k, 0, -sy / 2, 0.4, w=1.6, h=2.4)
    k.box(0, -sy / 2 - 0.08, 2.95, 2.2, 0.12, 0.5, PAINT_GREEN)
    # A north-light roof: four saws, glazed on their steep faces.
    eave = 0.4 + h
    for i in range(4):
        x = -sx / 2 + sx / 8 + i * sx / 4
        k.slab([(x - sx / 8, -sy / 2, eave), (x - sx / 8, sy / 2, eave), (x + sx / 8, sy / 2, eave + 1.4), (x + sx / 8, -sy / 2, eave + 1.4)], 0.12, SLATE, BOARDS_DARK)
        k.slab([(x + sx / 8, -sy / 2, eave + 1.4), (x + sx / 8, sy / 2, eave + 1.4), (x + sx / 8 + 0.02, sy / 2, eave), (x + sx / 8 + 0.02, -sy / 2, eave)], 0.06, GLASS, CAST_IRON)
    # The chimney: a tall square brick stack at the back corner, a stone cap.
    cx, cy = sx / 2 - 0.9, sy / 2 + 0.9
    k.box(cx, cy, 0, 1.5, 1.5, 1.2, ASHLAR, bevel=0.03)
    k.cylinder(cx, cy, 1.2, 0.95, 0.6, 15.0, 4, BRICK)
    k.box(cx, cy, 16.2, 1.4, 1.4, 0.4, ASHLAR, bevel=0.03)
    k.smoke.append((cx, cy, 16.8))
    # The engine house before the west end: low brick, its flywheel turning in a slot of the wall.
    m = k.mark()
    k.box(0, 0, 0, 2.6, 2.2, 2.8, BRICK)
    r = roof(k, 2.6, 2.2, 2.8, 30, 0.25, 0.2, 0.12, SLATE)
    gables(k, 2.6, 2.2, 2.8, r, BRICK, framed=False)
    k.box(0, -1.12, 0.3, 1.9, 0.06, 1.9, SOOT)
    k.move_since(m, at(-sx / 2 + 1.5, -sy / 2 - 1.7, 0))
    part = k.split_off()
    flywheel(part, r=0.85)
    # The yard: an iron wagon loading crates, bales of cloth, coal.
    wagon(k, 2.8, -sy / 2 - 2.0, turn=math.pi / 2, load=CLOTH)
    for i in range(3):
        crate(k, 0.4 + i * 0.7, -sy / 2 - 1.2, 0.6, turn=0.15 * i)
    k.box(-sx / 2 - 0.9, 1.2, 0, 1.4, 1.6, 0.6, COAL, bevel=0.25)
    if level >= 3:
        m = k.mark()
        k.box(0, 0, 0, 5.6, 3.6, 4.6, BRICK)
        for i in range(4):
            window(k, -2.0 + i * 1.33, -1.8, 1.2, w=0.8, h=1.6, shutters=False)
        r = roof(k, 5.6, 3.6, 4.6, 28, 0.3, 0.25, 0.14, SLATE)
        gables(k, 5.6, 3.6, 4.6, r, BRICK, framed=False)
        k.move_since(m, at(-1.6, sy / 2 + 2.4, 0, math.pi))
    return {"wheel": (part, (-sx / 2 + 1.5, -sy / 2 - 2.86, 1.25))}


ERA_BUILDERS = {"gunsmith": gunsmith, "powderMill": powder_mill, "townHall": town_hall, "manufactory": manufactory}
