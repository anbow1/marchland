# Marchland — spis plików gry (`public/`)

> Generowany z samych plików przez `npm run docs` (tools/filesDoc.ts): nie poprawiać ręcznie.
> Skąd jest każdy plik i na jakiej licencji: [ASSETS.md](ASSETS.md) i `CREDITS.md` obok plików.
> Formaty plików: `asset-pack/FORMATS.md`; jak je zrobić z modelu: [BLENDER.md](BLENDER.md).

| Katalog | Plików | Razem | Co |
|---|---|---|---|
| `soldiers/` | 19 | 19.6 MB | żołnierze, jeźdźcy, konie (JSON: szkielet z klipami albo części) |
| `people/` | 9 | 14.5 MB | mieszczanie i rzemieślnicy (JSON ze szkieletem i klipami pracy) |
| `props/` | 30 | 4.2 MB | działa, wozy, zwierzęta, towary, broń (JSON: bryła) |
| `buildings/` | 293 | 31.5 MB | budynki na każdy poziom (glTF .glb, z wersją z daleka `_far`), mur, brama, `index.json` |
| `surfaces/` | 60 | 33.2 MB | tekstury powierzchni KTX2 (kolor, normalne, ORM) |
| `sounds/` | 24 | 95 kB | odgłosy walki i pracy (mp3) |
| `icons/` | 5 | 92 kB | ikony aplikacji (PWA) |

## Modele postaci i rzeczy

Kości: liczba kości szkieletu; klipy: nazwa (liczba klatek wypieczonych do tekstury animacji).

