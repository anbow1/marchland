"""The town's buildings that were shapes from code until 30.11.2026, in Marchland's own kit: the tavern, chapel,
well, brewery, market, storehouse, sawmill, forester's hut, hunter's lodge and gun foundry. Levels 1-3 here;
levels 4 and 5 are their level-3 model with the age's front (era.py), as for every kit building.
The front looks along -Y (kit.py); the plot is about 11 m square."""

import math

from mathutils import Matrix

from parts import (ASHLAR, BARK, BEAM, BOARDS, BOARDS_DARK, BREAD, CHARCOAL, CLOTH, EMBER, HIDE, IRON, MEAT, OCHRE, PLASTER, RUBBLE, SACK, SHINGLES,
                   SOIL, SOOT, STEEL, STONE_DARK, TEAM, THATCH, TILES, anvil, at, barrel, block, cart, chimney, crate, door, fence, firewood, footing,
                   gables, lean_to, log, log_stack, roof, sack, trough, window)

GREEN = "leaves#6a8a48"
CANVAS_RED = "cloth#b04a3a"
CANVAS_BLUE = "cloth#4a6a9a"
CANVAS_PALE = "cloth#e8dcc0"
CABBAGE = "leaves#8aa860"
COPPER = "steel#b87048"
WATER = "water#2a3a3a"
ROPE = "beam#b8a07a"


def sign(k, x, y, z, colour=CANVAS_RED, face=-1):
    """A hanging sign on an iron bracket off the wall."""
    k.box(x, y + face * 0.45, z + 0.55, 0.06, 0.9, 0.06, IRON)
    k.box(x, y + face * 0.75, z, 0.06, 0.6, 0.5, colour, bevel=0.01)


def stall(k, x, y, canvas, goods, turn=0.0):
    """A market stall: a trestle counter under a sloping striped awning on four posts, goods on the board."""
    m = k.mark()
    for dx in (-0.9, 0.9):
        for dy in (-0.55, 0.55):
            k.box(dx, dy, 0, 0.08, 0.08, 2.0 if dy > 0 else 1.6, BEAM)
    k.box(0, -0.3, 0.8, 2.0, 0.8, 0.07, BOARDS, bevel=0.01)
    k.slab([(-1.05, -0.8, 1.6), (1.05, -0.8, 1.6), (1.05, 0.65, 2.05), (-1.05, 0.65, 2.05)], 0.04, canvas)
    for i in range(5):
        k.cylinder(-0.7 + i * 0.35, -0.35, 0.87, 0.13, 0.12, 0.16, 6, goods, bevel=0.03)
    k.move_since(m, at(x, y, 0, turn))


def tavern(k, level):
    """A long low inn under thatch (shingles, then a tiled upper storey), benches and a trestle out front,
    a sign on a bracket, barrels by the door. Level 2 adds the upper storey, level 3 a covered beer garden."""
    sx, sy = 7.6, 4.8
    plinth = 0.4
    footing(k, sx, sy, plinth)
    block(k, sx, sy, plinth, 2.7, PLASTER, True, front=[(-1.6, -0.6), (0.6, 1.4), (2.2, 3.0), (-3.2, -2.4)], back=[(-0.5, 0.5)])
    door(k, -1.1, -sy / 2, plinth, w=1.1)
    for x in (1.0, 2.6, -2.8):
        window(k, x, -sy / 2, plinth + 0.9, w=0.7, h=0.8)
    eave = plinth + 2.7
    if level >= 2:
        k.box(0, 0, eave, sx, sy + 0.4, 2.3, OCHRE)
        block(k, sx, sy + 0.4, eave, 2.3, OCHRE, True, front=[(-2.8, -2.0), (-0.4, 0.4), (2.0, 2.8)], back=[])
        for x in (-2.4, 0.0, 2.4):
            window(k, x, -(sy + 0.4) / 2, eave + 0.7, w=0.6, h=0.8)
        eave += 2.3
    depth = sy + (0.4 if level >= 2 else 0)
    ridge = roof(k, sx, depth, eave, 50, 0.55, 0.4, 0.24, THATCH if level == 1 else SHINGLES, hip=1.0 if level == 1 else 0.0)
    if level >= 2:
        gables(k, sx, depth, eave, ridge, OCHRE)
    chimney(k, sx / 2 - 1.2, 0.6, plinth, ridge + 0.9)
    k.smoke.append((sx / 2 - 1.2, 0.6, ridge + 1.1))
    sign(k, -2.2, -sy / 2, plinth + 2.1, CANVAS_RED)
    # Out front: a trestle table and two benches, barrels by the door.
    k.box(0.9, -sy / 2 - 1.6, 0.72, 2.4, 0.8, 0.07, BOARDS, bevel=0.01)
    for dx in (-0.2, 2.0):
        k.box(dx, -sy / 2 - 1.6, 0, 0.1, 0.6, 0.72, BEAM)
    for dy in (-1.0, -2.2):
        k.box(0.9, -sy / 2 + dy, 0.42, 2.4, 0.3, 0.06, BOARDS)
        for dx in (-0.1, 1.9):
            k.box(dx, -sy / 2 + dy, 0, 0.08, 0.25, 0.42, BEAM)
    barrel(k, -2.4, -sy / 2 - 0.6)
    barrel(k, -3.0, -sy / 2 - 0.5, 0.85)
    if level >= 3:
        # A beer garden at the side under a vine-hung pergola.
        for dx in (0.0, 1.8):
            for dy in (-1.4, 1.4):
                k.box(sx / 2 + 0.6 + dx, dy, 0, 0.12, 0.12, 2.3, BEAM)
        for dy in (-1.4, 0, 1.4):
            k.box(sx / 2 + 1.5, dy, 2.3, 2.2, 0.1, 0.1, BEAM)
        k.box(sx / 2 + 1.5, 0, 2.4, 2.2, 3.0, 0.12, GREEN)
        k.box(sx / 2 + 1.5, 0, 0.7, 1.2, 2.0, 0.07, BOARDS)
    return {}


