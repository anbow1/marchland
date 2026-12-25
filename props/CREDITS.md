# Props

Made by `tools/blender/prop.py` (thinned, colours from the textures into the vertices, turned and scaled
for the game). All licensed **CC BY 4.0**.

- `handcart.json` — the barrow a carrier pushes at transport level 2: **"Wooden hand truck low poly 3D"** by
  **3dAssetsForGames** (https://sketchfab.com/3d-models/wooden-hand-truck-low-poly-3d-0f315d73830046159f339e3f86028f9a).
- `wagon.json` — the wagon at transport level 3: **"Old wooden cart (revamp)"** by **NoodlePoodle**
  (https://sketchfab.com/3d-models/old-wooden-cart-revamp-61fb887cf1e94c7d8b55332a5b6d48f6). Its horse is the
  game's own.
- `pig.json` — the pigs in the sty: **"Curious Pink Pig animal 3d model free"** by **iRahulRajput**
  (https://sketchfab.com/3d-models/curious-pink-pig-animal-3d-model-free-f40237ad33df4a2896e5978fe489d412).

- `cannon.json` — the field gun (and the gun on show before the foundry): **"Cannon"** by **Lyskilde**
  (https://sketchfab.com/3d-models/cannon-84d7315b51c9473cb3cfd1501a5e5e03).
- `fieldgun.json` — the third age's guns (the field guns): **"British field cannon - 1815 -
  free download"** by **Andy woodhead** (https://sketchfab.com/3d-models/british-field-cannon-1815-free-download-c027cb2e6e764f4196f27c94b5f770d5).
  Darkened for the game (`prop.py --gain 0.35 --pale 0.22,0.18,0.14`: its pale wheels and carriage read as silver in
  the sun), about 4 000 triangles so the wheels keep their spokes.
- `falconet.json` — the second age's light gun: **"Cannon"** by **Chenchanchong**
  (https://sketchfab.com/3d-models/cannon-d5a397bd5d1141149129dc08d96b8bab). 2.4 m, 3 000 triangles, `--gain 0.6`.
- `culverin.json` — the second age's long gun: **"KCISA-수원화성_홍이포(Cannon)"** by **Korea Culture Information Service
  Agency** (https://sketchfab.com/3d-models/kcisa--cannon-79d751e182a141999390c79caf43b81e): the hongipo, Korea's copy of
  the Dutch culverin of the 17th century. 3.8 m, 3 000 triangles, `--gain 0.45 --pale 0.24,0.2,0.16` (its pale barrel
  and carriage darkened).
- `horsegun.json` — the third age's horse guns: **"12 Pound Cannon"** by **iedalton**
  (https://sketchfab.com/3d-models/12-pound-cannon-2662865f331146c59129cd7901fa8db1). 2.8 m, 3 500 triangles, `--gain 0.5`.

All under CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/).
- `mortar.json` — the mortar: **"Medieval Mortier"** by **ViktorKom**
  (https://sketchfab.com/3d-models/medieval-mortier-a931843c33b048359019263b70168207).

## goods/ (CC0)

Made by `prop.py` from **KayKit** packs by **Kay Lousberg** (www.kaylousberg.com), licensed **CC0**:
"Medieval Hexagon Pack 1.0" (`lumber`, `stone`, `sack`, `barrel`, `crate`, `arrows`) and "Restaurant
Bits 1.0" (`bread` from crate_buns, `meat` from crate_ham).

## Weapons and shields (`props/weapons/`, and inside the soldiers)

Baked by `prop.py`, turned into the weapons' frame by `tools/weapons.py canon` (the riders' kit) or set into a
skinned soldier in place of the game's own box-built ones by `tools/weapons.py polearm|shield`. All **CC BY 4.0**
(http://creativecommons.org/licenses/by/4.0/) but the cannon (CC0).

- `weapons/lance.json` — the knights' lance: **"Lance"** by **jwclark** (https://sketchfab.com/jwclark).
- `weapons/spear.json` — the light horse's spear, and the militia's (in `soldiers/militia.json`): **"Spear"** by
  **mr00T** (https://sketchfab.com/mr00T).
- `weapons/sabre.json` — the hussars' and cuirassiers' sabre: **"Polish/Ottoman Sabre"** by **leeeck**
  (https://sketchfab.com/leeeck).
- `weapons/kite.json` — the riders' shield, and the pikemen's, landsknechts' and swordsmen's (in their soldiers, the face a little
  in the side's colour): **"Old Shield"** by **Oleksandr Pelypenko** (https://sketchfab.com/ape.cgart).
- The militia's round shield (in `soldiers/militia.json`): **"Medieval shield"** by **Danila**
  (https://sketchfab.com/danila_).
- The pikemen's pike (in `soldiers/pikeman.json`; one of the three in the file): **"Pike"** by **Simon**
  (https://sketchfab.com/Sipion).
- `bronzecannon.json` — the first age's cannon: **"Bronze cannon on a gun carriage"** by **Virtual Museums of
  Małopolska** (Wirtualne Muzea Małopolski, https://sketchfab.com/WirtualneMuzeaMalopolski), **CC0**: its display
  plinth left out (`prop.py --drop podstawa`), welded and thinned from 167 000 to 4 000 triangles (`--weld`).
- `goods/chest.json` — gold (carried, and in yards): **"treasure chest"** by **reizel** (https://sketchfab.com/reizel),
  **CC BY 4.0**: the chest alone (the boards and the heap of coins round it left out), thinned to 1 500 triangles.
- `goods/ore.json` — iron ore: **"Iron Ore (FREE)"** by **VX-Designs** (https://sketchfab.com/vxdesigns), **CC BY 4.0**.
- `goods/grapes.json` — grapes: **"Grapes"** by **3Dee** (https://sketchfab.com/mellydeeis), **CC BY 4.0**, thinned
  from 143 000 to 9 000 triangles.
- `goods/musket.json` — muskets: **"Musket"** by **Connor S. Nielsen** (https://sketchfab.com/ConnorNielsen),
  **CC BY 4.0**.
- `goods/weaponRack.json` — weapons standing in a yard: **"Medieval Weapon Rack"** by **Noobozkurt**
  (https://sketchfab.com/noobozkurt), **CC0**.
- `goods/tanFrame.json` — hides in a yard: **"Low Poly Tannery"** by **Steamcraft** (https://sketchfab.com/Steamcraft),
  **CC BY 4.0**; the hide's see-through texels filled with its own brown.