| Plik | Rodzaj | Trójkąty | Kości | Klipy (klatki) | Rozmiar |
|---|---|---|---|---|---|
| `people/smith.json` | szkielet | 2994 | 40 | work (193) | 1.2 MB |
| `people/townsman-beard.json` | szkielet | 1643 | 24 | boxwalk (19), boxidle (95), walk (16), idle (77), pickup (144), putdown (156), digging (73), fishing (132), chop (19), swing (79), harvest (37) | 2.0 MB |
| `people/townsman-linen.json` | szkielet | 1646 | 24 | boxwalk (19), boxidle (95), walk (16), idle (77), pickup (144), putdown (156), digging (73), fishing (132), chop (19), swing (79), harvest (37) | 2.0 MB |
| `people/townsman-wool.json` | szkielet | 1647 | 24 | boxwalk (19), boxidle (95), walk (16), idle (77), pickup (144), putdown (156), digging (73), fishing (132), chop (19), swing (79), harvest (37) | 1.8 MB |
| `people/townsman.json` | szkielet | 1244 | 24 | boxwalk (19), boxidle (95), walk (16), idle (77), pickup (144), putdown (156), digging (73), fishing (132), chop (19), swing (79), harvest (37) | 1.8 MB |
| `people/townswoman-dress.json` | szkielet | 1645 | 24 | boxwalk (19), boxidle (95), walk (16), idle (77), pickup (144), putdown (156), digging (73), fishing (132), chop (19), swing (79), harvest (37) | 1.8 MB |
| `people/townswoman-worker.json` | szkielet | 1641 | 24 | boxwalk (19), boxidle (95), walk (16), idle (77), pickup (144), putdown (156), digging (73), fishing (132), chop (19), swing (79), harvest (37) | 1.8 MB |
| `people/townswoman.json` | szkielet | 1645 | 24 | boxwalk (19), boxidle (95), walk (16), idle (77), pickup (144), putdown (156), digging (73), fishing (132), chop (19), swing (79), harvest (37) | 2.0 MB |
| `props/bronzecannon.json` | bryła (prop) | 3999 | — | — | 284 kB |
| `props/cannon.json` | bryła (prop) | 1494 | — | — | 184 kB |
| `props/culverin.json` | bryła (prop) | 3000 | — | — | 422 kB |
| `props/falconet.json` | bryła (prop) | 2999 | — | — | 359 kB |
| `props/fieldgun.json` | bryła (prop) | 3996 | — | — | 307 kB |
| `props/goods/arrows.json` | bryła (prop) | 260 | — | — | 31 kB |
| `props/goods/barrel.json` | bryła (prop) | 240 | — | — | 29 kB |
| `props/goods/bread.json` | bryła (prop) | 400 | — | — | 52 kB |
| `props/goods/chest.json` | bryła (prop) | 1496 | — | — | 195 kB |
| `props/goods/crate.json` | bryła (prop) | 132 | — | — | 12 kB |
| `props/goods/grapes.json` | bryła (prop) | 8997 | — | — | 906 kB |
| `props/goods/lumber.json` | bryła (prop) | 220 | — | — | 23 kB |
| `props/goods/meat.json` | bryła (prop) | 400 | — | — | 35 kB |
| `props/goods/musket.json` | bryła (prop) | 700 | — | — | 85 kB |
| `props/goods/ore.json` | bryła (prop) | 600 | — | — | 26 kB |
| `props/goods/sack.json` | bryła (prop) | 92 | — | — | 6 kB |
| `props/goods/stone.json` | bryła (prop) | 220 | — | — | 23 kB |
| `props/goods/tanFrame.json` | bryła (prop) | 108 | — | — | 13 kB |
| `props/goods/weaponRack.json` | bryła (prop) | 1499 | — | — | 184 kB |
| `props/handcart.json` | bryła (prop) | 522 | — | — | 57 kB |
| `props/horsegun.json` | bryła (prop) | 3497 | — | — | 386 kB |
| `props/limber.json` | bryła (prop) | 480 | — | — | 50 kB |
| `props/mortar.json` | bryła (prop) | 1185 | — | — | 133 kB |
| `props/pig.json` | bryła (prop) | 320 | — | — | 94 kB |
| `props/wagon.json` | bryła (prop) | 1200 | — | — | 235 kB |
| `props/weapons/kite.json` | bryła (prop) | 700 | — | — | 38 kB |
| `props/weapons/lance.json` | bryła (prop) | 172 | — | — | 11 kB |
| `props/weapons/sabre.json` | bryła (prop) | 599 | — | — | 50 kB |
| `props/weapons/spear.json` | bryła (prop) | 898 | — | — | 87 kB |
| `soldiers/archer.json` | szkielet | 3477 | 24 | recoil (22), draw (31), block_1 (18), idle (154), walk (32), run (22), impact (22), death (118), death_1 (70) | 1.3 MB |
| `soldiers/artilleryman.json` | szkielet | 1593 | 24 | idle (114), walk (20), pickup (144), putdown (156) | 1.1 MB |
| `soldiers/crossbowman.json` | szkielet | 3443 | 24 | recoil (36), draw (27), block_1 (18), idle (154), walk (40), run (22), impact (22), death (118), death_1 (70) | 1.3 MB |
| `soldiers/cuirassier_rider.json` | części (limbs) | 4184 | — | — | 805 kB |
| `soldiers/dragoon_rider.json` | części (limbs) | 3199 | — | — | 289 kB |
| `soldiers/horse.json` | koń z części | 3591 | — | — | 343 kB |
| `soldiers/hussar_rider.json` | części (limbs) | 3191 | — | — | 359 kB |
| `soldiers/knight.json` | części (limbs) | 3189 | — | — | 183 kB |
| `soldiers/knight_rider.json` | części (limbs) | 3195 | — | — | 490 kB |
| `soldiers/landsknecht.json` | szkielet | 4311 | 24 | stab (99), block_1 (18), idle (227), walk (40), run (22), impact (22), death (118), death_1 (70) | 1.8 MB |
| `soldiers/lineman.json` | szkielet | 3453 | 24 | recoil (36), draw (27), block_1 (18), idle (320), walk (40), run (22), impact (22), death (118), death_1 (70) | 1.7 MB |
| `soldiers/militia.json` | szkielet | 3197 | 24 | stab (99), block_1 (18), idle (227), walk (40), run (22), impact (22), death (118), death_1 (70) | 1.6 MB |
| `soldiers/musketeer.json` | szkielet | 3446 | 24 | recoil (36), draw (27), block_1 (18), idle (320), walk (40), run (22), impact (22), death (118), death_1 (70) | 1.8 MB |
| `soldiers/pikeman.json` | szkielet | 4317 | 24 | stab (99), block_1 (18), idle (227), walk (40), run (22), impact (22), death (118), death_1 (70) | 1.6 MB |
| `soldiers/rider.json` | części (limbs) | 3199 | — | — | 185 kB |
| `soldiers/rifleman.json` | szkielet | 3441 | 24 | recoil (36), draw (27), block_1 (18), idle (320), walk (40), run (22), impact (22), death (118), death_1 (70) | 1.7 MB |
| `soldiers/swordsman.json` | szkielet | 4103 | 24 | slash (46), block_1 (18), idle (227), walk (34), run (22), impact (22), death (118), death_1 (70) | 1.9 MB |
| `soldiers/warhorse.json` | szkielet | 2999 | 40 | idle (62), walk (33), gallop (16), graze (151), fall (25), trot (24) | 1.3 MB |