def chapel(k, level):
    """A small stone chapel, the east end towards the back, a bell-cote over the west door, a low churchyard
    wall. Level 2 adds headstones and buttresses, level 3 an apse and a slender tower with a spire."""
    sx, sy = 4.4, 7.2
    footing(k, sx, sy, 0.4, STONE_DARK)
    k.box(0, 0, 0.4, sx, sy, 3.6, RUBBLE)
    door(k, 0, -sy / 2, 0.4, w=1.1, h=2.2)
    k.cylinder(0, -sy / 2 - 0.02, 2.6, 0.55, 0.55, 0.06, 12, STONE_DARK)
    for y in (-1.6, 0.4, 2.2):
        for x in (-sx / 2, sx / 2):
            k.box(x, y, 1.4, 0.08, 0.5, 1.4, "glass#20252a")
    eave = 4.0
    m = k.mark()
    ridge = roof(k, sy, sx, eave, 55, 0.45, 0.35, 0.22, SHINGLES)
    gables(k, sy, sx, eave, ridge, RUBBLE, framed=False)
    k.move_since(m, Matrix.Rotation(math.pi / 2, 4, "Z"))
    # The bell-cote over the door.
    k.box(0, -sy / 2 + 0.3, ridge - 1.6, 1.0, 0.6, 2.6, ASHLAR)
    k.box(0, -sy / 2 + 0.3, ridge - 0.2, 0.5, 0.62, 0.7, SOOT)
    k.cylinder(0, -sy / 2 + 0.3, ridge + 0.0, 0.18, 0.28, 0.4, 8, "steel#b89a50")
    k.cylinder(0, -sy / 2 + 0.3, ridge + 1.0, 0.7, 0.05, 1.0, 4, SHINGLES)
    k.box(0, -sy / 2 + 0.3, ridge + 2.0, 0.06, 0.06, 0.7, IRON)
    k.box(0, -sy / 2 + 0.3, ridge + 2.45, 0.4, 0.06, 0.06, IRON)
    # The churchyard wall, open at the front.
    w = 4.6
    for x0, y0, x1, y1 in ((-w, w, w, w), (-w, -w, -w, w), (w, -w, w, w), (-w, -w, -1.2, -w), (1.2, -w, w, -w)):
        length = math.hypot(x1 - x0, y1 - y0)
        k.box((x0 + x1) / 2, (y0 + y1) / 2, 0, length + 0.4 if y0 == y1 else 0.4, 0.4 if y0 == y1 else length + 0.4, 0.8, STONE_DARK, bevel=0.04)
    if level >= 2:
        for i, (x, y) in enumerate(((-3.2, 1.0), (-3.2, 2.6), (3.2, 0.2), (3.2, 2.0), (-3.2, -0.6))):
            k.box(x, y, 0, 0.5, 0.12, 0.75 + 0.1 * (i % 2), ASHLAR, bevel=0.04)
        for y in (-1.2, 1.2):
            for x in (-sx / 2 - 0.25, sx / 2 + 0.25):
                k.box(x, y, 0, 0.5, 0.5, 3.0, ASHLAR, tilt=(0.0, 0.08 if x > 0 else -0.08))
    if level >= 3:
        k.cylinder(0, sy / 2, 0.4, 1.6, 1.6, 3.3, 10, RUBBLE)
        k.cylinder(0, sy / 2, 3.7, 1.8, 0.2, 1.6, 10, SHINGLES)
        k.box(sx / 2 + 0.9, -sy / 2 + 1.0, 0, 1.6, 1.6, 7.5, RUBBLE)
        k.cylinder(sx / 2 + 0.9, -sy / 2 + 1.0, 7.5, 1.15, 0.05, 4.2, 8, SHINGLES)
    return {}


def well(k, level):
    """A round stone well-head under a little roof on two posts, the windlass and a bucket on its rope, a trough
    beside. Level 2 a second trough and a paved apron, level 3 a pump-house roof on four posts."""
    k.cylinder(0, 0, 0, 1.0, 1.0, 0.9, 14, RUBBLE, bevel=0.03)
    k.cylinder(0, 0, 0.88, 0.8, 0.8, 0.04, 14, WATER)
    posts = ((-1.0, 0.0), (1.0, 0.0)) if level < 3 else ((-1.2, -1.2), (1.2, -1.2), (-1.2, 1.2), (1.2, 1.2))
    for x, y in posts:
        k.box(x, y, 0, 0.16, 0.16, 2.4, BEAM, bevel=0.02)
    v = k.cylinder(0, 0, -1.0, 0.12, 0.12, 2.0, 8, BEAM)
    k.place(v, Matrix.Translation((0, 0, 1.7)) @ Matrix.Rotation(math.pi / 2, 4, "Y"))
    k.box(1.15, 0, 1.6, 0.06, 0.06, 0.4, BEAM)
    k.box(0.2, 0, 1.0, 0.02, 0.02, 0.7, ROPE)
    k.cylinder(0.2, 0, 0.75, 0.16, 0.13, 0.28, 8, BOARDS_DARK)
    side = 2.6 if level >= 3 else 2.4
    m = k.mark()
    roof(k, side, 1.6 if level < 3 else 2.6, 2.4, 40, 0.3, 0.25, 0.12, SHINGLES)
    k.move_since(m, Matrix.Identity(4))
    trough(k, 0, -2.0, 1.8)
    if level >= 2:
        trough(k, 2.2, -0.6, 1.6, turn=math.pi / 2)
        k.box(0, 0, -0.05, 4.8, 4.8, 0.08, ASHLAR)
    barrel(k, -1.9, 0.9, 0.8)
    return {}