## Budynki

`buildings/<rodzaj>_<poziom>.glb`; w komórce: poziom: trójkąty / trójkąty wersji z daleka. Poziomy 1–3 to epoka
pierwsza (`b` — druga odmiana domu), 4–5 to epoki druga i trzecia (przód budynku z własnego zestawu dokładany do
bryły poziomu 3: „przód”). Do tego `wall.glb` (odcinek muru) i `gate.glb` (brama).

| Rodzaj | Poziomy |
|---|---|
| `armourer` | 1: 4690 / 1031 · 2: 4858 / 1068 · 3: 5438 / 1196 · 4: 648 (przód) · 5: 600 (przód) |
| `bakery` | 1: 8220 / 1808 · 2: 8828 / 1942 · 3: 8916 / 1961 · 4: 836 (przód) · 5: 600 (przód) |
| `barracks` | 1: 4768 / 1048 · 2: 4944 / 1087 · 3: 5220 / 1148 · 4: 580 (przód) · 5: 856 (przód) |
| `brewery` | 1: 3956 / 870 · 2: 4448 / 978 · 3: 5232 / 1151 · 4: 648 (przód) · 5: 600 (przód) |
| `butcher` | 1: 3748 / 824 · 2: 3960 / 871 · 3: 6484 / 1426 · 4: 648 (przód) · 5: 600 (przód) |
| `camp` | 1: 4388 |
| `cathedral` | 1: 3884 / 854 · 2: 3956 / 870 · 3: 4044 / 889 · 4: 492 (przód) · 5: 532 (przód) |
| `chapel` | 1: 952 / 300 · 2: 1220 / 300 · 3: 1332 / 300 · 4: 492 (przód) · 5: 532 (przód) |
| `farm` | 1: 3036 / 667 · 2: 3152 / 693 · 3: 3464 / 762 · 4: 864 (przód) · 5: 872 (przód) |
| `fisher` | 1: 2852 / 627 · 2: 4004 / 880 · 3: 5700 / 1254 · 4: 492 (przód) · 5: 532 (przód) |
| `fletcher` | 1: 3484 / 766 · 2: 4332 / 953 · 3: 6516 / 1433 · 4: 648 (przód) · 5: 600 (przód) |
| `forester` | 1: 1460 / 321 · 2: 1588 / 349 · 3: 2168 / 476 · 4: 492 (przód) · 5: 532 (przód) |
| `fortress` | 1: 29999 |
| `foundry` | 1: 1480 / 325 · 2: 1924 / 423 · 3: 2824 / 621 · 4: 648 (przód) · 5: 600 (przód) |
| `gunsmith` | 1: 1864 / 375 · 2: 2556 / 528 · 3: 3096 / 646 · 4: 648 (przód) · 5: 688 (przód) |
| `house` | 1: 4936 / 1085 · 1b: 2504 / 550 · 2: 5368 / 1180 · 2b: 4156 / 914 · 3: 8124 / 1787 · 3b: 6840 / 1504 · 4: 492 (przód) · 5: 532 (przód) |
| `hunter` | 1: 944 / 300 · 2: 1332 / 300 · 3: 2600 / 572 · 4: 492 (przód) · 5: 532 (przód) |
| `ironMine` | 1: 2628 / 578 · 2: 2788 / 613 · 3: 3396 / 747 · 4: 644 (przód) · 5: 900 (przód) |
| `keep` | 1: 21790 |
| `keepkit` | 1: 3316 · 2: 2952 · 4: 1816 · 5: 3204 |
| `manufactory` | 1: 4644 / 982 · 2: 6224 / 1330 · 3: 7344 / 1576 · 4: 648 (przód) · 5: 688 (przód) |
| `market` | 1: 3964 / 872 · 2: 4408 / 969 · 3: 4872 / 1071 · 4: 492 (przód) · 5: 532 (przód) |
| `pigFarm` | 1: 756 / 300 · 2: 888 / 300 · 3: 2520 / 554 · 4: 864 (przód) · 5: 872 (przód) |
| `powderMill` | 1: 2492 / 501 · 2: 3348 / 689 · 3: 4164 / 869 · 4: 648 (przód) · 5: 688 (przód) |
| `quarry` | 1: 1764 / 388 · 2: 2604 / 572 · 3: 3288 / 723 · 4: 644 (przód) · 5: 900 (przód) |
| `sawmill` | 1: 1536 / 300 · 2: 1720 / 338 · 3: 1792 / 354 · 4: 648 (przód) · 5: 688 (przód) |
| `smelter` | 1: 2132 / 469 · 2: 2168 / 476 · 3: 2436 / 535 · 4: 648 (przód) · 5: 600 (przód) |
| `smithy` | 1: 2566 / 564 · 2: 12000 / 2638 · 3: 11999 / 2639 |
| `stable` | 1: 952 / 300 · 2: 1068 / 300 · 3: 3664 / 806 · 4: 864 (przód) · 5: 872 (przód) |
| `storehouse` | 1: 1596 / 351 · 2: 1884 / 414 · 3: 2412 / 530 · 4: 832 (przód) · 5: 900 (przód) |
| `tannery` | 1: 1460 / 321 · 2: 1644 / 361 · 3: 1920 / 422 · 4: 648 (przód) · 5: 600 (przód) |
| `tavern` | 1: 3576 / 786 · 2: 6676 / 1468 · 3: 6784 / 1492 · 4: 648 (przód) · 5: 600 (przód) |
| `tower` | 1: 6620 / 1456 · 2: 6700 / 1474 · 3: 7016 / 1543 |
| `townHall` | 1: 5912 / 1300 · 2: 6956 / 1530 · 3: 7132 / 1569 · 4: 492 (przód) · 5: 532 (przód) |
| `vineyard` | 1: 1764 / 388 · 2: 2572 / 565 · 3: 5048 / 1110 · 4: 864 (przód) · 5: 872 (przód) |
| `well` | 1: 872 / 300 · 2: 940 / 300 · 3: 1028 / 300 · 4: 492 (przód) · 5: 532 (przód) |
| `windmill` | 1: 6548 / 454 · 2: 6800 / 508 · 3: 6888 / 528 · 4: 600 (przód) · 5: 688 (przód) |
| `winery` | 1: 2740 / 602 · 2: 3012 / 662 · 3: 5888 / 1295 · 4: 648 (przód) · 5: 600 (przód) |
| `woodcutter` | 1: 2900 / 638 · 2: 3140 / 690 · 3: 3392 / 746 · 4: 492 (przód) · 5: 532 (przód) |

## Powierzchnie i dźwięki

Powierzchnie (`surfaces/<nazwa>_color|normal|orm.ktx2`, ze skanów w `src/assets/photo` przez
`tools/encode_surfaces.mjs`): `ashlar`, `bark`, `beam`, `boards`, `brick`, `dirt`, `dry_grass`, `farm_soil`, `forest_floor`, `leaves`, `meadow`, `mud`, `pasture`, `plaster`, `rock`, `rubble`, `shingles`, `slate`, `thatch`, `tiles`.

Dźwięki (`sounds/`): `impact_metal_light_000.mp3`, `impact_metal_light_001.mp3`, `impact_metal_medium_000.mp3`, `impact_metal_medium_001.mp3`, `impact_metal_medium_002.mp3`, `impact_mining_000.mp3`, `impact_mining_001.mp3`, `impact_mining_002.mp3`, `impact_plate_heavy_000.mp3`, `impact_plate_medium_000.mp3`, `impact_plate_medium_001.mp3`, `impact_punch_heavy_000.mp3`, `impact_punch_medium_000.mp3`, `impact_punch_medium_001.mp3`, `impact_soft_heavy_000.mp3`, `impact_soft_heavy_001.mp3`, `impact_soft_medium_000.mp3`, `impact_soft_medium_001.mp3`, `rpg_chop.mp3`, `rpg_knife_slice.mp3`, `rpg_knife_slice_2.mp3`, `rpg_metal_click.mp3`, `rpg_metal_latch.mp3`.