def brewery(k, level):
    """A brewhouse: the copper under a smoke hood seen through a wide door, casks stacked in the yard, a malt
    kiln with its cowl. Level 2 adds the kiln, level 3 a cooling floor under a louvred roof."""
    sx, sy = 6.4, 4.6
    plinth = 0.4
    footing(k, sx, sy, plinth)
    block(k, sx, sy, plinth, 3.0, PLASTER, True, front=[(-2.4, -0.8), (0.8, 1.6)], back=[])
    door(k, -1.6, -sy / 2, plinth, w=1.5, h=2.3, open_dark=True)
    window(k, 1.2, -sy / 2, plinth + 1.0, w=0.7, h=0.8)
    ridge = roof(k, sx, sy, plinth + 3.0, 48, 0.5, 0.35, 0.22, TILES)
    gables(k, sx, sy, plinth + 3.0, ridge, PLASTER)
    chimney(k, sx / 2 - 1.0, 0.4, plinth, ridge + 1.0, w=0.8)
    k.smoke.append((sx / 2 - 1.0, 0.4, ridge + 1.2))
    k.cylinder(-1.6, -sy / 2 + 1.0, plinth, 0.7, 0.8, 1.1, 12, COPPER)
    for i in range(4 + 2 * (level - 1)):
        barrel(k, 0.6 + (i % 3) * 0.75, -sy / 2 - 1.0 - (i // 3) * 0.75, 0.8)
    for i in range(2):
        sack(k, -2.6 + i * 0.6, -sy / 2 - 0.8)
    if level >= 2:
        # The malt kiln: a round brick drum with a conical cowl.
        k.cylinder(-sx / 2 - 1.2, 1.0, 0, 1.0, 1.0, 3.2, 12, RUBBLE)
        k.cylinder(-sx / 2 - 1.2, 1.0, 3.2, 1.15, 0.2, 1.8, 12, TILES)
        k.cylinder(-sx / 2 - 1.2, 1.0, 5.0, 0.25, 0.25, 0.5, 8, BOARDS_DARK)
    if level >= 3:
        lean_to(k, -sx / 2, sx / 2, sy / 2 + 0.05, sy / 2 + 2.2, 2.4, 3.2, TILES)
        for i in range(3):
            k.box(-1.8 + i * 1.8, sy / 2 + 1.1, 0, 1.4, 1.4, 0.5, BOARDS, bevel=0.02)
    return {}


def market(k, level):
    """The market: a weighhouse at the back (timber on a stone ground floor), stalls under striped awnings round a
    market cross, crates and barrels. More stalls with the level, a covered hall at level 3."""
    sx, sy = 5.2, 3.2
    m = k.mark()
    footing(k, sx, sy, 0.3, ASHLAR)
    k.box(0, 0, 0.3, sx, sy, 2.4, ASHLAR)
    for x in (-1.6, 0.0, 1.6):
        k.box(x, -sy / 2 - 0.02, 0.3, 0.9, 0.06, 1.9, SOOT)
    block(k, sx, sy, 2.7, 2.0, PLASTER, True, front=[(-1.9, -1.3), (-0.3, 0.3), (1.3, 1.9)], back=[])
    r = roof(k, sx, sy, 4.7, 50, 0.4, 0.3, 0.2, TILES)
    gables(k, sx, sy, 4.7, r, PLASTER)
    k.box(0, 0, r - 0.1, 0.5, 0.5, 1.2, BOARDS_DARK)
    k.cylinder(0, 0, r + 1.1, 0.45, 0.02, 0.8, 6, TILES)
    k.move_since(m, at(0, 3.0))
    # The market cross.
    k.box(0, -0.8, 0, 1.0, 1.0, 0.5, ASHLAR, bevel=0.03)
    k.box(0, -0.8, 0.5, 0.3, 0.3, 2.8, ASHLAR)
    k.box(0, -0.8, 2.8, 1.1, 0.25, 0.25, ASHLAR)
    stalls = [(-3.1, -0.2, CANVAS_RED, BREAD), (3.1, -0.2, CANVAS_BLUE, CABBAGE), (-3.1, -3.1, CANVAS_PALE, MEAT)]
    if level >= 2:
        stalls.append((3.1, -3.1, CANVAS_RED, HIDE))
    for x, y, canvas, goods in stalls:
        stall(k, x, y, canvas, goods, turn=0.0)
    crate(k, 1.3, -2.4, 0.6)
    barrel(k, -1.3, -2.6, 0.85)
    sack(k, 1.0, -3.3)
    if level >= 3:
        # A covered market hall on posts over the middle.
        for x in (-1.8, 0.0, 1.8):
            for y in (-3.6, -1.6):
                if x == 0.0 and y == -1.6:
                    continue
                k.box(x, y, 0, 0.22, 0.22, 2.6, BEAM, bevel=0.02)
        mm = k.mark()
        roof(k, 4.0, 2.4, 2.6, 35, 0.3, 0.3, 0.14, TILES)
        k.move_since(mm, at(0, -2.6))
    return {}


def storehouse(k, level):
    """A long barn of boards on a stone footing, big doors to the yard, a lean-to of goods beside it, a hoist
    beam over a loft door. Level 2 a cart at the doors, level 3 a stone granary wing."""
    sx, sy = 7.6, 5.0
    footing(k, sx, sy, 0.6, RUBBLE)
    k.box(0, 0, 0.6, sx, sy, 3.0, BOARDS)
    for i in range(7):
        k.box(-sx / 2 + 0.55 + i * (sx - 1.1) / 6, -sy / 2 - 0.04, 0.6, 0.16, 0.1, 3.0, BEAM)
    k.box(0, -sy / 2 - 0.08, 0.6, 2.4, 0.08, 2.4, BOARDS_DARK)
    k.beam((-1.15, -sy / 2 - 0.12, 0.7), (1.15, -sy / 2 - 0.12, 2.9), 0.12, 0.06, BEAM)
    ridge = roof(k, sx, sy, 3.6, 46, 0.5, 0.4, 0.22, SHINGLES)
    gables(k, sx, sy, 3.6, ridge, BOARDS, framed=False)
    # The loft door and its hoist beam.
    k.box(0, -sy / 2 - 0.05, 3.7, 1.0, 0.08, 1.0, BOARDS_DARK)
    k.box(0, -sy / 2 - 0.6, 4.9, 0.18, 1.2, 0.18, BEAM)
    k.box(0, -sy / 2 - 1.1, 3.3, 0.02, 0.02, 1.6, ROPE)
    lean_to(k, sx / 2, sx / 2 + 2.2, 2.0, -2.0, 2.0, 2.6, SHINGLES)
    for i, (dx, dy) in enumerate(((0.6, -1.3), (1.5, -1.2), (0.7, 0.0), (1.5, 0.3), (1.0, 1.3))):
        (crate if i % 2 else barrel)(k, sx / 2 + dx, dy, 0.6 if i % 2 else 0.8)
    for i in range(3):
        sack(k, -2.6 + i * 0.6, -sy / 2 - 0.8)
    if level >= 2:
        cart(k, 2.6, -sy / 2 - 2.0, turn=math.pi / 2 + 0.3, load=SACK)
    if level >= 3:
        m = k.mark()
        footing(k, 3.4, 3.0, 0.5, RUBBLE)
        k.box(0, 0, 0.5, 3.4, 3.0, 2.6, ASHLAR)
        r = roof(k, 3.4, 3.0, 3.1, 45, 0.35, 0.3, 0.18, TILES)
        gables(k, 3.4, 3.0, 3.1, r, ASHLAR, framed=False)
        door(k, 0, -1.5, 0.5, w=0.9, h=1.8)
        k.move_since(m, at(-sx / 2 - 1.6, 1.4, 0, math.pi / 2))
    return {}


def sawmill(k, level):
    """A water-powered saw: a timber mill house by a race, the wheel turning while it saws, an open shed with the
    frame saw over a log on its carriage, logs on skids and planks drying in stacks."""
    sx, sy = 4.4, 3.8
    m = k.mark()
    footing(k, sx, sy, 0.4)
    k.box(0, 0, 0.4, sx, sy, 2.4, BOARDS_DARK)
    door(k, 0.8, -sy / 2, 0.4, w=1.0)
    r = roof(k, sx, sy, 2.8, 45, 0.4, 0.3, 0.2, SHINGLES)
    gables(k, sx, sy, 2.8, r, BOARDS_DARK, framed=False)
    k.move_since(m, at(-2.6, 1.6))
    # The race along the west side, the wheel in it (its axle along Y: the game turns it).
    wx = -2.6 - sx / 2 - 0.7
    k.box(wx, 1.6, -0.4, 1.0, 4.6, 0.42, WATER)
    for dx in (-0.6, 0.6):
        k.box(wx + dx, 1.6, -0.4, 0.25, 4.6, 0.6, RUBBLE)
    for dy in (1.3, 1.9):
        k.box(wx, dy, 0, 0.2, 0.2, 1.3, BEAM)
    part = k.split_off()
    v = part.cylinder(0, 0, -0.18, 1.0, 1.0, 0.36, 16, BOARDS_DARK)
    part.place(v, Matrix.Rotation(math.pi / 2, 4, "X"))
    for i in range(10):
        a = i * math.pi / 5
        part.beam((0.85 * math.cos(a), 0, 0.85 * math.sin(a)), (1.2 * math.cos(a), 0, 1.2 * math.sin(a)), 0.34, 0.06, BOARDS, bevel=0.0)
    # The saw shed: posts, a roof, the log carriage and the frame saw.
    for x, y in ((0.4, -2.6), (3.8, -2.6), (0.4, 0.2), (3.8, 0.2)):
        k.box(x, y, 0, 0.2, 0.2, 2.6, BEAM, bevel=0.02)
    mm = k.mark()
    roof(k, 3.6, 3.0, 2.6, 25, 0.3, 0.25, 0.14, SHINGLES)
    k.move_since(mm, at(2.1, -1.2))
    k.box(2.1, -1.2, 0.5, 0.5, 3.4, 0.25, BEAM)
    log(k, 2.1, -1.2, 0.95, 2.8, 0.24, turn=math.pi / 2)
    k.box(2.1, -1.2, 0.75, 0.9, 0.08, 1.6, BEAM)
    k.box(2.1, -1.2, 1.2, 0.85, 0.03, 0.9, STEEL)
    log_stack(k, -2.6, -2.4, 3.4, rows=3 if level >= 2 else 2, radius=0.2)
    for i in range(2 + (level >= 2) + (level >= 3)):
        for j in range(6):
            k.box(3.4 - i * 1.3 + 0.0, 2.6 + 0.0, 0.05 + j * 0.12, 1.0, 2.0, 0.06, BOARDS)
    return {"wheel": (part, (wx, 1.6, 1.1))}


def forester(k, level):
    """The forester's lodge, a nursery bed of saplings in rows, a water butt and a spade; more rows a level, a
    seed shed at level 3."""
    m = k.mark()
    footing(k, 4.6, 3.8, 0.3)
    block(k, 4.6, 3.8, 0.3, 2.2, BOARDS, False)
    door(k, 0.7, -1.9, 0.3, w=0.9, h=1.8)
    window(k, -1.0, -1.9, 1.1, w=0.6, h=0.5)
    roof(k, 4.6, 3.8, 2.5, 50, 0.5, 0.4, 0.3, THATCH, hip=0.9)
    chimney(k, -1.4, 0.6, 0.3, 4.4, w=0.6)
    k.smoke.append((-1.4, 0.6, 4.6))
    k.move_since(m, at(-2.2, 2.0))
    k.box(1.6, -1.2, -0.04, 5.6, 4.4, 0.08, SOIL)
    fence(k, -1.2, -3.4, 4.4, -3.4)
    rows = 3 + (level >= 2) + (level >= 3)
    for r in range(rows):
        for i in range(4):
            x = -0.4 + i * 1.1 + 0.4
            y = -2.8 + r * 0.9
            k.box(x, y, 0, 0.05, 0.05, 0.5, BEAM)
            k.cylinder(x, y, 0.25, 0.26, 0.02, 0.6 + 0.1 * (r % 2), 6, GREEN)
    barrel(k, -3.8, -0.6, 0.8)
    k.beam((-3.2, -0.4, 0.0), (-3.0, -0.3, 1.2), 0.05, 0.05, BOARDS)
    if level >= 3:
        lean_to(k, 2.0, 4.6, 3.6, 1.6, 1.8, 2.3, THATCH)
        for i in range(3):
            sack(k, 2.6 + i * 0.6, 2.6)
    return {}


def hunter(k, level):
    """The hunter's lodge: antlers over the door, hides stretched on frames, a carcass hanging from a rack; a
    smoking rack and a smokehouse at level 2, a kennel and a lookout on tall legs at level 3."""
    m = k.mark()
    footing(k, 5.0, 4.0, 0.3)
    block(k, 5.0, 4.0, 0.3, 2.3, BOARDS_DARK, False)
    door(k, 0.4, -2.0, 0.3, w=1.0, h=1.9)
    window(k, -1.4, -2.0, 1.1, w=0.6, h=0.5)
    roof(k, 5.0, 4.0, 2.6, 50, 0.5, 0.4, 0.3, THATCH, hip=0.9)
    chimney(k, 1.6, 0.8, 0.3, 4.6, w=0.6)
    k.smoke.append((1.6, 0.8, 4.8))
    # Antlers over the door.
    k.box(0.4, -2.08, 2.55, 0.9, 0.06, 0.06, "straw#d8c8a0")
    for dx in (-0.45, 0.45):
        k.beam((0.4 + dx * 0.5, -2.08, 2.55), (0.4 + dx, -2.08, 3.0), 0.05, 0.05, "straw#d8c8a0")
    k.move_since(m, at(-1.8, 2.0))
    for i in range(2 + (level >= 2)):
        x = 1.2 + i * 1.3
        for dx in (-0.55, 0.55):
            k.box(x + dx, -2.2, 0, 0.08, 0.08, 1.7, BEAM)
        k.box(x, -2.2, 1.6, 1.2, 0.08, 0.08, BEAM)
        k.box(x, -2.22, 0.4, 0.95, 0.04, 1.1, HIDE)
    # The rack with a carcass hanging.
    for dx in (-0.8, 0.8):
        k.box(-1.8 + dx, -2.4, 0, 0.12, 0.12, 2.2, BARK)
    k.box(-1.8, -2.4, 2.1, 1.8, 0.12, 0.12, BARK)
    k.cylinder(-1.8, -2.4, 0.9, 0.22, 0.3, 1.0, 8, MEAT)
    if level >= 2:
        # A smoking rack over a low fire.
        k.box(-3.8, -0.6, 0, 1.2, 1.2, 0.2, CHARCOAL)
        k.box(-3.8, -0.6, 0.2, 0.5, 0.5, 0.1, EMBER)
        for dx in (-0.5, 0.5):
            k.box(-3.8 + dx, -0.6, 0, 0.08, 0.08, 1.6, BEAM)
        k.box(-3.8, -0.6, 1.5, 1.2, 0.08, 0.08, BEAM)
        k.smoke.append((-3.8, -0.6, 0.6))
        # The smokehouse: a narrow boarded tower, the smoke going out under its cap.
        k.box(2.3, 3.2, 0, 1.6, 1.6, 0.5, RUBBLE)
        k.box(2.3, 3.2, 0.5, 1.45, 1.45, 3.0, BOARDS_DARK)
        k.box(2.3, 2.45, 0.5, 0.7, 0.06, 1.5, BOARDS)
        mm = k.mark()
        roof(k, 1.45, 1.45, 3.5, 52, 0.25, 0.2, 0.12, SHINGLES)
        k.move_since(mm, at(2.3, 3.2))
        k.smoke.append((2.3, 3.2, 4.5))
    if level >= 3:
        # The lookout: a boarded hide on four splayed legs, its ladder to the yard.
        lx, ly = 4.2, 3.4
        for dx in (-1, 1):
            for dy in (-1, 1):
                k.beam((lx + dx * 0.85, ly + dy * 0.85, 0), (lx + dx * 0.6, ly + dy * 0.6, 4.6), 0.18, 0.18, BARK)
        for z in (1.6, 3.2):
            for d in (-1, 1):
                w = 0.85 - z * 0.054
                k.beam((lx - w, ly + d * w, z), (lx + w, ly + d * w, z), 0.1, 0.1, BEAM)
                k.beam((lx + d * w, ly - w, z), (lx + d * w, ly + w, z), 0.1, 0.1, BEAM)
        k.box(lx, ly, 4.5, 1.6, 1.6, 0.12, BOARDS)
        k.box(lx, ly, 4.6, 1.5, 1.5, 0.8, BOARDS_DARK)
        for dx in (-0.68, 0.68):
            for dy in (-0.68, 0.68):
                k.box(lx + dx, ly + dy, 5.4, 0.12, 0.12, 0.9, BEAM)
        mm = k.mark()
        roof(k, 1.5, 1.5, 6.3, 45, 0.35, 0.3, 0.2, THATCH, hip=0.4)
        k.move_since(mm, at(lx, ly))
        for dx in (-0.2, 0.2):
            k.beam((lx + dx, ly - 1.7, 0), (lx + dx, ly - 0.8, 4.6), 0.07, 0.07, BEAM)
        for i in range(10):
            t = (i + 0.7) / 10.5
            k.box(lx, ly - 1.7 + 0.9 * t, 4.6 * t, 0.45, 0.06, 0.06, BEAM)
        k.box(3.4, 1.8, 0, 1.4, 1.2, 0.9, BOARDS)
        mm = k.mark()
        roof(k, 1.4, 1.2, 0.9, 35, 0.15, 0.15, 0.08, SHINGLES)
        k.move_since(mm, at(3.4, 1.8))
        fence(k, 2.4, 0.4, 4.6, 0.4)
    return {}


def foundry(k, level):
    """The gun foundry: a stone casting house with a tall furnace stack, a shed over the casting pit, a crane,
    and a new gun on show in the yard. Level 2 a second stack and louvres on the ridge, level 3 a boring tower."""
    sx, sy = 6.6, 4.8
    footing(k, sx, sy, 0.4)
    k.box(0, 0, 0.4, sx, sy, 3.4, RUBBLE)
    door(k, -1.4, -sy / 2, 0.4, w=1.6, h=2.6, open_dark=True)
    k.box(-1.4, -sy / 2 - 0.02, 0.6, 0.9, 0.04, 0.5, EMBER)
    window(k, 1.6, -sy / 2, 1.6, w=0.8, h=0.9, shutters=False)
    ridge = roof(k, sx, sy, 3.8, 42, 0.45, 0.35, 0.22, SHINGLES)
    gables(k, sx, sy, 3.8, ridge, RUBBLE, framed=False)
    stacks = [(sx / 2 - 1.2, 0.8)] + ([(-sx / 2 + 1.2, 0.8)] if level >= 2 else [])
    for x, y in stacks:
        chimney(k, x, y, 0.4, ridge + 3.0, w=1.2)
        k.smoke.append((x, y, ridge + 3.2))
    if level >= 2:
        # Louvres along the ridge let the heat of the pour out.
        k.box(0, 0, ridge - 0.5, 2.6, 1.3, 1.3, BOARDS_DARK)
        for i in range(3):
            for y in (-0.68, 0.68):
                k.box(0, y, ridge - 0.05 + i * 0.27, 2.3, 0.06, 0.13, SOOT)
        roof(k, 2.6, 1.3, ridge + 0.8, 35, 0.25, 0.2, 0.12, SHINGLES)
    # The casting pit's shed and a jib crane.
    for x in (2.2, 4.4):
        for y in (-sy / 2 - 0.4, -sy / 2 - 2.4):
            k.box(x, y, 0, 0.2, 0.2, 2.4, BEAM)
    mm = k.mark()
    roof(k, 2.6, 2.4, 2.4, 25, 0.2, 0.2, 0.12, SHINGLES)
    k.move_since(mm, at(3.3, -sy / 2 - 1.4))
    k.box(3.3, -sy / 2 - 1.4, -0.3, 1.4, 1.4, 0.32, SOOT)
    # The new gun on show: a bronze barrel on a field carriage.
    gx, gy = -2.0, -sy / 2 - 2.0
    v = k.cylinder(0, 0, -1.1, 0.17, 0.12, 2.2, 10, "steel#b89a50")
    k.place(v, Matrix.Translation((gx, gy, 0.85)) @ Matrix.Rotation(math.pi / 2, 4, "X") @ Matrix.Rotation(-0.1, 4, "X"))
    k.box(gx, gy + 0.6, 0.4, 0.5, 1.8, 0.25, BOARDS_DARK)
    for dx in (-0.45, 0.45):
        v = k.cylinder(0, 0, -0.05, 0.55, 0.55, 0.1, 12, BOARDS_DARK)
        k.place(v, Matrix.Translation((gx + dx, gy + 0.2, 0.55)) @ Matrix.Rotation(math.pi / 2, 4, "Y"))
    for i in range(2 + level):
        k.cylinder(-3.2 + i * 0.5, sy / 2 + 0.6, 0, 0.22, 0.22, 0.5, 8, STONE_DARK)
    log_stack(k, sx / 2 + 0.8, 1.0, 2.6, rows=2, radius=0.16, turn=math.pi / 2)
    if level >= 3:
        lean_to(k, -sx / 2, sx / 2, sy / 2 + 0.05, sy / 2 + 2.0, 2.2, 3.0, SHINGLES)
        k.box(0, sy / 2 + 1.0, 0, 3.0, 0.6, 0.9, BEAM)
        # The boring tower at the back: guns were bored standing on end, let down onto the bit from its top.
        tx, ty, th = 0.0, sy / 2 + 1.0, 9.4
        for dx in (-1.15, 1.15):
            for dy in (-1.0, 1.0):
                k.box(tx + dx, ty + dy, 0, 0.26, 0.26, th, BEAM)
        k.box(tx, ty, 3.2, 2.3, 2.0, 2.4, BOARDS_DARK)
        for z in (5.6, 7.5, th - 0.2):
            for dy in (-1.0, 1.0):
                k.box(tx, ty + dy, z, 2.5, 0.18, 0.18, BEAM)
            for dx in (-1.15, 1.15):
                k.box(tx + dx, ty, z, 0.18, 2.2, 0.18, BEAM)
        for dy in (-1.0, 1.0):
            k.beam((tx - 1.15, ty + dy, 5.7), (tx + 1.15, ty + dy, 7.5), 0.14, 0.14, BEAM)
        mm = k.mark()
        roof(k, 2.5, 2.2, th, 45, 0.35, 0.3, 0.16, SHINGLES)
        k.move_since(mm, at(tx, ty))
        # The gun in its sling.
        k.box(tx, ty, 8.2, 0.05, 0.05, 1.2, "straw#c9b678")
        k.cylinder(tx, ty, 5.9, 0.2, 0.14, 2.3, 10, "steel#b89a50")
    return {}


def house_b(k, level):
    """The second look of a house (every other house in a street): the gable to the street instead of the eaves,
    a stone ground floor from level 2, a lean-to at the side. Level 1 a cottage of boards under a gabled thatch,
    level 2 rubble below and framed plaster above, level 3 a tall jettied town house with an oriel."""
    sx, sy = (5.2, 7.0) if level == 1 else (5.6, 7.6)
    plinth = 0.4
    footing(k, sx, sy, plinth)
    if level == 1:
        k.box(0, 0, plinth, sx, sy, 2.4, BOARDS)
        top = plinth + 2.4
    else:
        k.box(0, 0, plinth, sx, sy, 2.6, RUBBLE)
        top = plinth + 2.6
        upper = 2.5 if level == 2 else 2.4
        jetty = 0.0 if level == 2 else 0.35
        k.box(0, -jetty / 2, top, sx + jetty, sy + jetty, upper, OCHRE if level == 3 else PLASTER)
        block(k, sx + jetty, sy + jetty, top, upper, OCHRE if level == 3 else PLASTER, True, front=[(-1.6, -0.9), (0.9, 1.6)], back=[], left=[(-1.0, 1.0)])
        for x in (-1.25, 1.25):
            window(k, x, -(sy + jetty) / 2, top + 0.7, w=0.6, h=0.8)
        top += upper
        if level == 3:
            # A second jettied storey and an oriel over the door.
            k.box(0, -jetty, top, sx + 2 * jetty, sy + 2 * jetty, 2.2, OCHRE)
            block(k, sx + 2 * jetty, sy + 2 * jetty, top, 2.2, OCHRE, True, front=[(-0.5, 0.5)], back=[])
            window(k, 0, -(sy + 2 * jetty) / 2, top + 0.6, w=0.7, h=0.8)
            k.box(0, -sy / 2 - 0.6, plinth + 2.8, 1.4, 0.7, 1.4, BEAM, bevel=0.03)
            window(k, 0, -sy / 2 - 0.95, plinth + 3.0, w=0.9, h=0.9, shutters=False)
            top += 2.2
    door(k, 0.2, -sy / 2, plinth, w=1.0)
    window(k, -1.5, -sy / 2, plinth + 0.9, w=0.6, h=0.7)
    # The roof with its ridge running back from the street: the gable faces it.
    m = k.mark()
    ridge = roof(k, sy, sx, top, 55, 0.5, 0.4, 0.24, THATCH if level == 1 else SHINGLES if level == 2 else TILES)
    gables(k, sy, sx, top, ridge, BOARDS if level == 1 else OCHRE if level == 3 else PLASTER, framed=level > 1)
    k.move_since(m, Matrix.Rotation(math.pi / 2, 4, "Z"))
    chimney(k, -sx / 2 + 0.9, 1.6, plinth, ridge + 0.8)
    k.smoke.append((-sx / 2 + 0.9, 1.6, ridge + 1.0))
    # The lean-to at the side: a woodshed (level 1), a workshop (2), a shop under an awning (3).
    lean_to(k, sx / 2, sx / 2 + 1.8, sy / 2 - 0.4, -sy / 2 + 1.2, 1.9, 2.5, THATCH if level == 1 else SHINGLES)
    if level == 1:
        firewood(k, sx / 2 + 0.9, 0.8, w=2.2, h=1.0)
    elif level == 2:
        k.box(sx / 2 + 0.9, 0.4, 0, 1.2, 1.6, 0.9, BOARDS, bevel=0.02)
        barrel(k, sx / 2 + 0.9, -1.8, 0.8)
    else:
        k.box(sx / 2 + 0.9, -1.0, 0.75, 1.4, 1.2, 0.08, BOARDS)
        for i in range(3):
            crate(k, sx / 2 + 0.5 + i * 0.4, -1.0, 0.35)
        k.slab([(sx / 2 + 0.1, -sy / 2 + 0.6, 2.3), (sx / 2 + 1.9, -sy / 2 + 0.6, 2.3), (sx / 2 + 1.9, -sy / 2 - 0.6, 1.9), (sx / 2 + 0.1, -sy / 2 - 0.6, 1.9)], 0.04, CANVAS_RED)
    barrel(k, -1.6, -sy / 2 - 0.6, 0.85)
    return {}


def tent(k, x, y, turn=0.0, size=1.0, canvas=CANVAS_PALE):
    """A ridge tent: two sloping sheets over a ridge pole on two uprights, the ends closed."""
    m = k.mark()
    half_w = 1.4 * size
    length = 3.2 * size
    h = 2.1 * size
    k.slab([(-half_w, -length / 2, 0.05), (-half_w, length / 2, 0.05), (0, length / 2, h), (0, -length / 2, h)], 0.04, canvas)
    k.slab([(0, -length / 2, h), (0, length / 2, h), (half_w, length / 2, 0.05), (half_w, -length / 2, 0.05)], 0.04, canvas)
    for end in (-length / 2, length / 2):
        v = k.prism([(-half_w, 0.05), (half_w, 0.05), (0, h)], 0.04, canvas)
        k.place(v, Matrix.Translation((0, end, 0)))
    for end in (-length / 2 - 0.05, length / 2 + 0.05):
        k.box(0, end, 0, 0.08, 0.08, h + 0.15, BEAM)
    k.box(0, 0, h, 0.06, length + 0.3, 0.06, BEAM)
    k.move_since(m, at(x, y, 0, turn))


def round_tent(k, x, y, size=1.0, canvas=CANVAS_PALE, pennon=TEAM):
    """A captain's round tent: a drum of canvas under a cone, a pennon on its pole."""
    k.cylinder(x, y, 0, 2.2 * size, 2.2 * size, 1.4 * size, 14, canvas)
    k.cylinder(x, y, 1.4 * size, 2.4 * size, 0.08, 1.8 * size, 14, canvas)
    k.box(x, y, 0, 0.08, 0.08, 4.0 * size, BEAM)
    k.box(x + 0.35, y, 3.5 * size, 0.6, 0.03, 0.35, pennon)


def camp(k, level):
    """The invader's camp (campaign missions 1 and 2): a ring of sharpened stakes with its gate towards the player's
    town (-Y), ridge tents in rows, the captain's round tent, a campfire, horse lines and stacked arms. The middle
    of the ring is the origin; the game stands it behind the camp's regiments."""
    ring = 26.0
    stakes = 120
    gate = 0.16  # half the gate's angle (radians), towards -Y
    for i in range(stakes):
        a = -math.pi / 2 + (i + 0.5) * 2 * math.pi / stakes
        off = (a + math.pi / 2 + math.pi) % (2 * math.pi) - math.pi
        if abs(off) < gate:
            continue
        x, y = ring * math.cos(a), ring * math.sin(a)
        h = 2.4 + 0.25 * ((i * 37) % 5) / 4
        k.cylinder(x, y, 0, 0.14, 0.02, h, 5, BARK)
    # A low bank of earth inside the stakes, and the gate's two posts with a cross beam.
    for side in (-1, 1):
        a = -math.pi / 2 + side * gate
        gx, gy = ring * math.cos(a), ring * math.sin(a)
        k.box(gx, gy, 0, 0.35, 0.35, 3.4, BEAM)
    k.box(0, -ring, 3.2, 2 * ring * math.sin(gate) + 0.6, 0.3, 0.3, BEAM)
    # Tents in two rows either side of the street from the gate, the captain's at the back.
    for row, x in ((0, -9.0), (1, 9.0)):
        for j in range(4):
            tent(k, x, -12.0 + j * 6.5, turn=math.pi / 2, size=1.0 + 0.08 * ((row + j) % 2), canvas=CANVAS_PALE if (row + j) % 3 else "cloth#c8b890")
    round_tent(k, 0, 14.0, 1.2, "cloth#b04a3a")
    tent(k, -15.0, 6.0, turn=0.2)
    tent(k, 15.0, 6.0, turn=-0.2)
    # The campfire with a cauldron on its tripod, logs to sit on.
    k.cylinder(0, -2.0, 0, 0.9, 0.9, 0.15, 10, CHARCOAL)
    k.cylinder(0, -2.0, 0.15, 0.45, 0.45, 0.12, 8, EMBER)
    k.smoke.append((0, -2.0, 0.6))
    for a in (0.0, 2.1, 4.2):
        k.beam((0, -2.0, 1.7), (1.0 * math.cos(a), -2.0 + 1.0 * math.sin(a), 0), 0.06, 0.06, BEAM, bevel=0.0)
    k.cylinder(0, -2.0, 0.6, 0.35, 0.3, 0.45, 10, IRON)
    for a in (0.6, 2.4, 4.0, 5.4):
        log(k, 2.4 * math.cos(a), -2.0 + 2.4 * math.sin(a), 0.2, 1.6, 0.18, turn=a + math.pi / 2)
    # Horse lines at the side: a rope between posts, hay.
    for y in (-6.0, 4.0):
        k.box(-20.0, y, 0, 0.15, 0.15, 1.4, BEAM)
    k.box(-20.0, -1.0, 1.3, 0.04, 10.0, 0.04, ROPE)
    for y in (-4.0, 0.0, 2.6):
        k.cylinder(-18.6, y, 0, 0.7, 0.5, 0.8, 8, "straw#c9b678")
    # Stacked arms: pikes leaning in cones, barrels and sacks of the plunder.
    for x, y in ((5.0, -18.0), (-5.0, -18.0)):
        for a in range(5):
            ang = a * 2 * math.pi / 5
            k.beam((x + 0.6 * math.cos(ang), y + 0.6 * math.sin(ang), 0), (x, y, 2.6), 0.05, 0.05, BEAM, bevel=0.0)
    for i in range(4):
        barrel(k, 12.0 + (i % 2) * 0.8, 14.0 + (i // 2) * 0.8, 0.85)
        sack(k, 13.8 + (i % 2) * 0.6, 12.6 + (i // 2) * 0.6)
    # Banners in the side's colour on tall poles at the gate.
    for side in (-1, 1):
        x = side * 3.6
        k.box(x, -ring + 1.2, 0, 0.1, 0.1, 6.5, BEAM)
        k.box(x + side * 0.6, -ring + 1.2, 5.2, 1.2, 0.04, 1.2, TEAM)
    return {}


TOWN_BUILDERS = {
    "tavern": tavern,
    "chapel": chapel,
    "well": well,
    "brewery": brewery,
    "market": market,
    "storehouse": storehouse,
    "sawmill": sawmill,
    "forester": forester,
    "hunter": hunter,
    "foundry": foundry,
}
