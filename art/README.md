# The art

`art/make.sh` draws everything and packs it on the sheets in `art/out`. With names it draws only those: `art/make.sh kiln sheep_walk`.

- `check_pack.py` compares two packs: every picture must have the same pixels and the same anchor. `python3 art/check_pack.py art/out NEW` also shows what each theme weighs before and after. `check_pack_rules.py` packs a few made-up pictures and looks where they went.
- `unpack.py` fills the work folder from the present sheets, in seconds. Then a named draw is enough and all other pictures stay the same: `python3 art/unpack.py && art/make.sh kiln`. Use it after a merge.
- `kit.py` the building kit. `homes, handsome, town, farms, land, plants, works, sites, signs, beauty, bridges, fire, halls, stone, water, gods, elite, elite_life, iron, war_things, warships, warboats` hold the models. `models.py` is their table.
- `people, work, animals, boats, water, soldiers, horses, camp, war_things, warships, warboats` hold the figures. `figures.py` is their table. `sizes.py` says how large they are. `building.py` holds what makes a building site live: trenches, ways, piles, a roof of canvas, a fire. `workplaces.py` holds the places of work that got an outline of their own (fold, pigsty, forester, yard, landing, clay pit, sauce yard, salt pans), and it says where a fire looks out there. `packed.py` and `wares.py` hold the loads that have a shape of their own. After a new shape of a heap or a piece, measure its brightness again in `works_stock.json`: that file holds the brightness of the old shape.
- `ground.py` draws kerbs, smoke and fish. The ground itself, cliffs, walls and mountains have no pictures: the page works them out (`src/view/groundPatches.ts`, `groundNoise.ts`, `height.ts`, `rocks.ts`, `relief.ts`). `reduce.py` makes pixels, `pack.py` the sheets, `sheet.py` a page to judge.

## A new picture, step by step

1. Write the model where its kind lives and add its line in `models.py` or `figures.py`. For pictures that only some towns use, add a theme in `THEMES` in `pack.py` and say in `themesOf` in `src/view/art.ts` which towns need it. What has no theme lies in `town`, and every visitor waits for it before the title.
2. Set `export TMPDIR="$(mktemp -d)"` for this worktree before using `unpack.py`. It replaces the `senate-art` folder in that cache. Run `python3 art/unpack.py && art/make.sh NAME ...` to redraw the named pictures and repack the sheets. Sheet numbers, positions and file sizes can change.
3. For a building, run `python3 art/sheet.py art/out "$TMPDIR/look.png" NAME`. The preview uses Bun to draw its ground. For a figure, check it in the built game with the hidden browser. Run `bun test test/sheets.test.ts` and `bun run build` to check the sheet bounds and page size. Use the shared command queue when working in a round that has one.

`git merge` cannot join two packs. Take the sheets, `sprites.json`, `sheets.json` and `palette.json` of one side together. Redraw the names from the other side with step 2. Old packs may contain a ground sprite named `land`. Step 2 removes it. To remove it with a repack alone, use the same private cache:

```sh
W="$TMPDIR/senate-art"
python3 art/unpack.py &&
  python3 art/ground.py "$W/g" &&
  python3 art/pack.py "$W/s" "$W/g" art/out
```

`test/sheets.test.ts` checks that the old sprite is gone.

## Great works

A great work grows part by part. Its table, its finished model and the kit of poles, heaps and cords are in `monuments.py` (`GROW`, `KIT`). `great_grow.py` draws every state in Blender, `great_sheets.py` keeps only what a state changes and writes one table for the game. They are not in `models.py`, because a state is no model of its own.

```sh
export TMPDIR="$(mktemp -d)"
python3 art/unpack.py && art/great.sh kit great_bronze great_temple circus
W="$TMPDIR/senate-art"; python3 art/ground.py "$W/g" && python3 art/pack.py "$W/s" "$W/g" art/out
```

- Ask first if a table is whole, in some seconds: `Blender -b --factory-startup --python-exit-code 1 -P art/great_grow.py -- circus 0 check`.
- `great_sheets.py` lays every work together as the game does and prints how many pixels differ. `end` must be 0. `outline` is the largest number of pixels, in one of the states it asked, that one sees too much or too little. `colour` says how many pixels of a hundred have a colour that one can tell from the true one. Look at some states too: a number does not see everything.
- The two giants (`colosseum`, `great_circus`) begin with the finished picture of the small one: draw `amphitheatre` and `circus` first. The Colosseum has two sides, the sundial one (`VIEWS`).
- `end` and `outline` are asked of the pictures before they are packed. Look also at some states that are read back out of the sheets: a wrong place of a whole picture shows only there.
- Each work is a theme of its own, and so is the kit. A new work needs its name in `THEMES`.
- A map (`gwm_`) holds numbers and no colours. It is written in the colours of `palette.json`, so `pack.py` puts the bare number on the sheet.

## Who builds the great works

`bricks.py`, theme `bricks`: the brickyard, the camp, bricks and bronze, and the masters on the road.

| Name | Size | Stage | What |
|---|---|---|---|
| `brickyard_1` | 2 | March to October | Rows dry on the grass and below the long roof. Side 0 has the table of the moulder |
| `brickyard_2` | 2 | November to February | The rows are gone, straw lies over the clay |
| `brickyard_fire_1..3` | 2 | on both | Flames in the mouth, and the glow between the tiles on top. That glow shows from all four sides (180 ms) |
| `brickyard_work_1..6` | 2 | on `brickyard_1` | A man fills the mould, a girl turns the bricks of yesterday (260 ms) |
| `brickyard_cover` | 2 | on `brickyard_1` | The player stopped the work: straw over the rows, a cloth over the table |
| `brickyard_burns` | 2 | 1 | Its flames, the loop of three. Its ruin is `ruin2` |
| `camp_1` | 3 | nobody lives there | Tents shut, the cloth rolled up, the fire cold |
| `camp_2` | 3 | they live there | The plan on the table, food, washing, a stone half cut |
| `camp_fire_1..3` | 3 | on `camp_2` | The cooking fire (180 ms) |
| `camp_work_1..6` | 3 | on `camp_2` | A cook, two masters over the plan, a builder who cuts a stone (420 ms) |
| `camp_sleep_1..2` | 3 | on `camp_2`, at night | Feet look out of the tents. One man cannot sleep and sits at the fire (1800 ms) |

While they are built they use `site2` and `site3`, as all others. Smoke and glow are in `src/view/bricksPoints.json`. `masters` (walk, 8): one leads a mule with the tool box, the rods and the rolled plan, an older one walks behind. One picture. `brick` and `bronze` are goods like all others: `cart_`, `cartless_`, `carrier_`, `piece_`, `pile_` and `store_`. The man who carries bricks is A, the one with bronze is B. The signs `bricks` and `bronzeBars` are in `icons/more.py`.

## Joined town models

Run `python3 art/detail_views.py` to list the workshop, nature and public jobs once each, including the raft. Use `home_views.py` separately for homes. The lists share one check for duplicate names. A shadow, fire or moving part belongs with the model that hides it.

| Owner | Jobs | Shared models |
| --- | ---: | --- |
| [Works](works_views.py) | 124 | Market sections and shadows, landing, quay, watchtowers, yard, fires, wood, clay and stone piles |
| [Nature](nature_finish.py) | 67 | Olive bench, garden trough and its water |
| [Public](public_views.py) | 223 | Walls, shops and yards of war, see [war_things.py](war_things.py) and [warships.py](warships.py), iron from the land, the port, the slip, the gate inn and the works of the shore, see [water.py](water.py), the temples of [gods.py](gods.py) with their shared sites, altars and feast layers, gate piers and arch, pool edges and corners, plus the raft figure |

[detail_views.py](detail_views.py) builds the same shape for the picture, the [sunlight check](detail_light.py) and [snow](roofs.py). Use [detail_street.py](detail_street.py) for tiles, gutters and weathered plaster, [detail_fittings.py](detail_fittings.py) for chipped stone, joints and fittings, and [detail_finish.py](detail_finish.py) for palette and exposure. Keep each material rule with its owner.

## Home details and layers

`python3 art/home_views.py` lists the home jobs for a named draw. Keep the same private `TMPDIR` from unpacking through packing. The extra `.npz` files in `senate-art/r` identify exposed wall, roof and ground pixels. Keep these beside the renders. They do not go into the game. The original lighting and accent references in `home_light.json` stay fixed between redraws.

For a single CPU view, use `blender -b --factory-startup --python-exit-code 1 -P art/render.py -- "$PROOF/r" 0/1 --view home2_2_0_0`. Use a separate proof folder. Run `reduce.py` and `pack.py` on that folder. The normal named draw still makes all four views on Metal.

Run `blender -b --factory-startup --python-exit-code 1 -P art/home_layers.py` to check the masks before drawing. After packing, build the snow map from the new crop positions. Both commands take the same sheet folder.

```sh
blender -b --factory-startup --python-exit-code 1 -P art/roofs.py -- "$TMPDIR" art/out
python3 art/roofs.py "$TMPDIR" art/out
```

Open ground takes snow too where `OPEN` in `roofs.py` names the picture: sites, ore, loose stones.

Snow uses one sample per two pixels in each direction. Moving a picture by one
pixel on its sheet can change which eaves get snow. `roof_grid.json` records
the even or odd column and row of the ground anchor for each roof or painted
surface. The packer allows one extra pixel where needed to keep those pairs
together. Keep the entries when replacing a model. For a new roof, record
`[(x + ax) % 2, (y + ay) % 2]` from its approved `sprites.json` entry.
The grid belongs to the packer and takes no space in the game.

## Room in the file

The build warns at 15,000,000 bytes. It stops at 16,000,000 bytes. This budget covers the complete offline page with all sprite classes.

A byte of a sheet needs a seventh more in the page, because the page is plain UTF-8 text (`src/boot/bytes.ts`). What pictures cost in the page, measured in December 2026:

| What | Room |
|---|---|
| A building | 200 KB for a million pixels, with a rich wall or much garden up to 290 |
| Its shade | 0.3 to 0.8 KB a view |
| A person, 8 pictures in 4 directions | 4 to 6 KB; a cart with oxen 37 KB |
| A layer that changes little, such as flames or an awning | 0.1 to 0.3 KB a picture |

What keeps it small, the best first: a rule in the page and no picture; one part that is shown many times; a stage as a layer on the stage before it, and not as a whole new building; a building that looks the same from two sides, because equal pictures are kept once. Tried in December 2026 without success, so do not spend time on it: pictures that are the mirror of another one (there are none, the light always comes from the left), and other orders or sizes of the sheets (1% at best).

## Sheets

`pack.py` writes `sheet0.webp` and further (WebP without loss, and it looks whether every pixel comes back), `sprites.json` with the place of each name, `sheets.json` with the theme of each sheet, and `palette.json` with the colours. The red byte holds the index directly, from 0 to 255. The master table is `art/detail_palette256.json`. That is one byte for a pixel on the graphics card in place of four (`src/view/sheetBatcher.ts`). `unpack.py` and `sheet.py` give the colours back. The first 123 entries preserve the original colours and shadows. Pictures of one model lie beside each other and shades have sheets of their own, so that the page stays small.

**Themes**: `THEMES` in `pack.py` names the pictures that only some towns need. The page keeps their sheets packed until `loadArtOf` in `src/view/art.ts` asks for them. A new people or a monument gets a theme there and one line in `loadArtOf`; then it costs nothing at the start. All other names are `town`.

**What `pack.py` leaves out**: pictures that the page never shows, such as a trestle seen from behind (`UNSEEN`; `test/door-pictures.test.ts` looks that no needed one goes), and shades in `town` that are nearly the same as one that is there (`ALIKE`). Such a shade keeps its name and takes the picture of the other one. So a small change of a shade may not show: then make `ALIKE` smaller.

**A merge with sheets of somebody else**: take the sheets of one side, `python3 art/unpack.py`, then draw your own names with `art/make.sh NAME ...`. `unpack.py FOLDER` also reads the PNG sheets of before.

## Names

**Buildings: `kind_stage_variant_side`**, and the same with `_s` for the shade. Side 0 looks left-down, 1 left-up, 2 right-up, 3 right-down. The anchor is the middle of the plot on the ground.

**Figures: `Pname_frame_dir`**, directions as above. The anchor is the point between the feet, or the middle of the boat or cart. **The shade is inside the picture**: put no `blob` under them. Only what flies (`swallow`, `gull`, `dove_fly`, `heron_fly`) has no shade: its anchor is the body, so lift it by 40 to 90 px and lay a `blob` on the ground.

**A picture on a building** (`kiln_work_...`, `store_pottery_...`): same anchor, same side as the building, drawn directly after it. What the building hides is already cut away, from each side. A picture that shows nothing is 1 x 1 pixel. In the art such a layer begins with `inside(m, building)`: the building becomes invisible and only cuts. `reduce.py` gives people and animals inside a building the same darker edge as those outside, and drops crumbs of fewer than 7 pixels that a wall leaves.

**Looks**: which pictures stand for the same thing is in one table, `src/data/cast.ts`: residents, hawkers, drivers with donkeys, light over homes, small things at doors. Draw a new look, write its name there, and the game uses it.

## Figures

A man is 38 px high: `put()` in `people.py` stretches a pose, `body()` keeps the head small. One walk (8 pictures) covers one tile: `STEPS` in `src/view/people.ts`. `walk()` in `people.py` knows that length, so a planted foot stays nearly where it is: it slides 4 px in a short tunic and 6 px in a long dress. A longer step (`CALM`, `DRESS`) slides less, but then people hurry, and calm is worth more. Only one picture in four may be wide.

| Name | Frames | What | Speed |
|---|---|---|---|
| All people and carts from before | 8 | Larger, same names | |
| `cart_beans` `cart_pork` `cart_fish` `cart_wool` `cart_cloth` | 8 | Donkey cart with the new goods | walk |
| `driverA..D` `donkeyA..B` | 8 | With `cart` and `cart_GOOD` one team: three pictures with one anchor. The order from back to front depends on the direction: `CART_ORDER` in `src/view/people.ts` | walk |
| `manC..F` `womanC..E` `boy` | 8 | More residents, also with `_jar`. Their bodies differ: `BODIES` in `people.py` | walk |
| `foodmanB` `foodwoman` `potmanB` `potwoman` `farmerB..C` `sackB..C` | 8 | The same work in other clothes | walk |
| `matron` / `matron_stand` | 8 / 4 | The lady of a Handsome house: white dress, red mantle with a golden border | walk / 900 ms |
| `nurse` / `nurse_stand` | 8 / 4 | An old nurse in brown who leads a child by the hand. One picture | walk / 900 ms |
| `sweep` | 6 | A broom before the door | 170 ms |
| `oxcart` | 8 | Two white oxen and an empty cart. The load is `oxload_...`, see Stone | walk |
| `plough` | 8 | Two white oxen, a plough, a man | slow walk |
| `hammer` | 6 | Mason cuts a stone | 110 ms a frame |
| `split` | 6 | Woodman splits a log on a block | 130 ms |
| `chop` | 6 | Woodman fells a tree. The trunk stands .32 tile before him and is not in the picture | 130 ms |
| `dig` | 6 | Spade and clay | 160 ms |
| `cut` | 6 | Sickle in the wheat | 140 ms |
| `bind` | 6 | A woman ties a sheaf | 200 ms |
| `net` | 6 | Hauls a net. The water lies .3 to .6 tile before him | 180 ms |
| `haul` | 6 | Pulls a rope down | 160 ms |
| `sow` | 8 | Walks and throws seed | slow walk |
| `porter` | 8 | Long jar on the shoulder, for ships | walk |
| `fisher` | 8 | Net on the shoulder, basket of fish. `fisherB` and `netB`: the same man in a straw hat | walk |
| `shepherd` / `shepherd_rest` | 8 / 4 | Walks / leans on the crook | walk / 900 ms |
| `pigboy` / `pigboy_rest` | 8 / 4 | Walks / taps with a stick | walk / 400 ms |
| `sheep` `shorn` `pig` `goat` `dog` `hen` | 4 | At rest: eats, digs, sits, picks | 500 to 900 ms, each its own time |
| `boar` `deer` `stag` `hare` | 4 | At rest. `deer` and `stag`: 0 and 1 graze, 2 and 3 look up | 700 ms |
| the ten above + `_walk` | 4 | Walks. `hare_walk` runs | 2 walks in one tile, hare 1.5 |
| `hare_turn` `deer_turn` `stag_turn` `goat_turn` `dog_turn` | 2 | At rest, but the head already looks aside: 0 to its right, 1 to its left. For the last moment before it goes there | 160 ms |
| `swallow` `gull` `dove_fly` `heron_fly` | 4 | Flies. Frame 1 is a glide | 90, 160, 80, 180 ms |
| `dove` `heron` | 4 | On the ground. `heron`: 2 strikes, so show it seldom | 600 ms |
| `duck` | 4 | Swims, with a wake | 350 ms |
| `barge` `barge_full` | 4 | Flat river barge, 2 tiles long, two men | 300 ms |
| `barge_low` `barge_low_full` | 4 | The same with bent men, at most 24 px high, to pass below a bridge | 300 ms |
| `raft` | 4 | The raft of a ferry, 2 tiles long. Frame 0 also when it waits | 320 ms |
| `ferryman` | 6 | Pulls the rope at his side | 160 ms |
| `boat_row` | 4 | Fishing boat, one man rows | 260 ms |
| `boat_net` | 4 | The same, one man has the net | 300 ms |
| `ship` | 4 | Sea ship with its sail, 2.5 tiles long | 350 ms |
| `ship_moored` | 2 | The same at the quay, sail bound | 900 ms |

Sheep and pigs are single animals: put down as many as the herd counts.

### A load changes hands

At the door of a shop or a store, and at a workshop that sends goods out. `src/view` puts four things together, each with its own place and its own side: the cart without its driver, the man who gives, the one who takes, and the piece between them. All pictures exist for the directions 0 to 3, and the anchor of a person is the point between his feet.

| Name | Pictures | What |
|---|---|---|
| `giveA` `giveB` `giveC` `giveD` | 3 | The driver of the same letter. 0 bends to the bed of the cart with both hands on the piece, 1 holds it out before him, 2 stands with empty hands |
| `takeA` `takeB` `takeC` | 3 | Who comes to the door: A a woman of the shop, B a man of the shop, C a man of a store or a workshop. 0 waits with open hands, 1 has both hands on the piece that is held out to him, 2 holds it before his chest |
| `piece_GOOD` | 3 | One jar, sack, basket, ham, roll or log. 0 as `give` 0 holds it, 1 as `give` 1 holds it, 2 as `take` 2 holds it. It is cut out by the arms and the body of who holds it, so draw it **after** him, at the same place and in the same direction. It has no shade of its own |
| `cartless_GOOD` | 8 | The cart with half of its load, and its wheels turn: it also drives home with what did not fit. Same anchor as `cart_GOOD`. The full one and `cart_empty` exist already |

GOOD is `grain bread beans pork fish clay wood pottery wool cloth`.

**Where they stand**, in tiles. The cart looks along its way, and its bed lies from 0.1 to 0.8 behind its anchor. The man who gives stands 0.62 behind the anchor and 0.48 aside, on the side of the door. In picture 0 he looks to the cart, in 1 and 2 to the door. Who takes stands 0.5 further to the door and looks to the cart: then his hands and the piece meet.

**The calm order**, 240 ms each. Goods come: `cart_GOOD`, `give` 0 with `piece` 0, `take` 0 → `cartless_GOOD`, `give` 1 with `piece` 1, `take` 1 → `cart_empty`, `give` 2, `take` 2 with `piece` 2. Then he goes in and the cart leaves. Goods go out: the same from the end to the beginning.

### A small load goes with a man

Half a load or less needs no cart. The man is the driver of the same letter, so at the door `give` and `take` show him too, with `piece_GOOD`. Each good has its own man, and he walks home with empty hands.

| Name | Pictures | What |
|---|---|---|
| `carrierA` `carrierB` `carrierC` | 8 | Drivers A, B and C on foot, with empty hands. The anchor is the point between the feet |
| `carrier_grain` | 8 | B, a sack on his back |
| `carrier_bread` | 8 | B, a flat basket on his shoulder |
| `carrier_wood` | 8 | B, three thin logs on his shoulder |
| `carrier_pork` | 8 | B, a yoke with hams |
| `carrier_fish` `carrier_clay` | 8 | A, a yoke with two baskets |
| `carrier_pottery` | 8 | A, a yoke with two jars |
| `carrier_beans` | 8 | C, a flat basket on his shoulder |
| `carrier_wool` | 8 | C, a bale on his back |
| `carrier_cloth` | 8 | C, three rolls on his shoulder |

The table is `CARRIES` in `people.py`. A has a wide hat, so nothing lies on his shoulder. Each is one whole picture with its shade: nothing to lay over it.

## Buildings

| Name | Size | Stages (variant 0 unless said) |
|---|---|---|
| `store_1` | 3 | An empty open store: three bays under the roof, three places in the yard |
| `store_GOOD_1..3_PLACE` | 3 | On the store. GOOD: `pottery wood clay wool cloth`. Stage = a third, two thirds, full. PLACE (the variant): 0, 1, 2 in the hall, 3, 4, 5 in the yard. With 24 loads a place holds 4 |
| `granary_1` | 3 | An empty open granary |
| `granary_GOOD_1..3_BAY` | 3 | On the granary. GOOD: `grain bread beans pork fish`. BAY 0, 1, 2. With 30 loads a bay holds 10 |
| `food_1..2` `goods_1..2` | 1 | Shops: open, and shut with boards |
| `kiln_1` `kiln_2` | 2 | Open potter's yard, always cold: in order, and with bare racks |
| `kiln_fire_1` `kiln_cover_1` | 2 | On the kiln: the fire, and a cloth tied over the wheel when the player stopped it |
| `kiln_work_1..6` | 2 | On the kiln: the potter turns a pot (160 ms) |
| `bakery_1` `bakery_2` `bakery_fire_1` | 2 | Open bakery in order and with bare shelves. On it: the fire |
| `bakery_work_1..6` | 2 | On the bakery: the baker kneads (180 ms) |
| `bakery_sign_1..2` | 2 | On the bakery, at its back, while the baker works: loaves on a board and a cat (3400 ms) |
| `weaver_1` `weaver_2` | 2 | Open front with an upright loom, dyed wool outside. 2 = bare shelves |
| `weaver_work_1..6` | 2 | On the weaver: a woman at the loom (220 ms) |
| `weaver_sign_1..3` | 2 | On the weaver, at its back, while the loom works: a cloth in a light wind (1300 ms) |
| `pighut_1` | 2 | Hut, yard with mud, trough. No pigs in the picture |
| `home2_cloth` `home2s_cloth` `home3_cloth` | 2 | On the home, same stage and variant: the stripes of its awnings in pale cloth. The game gives them a colour (`HOME_CLOTHS`) |
| `home1_roof` `home2_roof` `home3_roof` | 2 | On the home: what makes its roof differ. Variant = 3 x outline + 0 patch of new tiles, 1 skylight, 2 chimney and pale ridge. Drawn on two floors, and the game lifts it to the others (`roofMark` in `src/view/stack.ts`) |
| `home4_1` | 2 | The Handsome house with one floor. Variants, here and below: 0 corner shop with a loggia, 1 court with a gallery, 2 gable with a painted frieze |
| `home4_1..4_s` | 2 | Its shade for each height. The whole house of 2 to 4 floors is drawn only for this, and `pack.py` leaves it out |
| `home4foot` `home4mid` `home4top` | 2 | The same house as a stack: ground floor, a floor between, highest floor with roof. `mid` and `top` are drawn as second floor, and each floor more lifts them by 20 px: `src/view/stack.ts` |
| `home4_cloth_1..2` | 2 | Its awning: 1 with one floor, 2 on `home4foot` |
| `home4_burns_1..2` | 2 | Its flames, as those of the other homes: 1 with one floor, 2 on `home4top`, lifted with it |
| `home4_vine_1..3` | 2 | On `home4top`: vine or flower boxes. 1 winter, 2 green, 3 autumn |
| `fold_1` | 2 | Sheepfold without sheep |
| `fold_sheep_1..2_PLACE` `pighut_pig_1..2_PLACE` | 2 | On the pen: one animal at rest, in two pictures. PLACE (the variant) is one of 12 or 8 in `pens.json`, which the game reads too. Draw the nearest one last |
| `trestle` `tools` | 1 | Before a workplace: stopped by the player (3 cloths), nobody works here |
| `door_1` | 1 | At the door of a home: 0 wreath, 1 garlands, 2 cypress. The middle is the threshold |
| `beside_1` | 1 | Beside a door: pots, water jars, sheaves, market basket, firewood, flowers |
| `washing_1` | 1 | A line on two poles, 3 kinds |
| `beans_1..4` | 3 | 1 winter: soil and some poles. 2 spring and high summer: green. 3 ripe, for May and October. 4 picked |
| `watch` `watchfine` + `_top` | 2 | The post of the watch, and its look-out as a picture of its own that lies on it. The shade of both belongs to the first |
| `templebay_1..5` | 4 | On `temple` for 450 ms when that stage is ready: the last bays of its scaffold, or the cord, or the crane |
| `wheat_1..3` | 3 | The steps between those of `farm`: 1 sprouts (after `farm_1`), 2 knee-high (before `farm_2`), 3 half cut (between `farm_3` and `farm_4`) |
| `farm_dry_1` | 3 | On `farm_4` in August and September: pale dust in the furrows and long cracks |
| `quay_1..4` | 2 | Quay with a crane: empty, then a little, half and full of goods. **Side 0 looks to the water**: its planks go out almost a tile before the plot |
| `landing_1..3` | 2 | Fishing place: both boats out, one in, both in (winter). The front looks to the water. The variant says where the baskets stand |
| `pile_beans` `pile_pork` `pile_fish` `pile_wool` `pile_cloth` `_1..3` | 1 | Heaps beside a building, as the old ones: name and size only |

## The market hall and the large baths

`halls.py` draws them, `src/view/halls.ts` puts them together. Both stand on 5 x 5 tiles. The ring of the market hall has four wings, and each is the picture of the wing at the front from another side. So a wing at the left of the building is side 1 of the same picture.

| Name | Size | Stages | Variants |
|---|---|---|---|
| `hall_1..4_s` | 5 | The shade of the hall in each stage. The whole hall is drawn only for this, and `pack.py` leaves it out | |
| `hallsite_1..2_s` | 5 | The shade of a building site: footings, raw walls | |
| `hallcourt` | 5 | 1 the yard, 2 the court between the wings, 3 round the fish house, 4 the earth of a site. One side: the shade of the wings lies on it | |
| `hallyard` `hallwing` | 5 | 1 | 0 a side, 1 the front with the porch for people, 2 the back with the gate for carts |
| `hallraw` | 5 | 1 footings, 2 raw walls with the wood of the roof. For the hall and for each site of 5 x 5 | |
| `hallround` | 5 | The fish house: 1 ready, 2 while it is built. One side | |
| `hallupper` | 5 | On the wing with the gate for carts: 1 ready, 2 while it is built | |
| `hallsign` | 5 | On `hallupper`: 1 beds for merchants, 2 honest weights | |
| `hallcentre` | 5 | The wooden form of a vault on a site | |
| `hallstall` | 1 | A table: 1 grain, 2 bread, 3 beans, 4 pork, 5 fish on leaves, 6 pottery, 7 cloth, 8 empty. The seller stands behind it | |
| `hallcloth` | 1 | A roof of pale cloth. The game gives it a colour | |
| `largeBaths` | 5 | The baths, with water and without people | |
| `bathdry` `bathfire` `bathers_1..2` | 5 | On the baths: the empty pool, the fire of the furnace, few and many people | `bathers`: two pictures, 2600 ms |
| `largeBaths_burns` | 5 | Its flames | the loop of three |
| `ruin5` `ruin5_weeds` `ash5` | 5 | What a fire leaves of the baths, as the other ruins of `fire.py` | |

People: `weigher` with a balance, `seller`, `sellerB`, `fishwife`, `bather_stand` (4 pictures, 900 ms), `stoker` (6, 260 ms), `bather` (walk, 8).

## Bridges and ferries

`bridges.py` draws parts of one tile, `src/view/crossings.ts` puts them together. The way goes along the front: **the front looks to the pier where the bay begins**. A bay of 1 tile is part 1. A bay of 2 is part 2 and part 2 turned round. A bay of 3 is 3, 4, and 3 turned round. So each length has its own look. A new kind of bridge needs the same parts with another name.

The anchor of all that hangs from the deck is the top of the deck in the middle of the tile. A pier has its anchor at the water, between two tiles, and is one level (36 px) high. These parts have no `_s`: the game draws the shade on the water, because it depends on the height.

| Name | Stages | Variants |
|---|---|---|
| `decklow` `deckhigh` | 1 to 4, the parts above | 0 ready, 1 beams without boards, 2 broken with one board for people |
| `raillow` `railhigh` | 1 to 4 | 0 at the right as you look from the front, 1 at the left. Seen from sides 0 and 1 variant 0 is the near one |
| `pierlow` `pierhigh` | 1 in the water, 2 each level above it | 0 ready, 1 raw piles |
| `pierhead` / `pierfoam` | 1 / four pictures of the water, 420 ms | 0 |
| `plank` `plankrail` | 1 a way of one tile, 2 half a way of two | as deck and rail |
| `ramp` | 1 the ramp of a bridge for carts: boards along the way and thin slats across, one level on one tile | 0. The front looks to the water |
| `bank` | 1 level end, 2 steps of one level for planks, where only people go, 3 fill of one level below a ramp, 4 building site | 0. The front looks to the water |
| `bankrail` | 1 level, 2 ramp | as rail |
| `bar` | 1, closed: a beam across the way | 0 |
| `ferrystage` | 1 low bank, 2 high bank, 3 a slope of one level before it, .85 tile long | The post with the rope at the right (0) or at the left (1) as you look from the front, which looks to the water |

From back to front on each tile: piers, deck, far rail, **who walks there**, near rail. Somebody on a deck is cut into columns of 40 px (`onDeck.ts`), because a cart is longer than a tile.

## Stone

`stone.py` draws the quarry, the stone bridge and all that is made of blocks. `src/view/quarry.ts` puts the quarry together: the yard, the cut floor, the rock that stands, the grass on it, and between them the crane and the men. Four rocks have one shape: 0 tufa, 1 sandstone, 2 limestone, 3 marble. A map loads only its own (`stone0` to `stone3` in `THEMES`), and `stone` holds what all share. Below, K is the number of the rock.

| Name | Size | Stages |
|---|---|---|
| `quarryyard_1` | 3 | The ground of the yard with the roof of the smith. Always first |
| `quarryfloorK_1..4` `quarryrockK_1..4` | 3 | How deep they have cut. The floor goes below the ground at 3 and 4. The shade of `quarryrock0` is that of all four |
| `quarrysod_1..4` `banksod_1..3` | 3, 1 | The grass on top, in grey. The game gives it the colour of the ground in this season (`grassTint`). One layer fits all rocks, because `rim()` is the same for all |
| `quarrycrane_1..8` | 3 | From over the pit to over the rollers, with empty ropes. The numbers of its way stand also in `quarry.ts` |
| `quarryloadK` `quarryblocksK_1..2` | 1, 3 | The block in the ropes. Blocks that wait on the rollers |
| `quarryturf_1..2` | 3 | On the yard and the steps of an empty quarry, in grey: thin grass, then almost everywhere. The game gives it the colour of the ground, and lets it grow in three years |
| `quarrygreen_1..2` | 3 | On depth 4 when it is empty: grass, which comes in over three years, and after six years bushes, a young fig and rain water |
| `stonebankK_1..3` | 1 | A face of rock without a quarry: whole, cut, bare. Two variants |
| `store_stoneK_1..3` | 3 | On the store, only in its yard: variants 0 to 2 are its places 3 to 5. From sides 0 and 3 only the middle one is packed, and the game moves it |
| `pile_stoneK_1..3` | 1 | Blocks beside a building and in a ruin |
| `stonehigh_1..4` `stonelow_1..2` | 5 | An arch, in the parts of `decklow`. Variant 0 is the half at -x, 1 the half at +x: boats pass between them. The anchor is the top of the way |
| `stonepier_1..4` `stonepierlow_1..2` `centrehigh_1..4` | 5 | While it is built: only the pier, and the wooden form |
| `stonedeck_1` `stonewall_1` | 3 | The way, which lies over boats, and the walls beside it |
| `stoneramp_1..2` `stonerampwall_1` | 3 | The slope of one level, and a level of wall below it |
| `saqtop` `saqlow` `saqpier` `saqfoot` `saqbend` | 1 | The parts `aq...` in dressed stone. The channel on top is the same |
| `deckworn_1..2` | 3 | On the deck of a timber bridge in its last year |

Figures: `sledge` drives wedges (6 pictures, 170 ms). `oxcart` is empty now, and its load is a picture of its own: `oxload_grain`, `oxload_stoneK`.

## Farms

`fields.py` draws the farmhouse, its crops and the wheel, on the sheet `fields`. The soil has no picture: the ground program draws it, with its uneven rim and darker where it is wet (surface `field` in `src/view/land.ts`, one mesh for all fields in `src/view/fieldPlants.ts`). `field_show.py` made the first scenes for the owner; its soil and rim (`plotCROP_1`, `fieldedge`) and its barley are not packed.

| Name | Size | Stages |
|---|---|---|
| `plotCROP_2..8` | 1 | Wheat, millet, beans, vegetables: sown to ripe (2 to 6), stubble (7), winter (8). Two variants, one side: the rows keep their direction when the map turns |
| `shocks_1` | 1 | Sheaves on cut grain in the harvest |
| `farmhouse_1..3` | 3 | At work, empty, winter |
| `yard_feed` `yard_hone` `yard_rest` `yard_smoke` + `_work_1..4` | 3 | Small scenes in the yard, one at a time, see `farmyard.ts` |
| `treadpump_1..9` | 2 | Still, and eight pictures of the turning wheel. Its front half stands in the river, so the game puts it one tile before its own ground |

Figures: `fieldhoe` (6 pictures) and `armful` (8, a walk). The oxen of October are `plough`.

## Water in the fields

A ditch has no picture. The program of the ground draws it (`ditch()` in `src/view/land.ts`), and `cutThrough()` in `src/view/ditchLook.ts` draws the same one on a slope. So a bend, a fork, an end and a turn of the map cost nothing. The green land beside it and the marsh that dries are the moods of the ground (`moods.ts`). `garden.py` draws the rest, on the sheet `water`.

| Name | Size | Stages |
|---|---|---|
| `fieldtrough_1..2` | 1 | Empty, with water. Sides 0 and 1 |
| `fieldplanks_1..3` | 1 | Where a street crosses a ditch: boards for earth, and for gravel and stone only the beams or stones at both sides, because the street itself goes on. Sides 0 and 1 |
| `pile_vegetables_1..3` | 1 | Baskets beside a building |

## Fire and ruins

`fire.py` holds all of it, `src/view/fire.ts` and `src/view/ruins.ts` put it together. It stays low and slow: no high flames.

| Name | Size | What |
|---|---|---|
| `home0..3_burns` | 2 | On the home, same stage. Variant = 3 x the shape of the home + one of 3 pictures of the flames. The game lets each go over into the next (1100 ms). `burns()` finds the windows and the edges of the roof by itself, so a new building needs one row |
| `food_burns` `store_burns` ... | as the building | The same for workplaces, stage 1. Variant = the picture |
| `ruinhome` `ruin1` `ruin2` `ruin3` | 2, 1, 2, 3 | What is left of any home, and of a workplace of that size |
| `ruin4` | 4 | The ship shed, see [warboats.py](warboats.py). No other building of that size can burn |
| `ruin..._weeds` | as the ruin | On the ruin: grass and poppies after a year |
| `ash1..4` | 1 to 4 | Flat, under the ruin, one side. The game lets it fade |
| `tent` | 1 | Two families: a chest with the small god of the house, or a stool and a mat |
| `smoke_0..4` `haze_0..2` | | From `ground.py`: one puff of a roof that burns, and thin smoke over roofs |

| Figure | Frames | What | Speed |
|---|---|---|---|
| `bucket` `bucketB` | 8 | A neighbour with a pail of water | walk |
| `splash` `splashB` | 6 | Throws the water up | 240 ms |
| `hook` | 6 | The watchman pulls down what still glows | 420 ms |
| `lookup` `lookupB` `lookupC` | 6 | Looks up at a roof, now and then with a hand over the eyes | 950 to 1150 ms |
| `sits` `sitsB` | 6 | Sits on a bundle beside the tent | 1500, 1700 ms |

## The aqueduct

`aqueduct.py` draws parts of one tile, `src/view/aqueducts.ts` puts them together. The line goes along x and the water to +x. **Each tile brings half a pier at both ends**, so a tile never asks for its neighbour, and whoever goes below walks through the middle. A part with an opening is cut along the line: variant 0 is the half at -y, variant 1 the half at +y. In the game people come between the two (`underLine.ts`).

The anchor is the middle of the tile at the lower edge of a level of 36 px, so parts stack. The channel lies on top of the highest level. A straight part has two sides: side 2 is side 0 with the halves changed. No part has `_s`: the game works out the shade of the whole line (`aqueductShade.ts`).

| Name | Stages |
|---|---|
| `aqtop` | The arch with the channel: 1 ready, 2 with moss, 3 on its timber form, 4 broken |
| `aqpier` | A level of a pier below it: 1 upper row, 2 lower row |
| `aqlow` | The arch of the lower row, from three levels on |
| `aqfoot` | 1 timber on the ground, 2 piles in water |
| `aqbend` | A corner, solid: 1 with the channel, 2 a level below it, 3 with a ledge |
| `aqground` `aqgroundbend` | The channel in the grass: 1 ready, 2 below a street, 3 trench |
| `aqtwin` `aqtwinbend` | The second channel. Its anchor is that of the first |
| `aqwater` `aqwaterbend` | Four pictures of the water, 320 ms. For the other way they run back |
| `aqlink` | From the last tile to the tower: 1 one channel, 2 two |
| `aqtower` | 1 the tank with the roof, 2 a level below it, 3 poles round a level, 4 the plot. One side: its walls are alike |
| `aqbasin` | At the foot of the tower: 1 dry, 2 wet |
| `aqspring` | 1 a free spring, 2 at work, 3 its house |
| `aqpeg` `aqscaf` `aqcrane` `aqyard` `aqleak` `aqrubble` | Cord, poles, crane, stones with a cart, a leak (3 pictures of the drops), what fell down |

`m.unseen()` in `kit.py` makes the parts so far throw their shade without a picture: the neighbours in a row.

## Ground and plants

The ground has no sprites. The page draws all its patterns when it opens. The numbers from 0 to 15 come from seeds. `src/view/groundPatches.ts` draws grass, streets, bare ground and mud. `src/view/groundNoise.ts` draws ripples, waves, clouds and grains. `src/view/land.ts` mixes the patterns. `GROUND_COLOURS` in `src/data/look.ts` gives each one its seasonal colours. `src/view/moods.ts` says which grass grows where.

Add a new pattern in `groundPatches.ts`. Give it a colour row in `GROUND_COLOURS`, a place in `MOODS` or `SURFACE`, and a mapping in `numberIn` in `land.ts`. Layers 15 to 18 read noise. Layer 19 reads the last patch, dressed paving. `bun tools/patch.ts NUMBER` writes the unpacked values for a patch from `PATCH_NAMES`.

One level is 36 pixels high (`LEVEL` in `src/view/camera.ts`). `height.ts` gives the shape of the land from the levels, streets and buildings, `rocks.ts` the patterns of rock and walls as numbers, `relief.ts` draws them once for each block, with colours from the last rows of `GROUND_COLOURS`. `mountains.ts` builds each mountain from peaks and ridges, `banks.ts` tells where water ends, and `bands.ts` says what lies in front of what: use it for bridges too.

Plants look the same from all sides, so only side 0 exists (not for `bench`).

| Name | Size | Stage | Variants |
|---|---|---|---|
| `oak` `youngoak` `grove` | 1, 1, 2 | 1 green, 2 autumn, 3 bare | 2, 1, 2 |
| `pine` `cypress` `olive` `youngpine` | 1 | 1 | 2, 2, 2, 1 |
| `pinegrove` `macchia` | 2 | 1 | 2 |
| `fruit` | 1 | 1 flowers, 2 leaves, 3 fruit, 4 bare | almond, apple |
| `stump` | 1 | 1 stump, 2 just felled | oak, pine |
| `shoot` | 1 | 1 green, 2 bare | oak, pine |
| `rock` | 1 | 1 | 3 |
| `reeds` | 1 | two frames of wind | high reeds, bulrushes, rushes with lilies |
| `deco` `plant` | 1 | 1 | small plants, see the comments in `plants.py` and the table in `src/data/plants.ts` |
| `garden` | 1 | 1 | herbs, roses, box hedge, pool, urns |
| `bench` | 1 | 1 | a bench under a vine, with four sides |
| `shoal_0..3` | 1 | four frames of fish under water; flat, no side | |
| `fordbank_0..3` | | 120 x 60: two wide stones over the edge between a ford and a street, side k. Both tiles put them there |
| `threshold_0..3` | | The same size: one stone where a path of one tile ends at a square or a street |

## Beautiful things

The 24 pieces of `src/data/beauty.ts`. `beauty.py` holds what stands up, `squares.py` what lies flat. A piece is made of parts, and `src/view/pieces.ts` and `floors.ts` put them together, because each part has its own depth: people walk below a pergola and through a gate. So a joining piece needs few pictures.

| Name | Size | Stage | Variants |
|---|---|---|---|
| `herbs` `roses` | 1 | 1 winter, 2 green, 3 flowers, 4 untended | 3 kinds, 2 colours |
| `bededge` `bedcorner` | 1 | 1 | low box along the front of a bed, and in an inside corner. Four sides |
| `bedcone` | 1 | 1 clipped, 2 untended | a clipped cone in the middle of a bed of two by two |
| `hedge_1..16` | 1 | 1 + the shape of `joinShape`: north 1, east 2, south 4, west 8, turned with the map. Side 0 only | clipped, untended |
| `hedgepier` `hedgearch` | 1 | 1 | the gate over a street. The arch has two sides |
| `clippedbird` `topiary` | 1 | 1 clipped, 2 untended | 1, 2 |
| `fruitpot` | 1 | 1 covered with straw, 2 leaves, 3 flowers, 4 fruit, 5 untended | 1 |
| `flowerring` `arbour` | 2 | 1 winter, 2 green, 3 flowers or grapes, 4 untended | 2, 1 |
| `orchard` | 3 | 1 kept, 2 untended | the yard; the game sets four `fruit` trees in it |
| `trough` | 1 | 1 full, 2 dry | on it `troughwater_1..4`, 230 ms |
| `poolrim` `poolcorner` `lilies` | 1 | 1 (lilies: 2 with flowers) | rim: near side, far side |
| `urn` | 1 | 1 winter, 2 flowers | 3 shapes |
| `gwall` `pwall` | half a tile along x, two sides | 1 | plain, ivy, worn; tree, birds, garland, calm field |
| `wallpost` | 1 | 1 turns or meets, 2 ends | garden wall, painted wall |
| `gatepier` `gatearch` | 1 | 1 | the gate in a wall, for a street |
| `gbench`, on it `benchsit` | 1 | 1 | without and with a back; old man, woman, two |
| `planetree` `kerbtree` | 1 | 1 young leaves, 2 summer, 3 gold, 4 bare | 1, 2 |
| `treebase` | 1 | 1, 2 with flowers | round seat, square of stones, small bed |
| `pergolapost` `pergola` `pergolacross` | 1 | roof: 1 bare, 2 young, 3 full, 4 grapes | 1, 2, 1 |
| `crossroads` `offering` `godfigure` | 1 | 1 with its keeper, 2 cold | figure: Minerva, Ceres, Apollo, Hercules |
| `trophy` | 1 | 1 | harvest, voyage, great work |
| `wellfine` `fountainfine_1..4` `shrinefine` `watchfine` | 1, 1, 1, 2 | the public building in a Fine place | 1 |

Flat, 80 x 40, from `squares.py`: `square_PATTERN_WORN` (0 bricks, 1 crushed brick with lime, 2 slabs, 3 the pale middle of a large square), `band_mask` and `bandcorner_k` (the red border inside its edge), `innerband_mask` and `innerbandcorner_k` (the same round its middle), `ring_PATTERN` (round a middle piece), `gravelfloor_n`, `pool_FRAME_a_b` (700 ms), `pooldry_n`. The edge of a square is the kerb of a paved street.

Gardeners: `prune` (260 ms), `pour` (300 ms), `weed` (280 ms), six pictures each.

**The potter and the baker for a window**: `turnpot` (he turns a pot at the wheel, 6 pictures, 160 ms) and `knead` (he works dough on a table, 6 pictures, 180 ms) are in `work.py`. Today `town.py` sets them only in the open kiln and bakery. They had figures of their own until the end of 2026, which no code showed. To see them in a window, set them behind a wall with an opening and draw them as `kiln_work` does it, with `inside()`. To have a free figure again, give the name back to `ON_THE_SPOT` in `work.py` and draw it with `art/make.sh NAME`.

## The clearing and the stone yard

For towns that cut their rock from the land. `pit.py` holds the forms, and `hewing.py` cuts them into parts, so that people can come, work and go. `src/view/timber.ts`, `landThings.ts` and `yard.ts` put them together.

| Name | Size | Stage | What |
|---|---|---|---|
| `falling_2..8` | 4 | 2 to 5 it goes over, 6 lies, 7 most boughs are off, 8 ready for the ox | A pine. It falls along +x, so its side says where it falls. The standing tree is that of the wood |
| `fallingoak_2..8` | 4 | the same, without 5 | An oak. Variant 0 green, 1 bare, 2 brown |
| `woodcut_1` | 2 | 1 | Light ground, a fresh stump and chips |
| `oldcut_1..3` | 1 | 1 grey stump, 2 with shoots, 3 shoots without leaves | Variant 0 oak, 1 pine. A young tree beside it is a picture of its own |
| `hewyard` | 3 | 1 | The yard with its rollers, without the block |
| `hewblock_1..8` | 3 | the first to the eighth cut | Variant 0 to 3 is its rock |
| `hewstage` | 3 | 1 | The staging and the roof once more. From sides 1 and 2 they stand before the men |
| `hewlift_1..5` | 3 | more and more rope | The whole block on the hook of the crane, see `src/view/lift.ts`. Variant 0 to 3 is its rock |
| `loose` | 1 | 1 | A great block beside the pit, two sides. Variant 0 to 3 is its rock |
| `pitladder` | 1 | 1 | It leans on the wall at the back of its tile. As high as `FLOOR_DEEP` in `src/view/pitShape.ts` |
| `pitwedges` | 1 | 1 | A row of wedges where a block comes loose, two sides |

The great block has one size in all pictures: `LONG`, `WIDE` and `HIGH` in `hewing.py`. Blender draws it once, in pale stone. After `reduce.py`, `python3 art/rocks.py SPRITES OUT` paints it for each of the four rocks, with the colours, the layers and the holes of the walls in `src/view/pitRock.ts`. Pack only those. The shared table keeps the four extra rock colours at their original indices. The ground, the floors and the walls of the pit are no pictures: `src/view/pitShape.ts` draws them. `src/view/pitThings.ts` puts the men, the wedges and the ladders there.

Figures: `hewerA` and `hewerB` cut the block (6, 170 ms). `oxled` leads the ox out, `oxcart_drag` brings the trunk, `oxrest` waits and steps aside (4 pictures of a walk each). `oxload_great0` to `oxload_great3` lie on the ox cart, one for each rock. `pitpick` and `pry` work at the rock (4), and `sledge` drives the wedges.

**Gold sand**, see `gold.py`: `goldyard` is the hut with its trough, front to the water. `goldfire_1` to `_4` is the fire on its stones, and the rest cuts. Figures with 6 pictures each: `goldscrape` draws sand out of the water (330 ms), `goldpour` washes it over heather (360), `goldstoke` burns the heather (420), `goldpan` washes the ash (340). The brown water is no picture: `src/view/brownWater.ts`.

## The theatre

`theatre.py` draws it, `src/view/theatre.ts` puts it together, and `src/view/theatreGround.ts` shapes the land below it. It stands on 5 x 5 tiles. Side 0 has the stage at the front and the seats at the back. The seats lie on the high side of the land, so four sides of one picture serve all slopes and all turns of the map.

Stage 1 is the land itself, a slope or a bank of earth, with the grass of the season. Only what stands on it has a picture. From stage 2 on the seats lie on the land or on arches.

| Name | Size | Stage | What |
|---|---|---|---|
| `thseats` | 5 | 1 wood, 2 stone | Six rows round the place of the players |
| `tharches` | 5 | 1 | The arches below the same seats, on level ground |
| `thmoss` | 5 | 1 on a hill, 2 on arches | On the outer wall after six shows |
| `thshade` | 5 | 1 on a hill, 2 on arches | Only its shade counts. `pack.py` leaves the picture out |
| `thstage` | 5 | 1 on trestles, 2 with a painted front | The boards |
| `thscreen` | 5 | 1 | The cloth of the players, as long as there is no wall |
| `thwall` | 5 | 1 plain, 2 with paint and garlands | The stage wall. From the front it stands before everybody, from the back behind them |
| `thsite` | 5 | 2, 3, 4 | What lies about while this stage is under way |
| `thstatue` | 1 | 1 | 0 a player with her mask, 1 the father of a family |
| `thplank` `thchair` | 1 | 1 | First seats, and the chairs of the front row. Variant 1 is turned by 45 degrees |
| `troupecart` `propdoor` | 1 | 1 | The cart of the players without its donkey, and their door |

Figures: `seated0_NAME` and `seated1_NAME` sit on a row (0 still, 1 laughs, 2 leans to a neighbour), `lawn0_NAME` and `lawn1_NAME` on the grass (0 still, 1 laughs). NAME is one of the people of the street, and 1 is turned by 45 degrees, so there are eight directions. `mime` (Lyde: no mask, bare feet), `tragic`, `comic`, `piper` and `reader` have six poses each, and no pose follows from the one before.

From `troupe.py`: `troupe` is the cart on the road, with its donkey and the one who leads it (8 pictures of a walk). `rowsweeper` (6, 210 ms), `warmcat` (3, 3100 ms) and the children `playchildA` and `playchildB` (6, 950 ms) are there on days without a show.

A mask needs hair, a warm face and red lips. A pale one with dark eyes looks like a skull.

## Vines, olive trees and their presses

`vines.py`, `olives.py` and `oil_mill.py` hold the forms, each as a whole scene. `groves.py` takes them apart for the game and adds what moves. `src/view/grovePlants.ts` puts the plants on the map, and `src/view/presses.ts` the people, lids and smoke on both houses.

`beer.py` holds the ripe barley, the brewer with his kettle, his house, his casks, the men at the tap and the mule. `src/view/brewer.ts` puts them in the town. They are the theme `beer`, which only Comum loads.

| Name | Size | Stage | What |
|---|---|---|---|
| `winerow` | 1 | 1 planted, 2 green, 3 the October of the harvest, 4 bare, 5 green with grapes, 6 gold and picked, 7 planted and bare | Two vines on one cane. The row goes on in the next tile, and runs from north to south on the map |
| `winehill` `oilsoil` | 1 | 1 | The earth below a vine and below a tree. No shade |
| `oiltree` | 1 | 1 sapling, 2 young, 3 full, 4 old, and 5 to 7 are 2 to 4 with olives | Each of its four sides may stand anywhere, so that a grove has eight forms |
| `oilpick_1..8` | 1 | 1 to 4 a full tree, 5 to 8 an old one | With its cloth, baskets, ladder and picker. Four pictures of one arm |
| `oilbench` | 1 | 1, 2 with olives | The oldest tree of a press, with a bench |
| `winepress` | 3 | 1 idle, 2 the vat is full, 3 shut for the winter | Without people. The jars are open |
| `winetread_1..8` | 3 | on stage 2 | Two people tread and hold their ropes (190 ms) |
| `winelids_1..4` | 3 | on stage 3 | So many jars are closed |
| `oilpress` | 3 | 1 idle, 2 the hearth burns | Stage 2 has no stone: that is in the sweep |
| `oilsweep_1..32` | 2 | on stage 2 | The ass, the beam and the stone, one round (220 ms) |
| `food_jars` | 1 | 1 | On an open food shop that has wine |
| `home4_lamp` | 2 | 1 | On a Handsome home that has oil. The variant is its shape |

Figures: `vintager` and `gleaner` pick grapes, `oilreach` picks olives beside a young tree (6 each). `grapebearer` and `olivebearer` walk home with a full basket (8). Wine and oil are goods like all others: `cart_`, `cartless_`, `carrier_`, `piece_`, `pile_` and `store_`.

The shared table keeps the three grape colours from `GRAPES` in `reduce.py` at their original indices.

## The mint

`coin.py` draws it, 3 x 3 tiles, for the one coin of a town. The faces of the coins are a study in the same file and go into the panels.

| Name | Size | Stage | What |
|---|---|---|---|
| `mint` | 3 | 1 at work, 2 cold | At work the furnace glows and the shutters are open. Cold it is shut, and a cat sits on the block. Most of its life it is cold |
| `mint_work_1..12` | 3 | on the mint at work | One holds the die, one strikes, one weighs and one carries the tray to the furnace and back (205 ms, without a rest) |

## The clerks and the silver

`clerks.py` draws the office with the tax books, the clerk in the street and silver.

| Name | Size | Stage | What |
|---|---|---|---|
| `clerks` | 2 | 1 | The office without people. Side 0 has the counter |
| `clerks_work_1..6` | 2 | on the office | The clerk writes, a woman pays, an old man falls asleep on the bench (420 ms) |
| `clerks_burns` | 2 | 1 | Its flames, the loop of three. Its ruin is `ruin2` |

Figures: `clerk` (walk, 8) with a boy who carries rolls, one picture, and `clerk_stand` (4, 900 ms), where he counts the tiles of a roof. Silver is a good like all others: `cart_`, `cartless_`, `carrier_`, `piece_`, `pile_` and `store_`. The man who carries it is C. The two signs `clerks` and `silver` are in `icons/more.py`.

## Iron, salt, sauce and shellfish

`wares.py` draws them, and `people.py` and `town.py` ask for them there. Each has `cart_`, `cartless_`, `carrier_`, `piece_` and `pile_`. Iron, salt and sauce have `store_`, and shellfish, which is food, has `granary_shellfish`. Who carries them on foot: A iron, sauce and shellfish, B salt. `ironbar`, `salt_basket` and `amphora_porter` are other men, for the yard and the pier. The signs of the four goods and of the buildings at the water are in `icons/more.py`.

## The town house and the covered walk

`domus.py`, theme `patron`. A family that pays for the town has a house on 4 x 4 tiles. What it gives is a covered walk before a fountain, a shrine or the small baths.

| Name | Size | Stages |
|---|---|---|
| `domus_1` | 4 | Closed: shutters and door are shut |
| `domus_open_1` | 4 | Lies on it when there is wine and oil in the house: open shutters and door, lamps, jars, flowers |
| `domussite_1..3` | 4 | Pegs, footings, walls with the first rafters. Only sides 0 and 1: opposite sides look alike |
| `walk_1..2` | 1 | One tile of the walk, 2 with the board of the family. Its middle lies on the front line of the building, so three in a row fit the baths. `src/view/coveredWalk.ts` puts them there and cuts them into strips, so that people can stand between the walk and the building |

## The water, the port and the gate inn

[water.py](water.py). Themes `port`, `shore` and `inn`.

**Under water.** The water lies at z = 0. `sea(m)` lays a sheet just below it that cuts out everything under water. So a man wades with his whole legs, and one hull serves the stocks and the sea: `deep` says how low it lies. `wader()` pulls up the skirt and gives the hands back in the outer model.

**Lines on the water.** Rings, a wake, a net, a fishing line and the ropes of a ship are one pixel wide. `reduce.py` gives each edge of a figure a dark contour and would draw them black. So they are painted in the five materials of [water_lines.py](water_lines.py): a signal colour in the raw picture, which only the camera sees. `sprite()` takes it out before the reduction, and the true colour comes back last, where nothing else is drawn. This happens inside `reduce.py`, so a warm cache cannot lay old lines on a new picture. Only the names in `water_lines.py` ask for it, and `water_check.py` compares that list with the models.

| Name | Size | Stages |
|---|---|---|
| `slip_1..2` | 4 | The yard at rest, the pitch oven burns |
| `slip_boat_1..4` | 4 | Lies on `slip`: keel, planks, pitch, launch |
| `slip_barge_1..5` | 4 | Lies on `slip`: floor, sides, ribs, pitch, launch |
| `slip_coaster_1..6` | 4 | Lies on `slip`: keel, planks low, planks high, ribs, pitch, launch. The mast comes on the water: `coaster_rig` |
| `port_1..5` | 4 | Works, pier shed, warehouse, foot of the crane, harbour office. The water lies at -y |
| `portcrane_1..9` | 4 | Lies on `port` from stage 4, **8 pixels higher**. 1 rest, 2 to 9 the wheel turns |
| `pier_1..2` | 3 | Two tiles wide, three long: piles, ready. Its middle lies 3.5 tiles before that of the port |
| `breakwater_1..2` | 2 | Forms, ready. Variant 0 a piece of the wall along y, 1 its head at -y. The open sea is at -x |
| `gateinn_1..4` | 4 | Works, inn, stable, weigh house. The gate looks to the street |
| `pans_1..5` | 3 | Flooded, drying, white, heaps, winter. Only sides 0 and 1 |
| `oysterbed_1..4` | 2 | Stakes, twigs, full, low water. All in the water |
| `weir_1..2` | 2 | Trap in the water, trap full. The river runs along y |
| `shorehut_1..3` | 2 | No, some, many baskets |
| `sauceyard_1..3` | 2 | Lids on, open, full |

| Figure | Frames | What | Speed |
|---|---|---|---|
| `wade` | 8 | Gathers mussels, basket on the hip | half a walk |
| `rake_wade` `feel_wade` `oyster_wade` | 6, 4, 4 | Rakes the bed, feels with the hands, ties twigs to a stake | 330, 600, 420 ms |
| `castnet` | 6 | Gathers, turns away, swings, lets go, falls, waits. 3 is the net in the air | 900, 600, 200, 300, 700, 1300 ms |
| `angler` | 4 | Sits. The float lies .8 tile before him | 700 ms |
| `haulnet` | 6 | Two on one rope. Its end lies 1.3 tiles before them | 300 ms |
| `panrake` `saucestir` | 6, 4 | Rakes salt, stirs a vat | 280, 420 ms |
| `adze` `pegs` `tarbrush` `sawpair` | 6, 6, 4, 6 | Shipwrights. `pegs` and `tarbrush` work on a hull .35 tile before them. `sawpair` brings its own pit and lies exactly on that of `slip` | 150, 130, 260, 160 ms |
| `launchpull` `launchpullB` `launchpullC` | 6 | Pull at the launch: mix all three | 220 ms |
| `coaster` `coaster_full` | 4 | Under sail, 2.5 tiles long. Full is the same ship, lower in the water | 220 ms |
| `coaster_pier` `coaster_rig` | 2, 1 | Unloads at the pier, gets its mast and sail | 900 ms |
| `grainship` `grainship_anchor` | 4, 2 | The grain ship of Africa, 3.6 tiles long | 260, 900 ms |
| `pedlar` `salt_basket` `amphora_porter` `mulepack` `muleled` | 8 | Walk. `muleled` has its driver | walk |
| `portclerk` | 2 | Writes | 900 ms |

`ground.py` draws `shoalthin_0..3`, the last fish of a ground that is half empty, and `stir_0..3`, mud that a rake lifts: once through, 250 ms each.

### The foot in the water

[coast.py](coast.py). `port_1..5` is dry stone on all sides, so it may stand on sand too. All that is wet is a layer, and the game lays it only along tiles of the wall that have water before them. A piece of wall has its anchor in the middle of its tile on the edge of the plot, and its water at -y.

| Name | Size | What |
|---|---|---|
| `portwet_1_0..3` | 1 | One tile of wall in the water: 0 arches, 1 a ladder, 2 a mooring stone, 3 stairs. Only sides 0 and 3, because a wall that looks away hides its own foot |
| `portcorner_1` | 1 | Where two wet walls meet. Its anchor is the corner, its water at -y and at +x |
| `portfoam_1..4_0..1` | 1 | 420 ms. 0 on `portwet`, 1 against the boards of stage 1. Only sides 0 and 3 |
| `slipfoot_1`, `slipfoam_1..4` | 3 | The end of the slipway, on the water before it: `foot` in `waterPoints.json` |
| `wharf_1..3` | 4 | The port of a river town: works, shed, store. On the ground, without a floor |
| `wharfstage_1..2` | 3 | Its stage: piles, ready. On the water at `stage` in `waterPoints.json` |
| `wharflow_1..2`, `wharfsteps_1` | 3 | The same stage below a bank one level high, and the stairs that lie on it. The bank hides what one cannot see. Both take the shade of `wharfstage` |
| `wharfcrane_1` | 4 | The crane that a river town makes itself: a pole in the fork of a trunk, stones in a net, and a sack over the barge. A layer of `wharf_3` with the same anchor, on the height of the bank. Its shade is in the picture, and only on the bank |

The foot of a wall and of the pier goes down to `LOW`, ten pixels below the water of the map. A quay of eight pixels would float on the sea like a tray.

A hull and the crane are layers. `behind_hull()`, `behind_crane()` and `behind_swing()` say what stands before them and cuts them, without the ground, so that their shade falls on it. `public_check.py` compares both.

[water_points.py](water_points.py) writes `src/view/waterPoints.json`: smoke, lamps, where people stand, where ships lie, the hook of the crane, and `floor`, the height of the quay and of the breakwater. The lamps in the pictures are not lit. Run it after a change of one of these buildings.

## A new model or figure

Add a function and a row in `MODELS` or `FIGURES`. `people.put(m, figure, x, y, z, turn, p=...)` sets a person in a building. For a picture on a building: draw the building, call `m.cover()`, then draw what must show.

### People and four-legged animals

- In `people.py`, give the actor a `Build` in `CAST`. Pass `walk(p)` or a seated or working pose to `body()`.
  The hips, feet and hands guide the joints. Attach loads to the hands that `body()` returns. Keep planted feet on the ground.
- In `animals.py`, set the species proportions in `Stock` as fractions of shoulder height. Scale `quadruped()` by `stock.height`.
  The spine joins shoulder and hip. `joints()` bends each leg towards the foot that `step()` places. Oxen walk in four beats.
- `render.py` records visible cheeks in the PNG. `reduce.py` keeps at least 60% of each face in its own light skin tone.
  Let the hair edge form the brow. Allow one eye pixel between lit pixels and one lit nose pixel on the outline.
  Keep beards below the face. Leave rear views unmarked. Check all four sides at 1× and 5×.
  Run `python3 art/check_faces.py RENDERS art/out` with the full cast after packing.

## The temples of the gods

[gods.py](gods.py) draws eight temples from few pictures. Lay them on each other with the same anchor and side:

| Stage | Pictures, from below |
| --- | --- |
| 1 | `godsite<size>_1`, `godaltar_<name>_1` |
| 2 | `god_<name>_2` for Diana, Hercules and Vulcan. For the others `godsite<size>_2`, `godaltar_<name>_1` |
| 3, 4 | `god_<name>_3`, `god_<name>_4` |
| Feast day | `god_<name>_4`, `godfeast_<name>_1` |

A site looks the same from opposite sides, so it has only sides 0 and 1. The altar has all four. The feast has no shade.

`god_points.py` writes `src/view/godPoints.json`: where smoke rises and where fires and lamps burn. Run it after a change of a temple.

## The houses of the rich families

[elite.py](elite.py) draws the house, [elite_life.py](elite_life.py) what lies on it. All pictures have 4 sides, the anchor of a 4 x 4 plot, and the level (1 to 4) in the place of the floors.

| Picture | Levels | Variants | When |
| --- | --- | --- | --- |
| `elite` | 1 to 4 | 1 | Always, the lowest one: shutters closed, water still. It throws the only shade |
| `elite_open` | 1 to 4 | 1 | Somebody lives there |
| `elite_shut` | 1 to 4 | 1 | Nobody does. Then none of the others |
| `elite_water` | 2 to 4 | 4 pictures | The water moves, about 160 ms each |
| `elite_bloom` | 1 to 4 | 0 spring, 1 summer, 2 autumn | On `elite_open`. In winter none |
| `elite_lamps` | 1 to 4 | 1 | On `elite_open`, in the evening or while there is oil |
| `elite_birds` | 4 | 2 pictures | Two peacocks. Some seconds each |
| `elite_litter` | 4 | 1 | The litter rests at the door, with its own shade |

A plot without a family is `domussite_1`, a house that gets a level more is `domussite_3`, both from [domus.py](domus.py) with sides 0 and 1.

`elite_points.py` writes `src/view/elitePoints.json`: smoke, steam, lamps, fountains, the door, and where clients, the litter and the guests on the terrace stand. Run it after a change of a house.

## A roof for each kind of building

[roof_steps.py](roof_steps.py) is the one table. `ROOFS` names the family of each building, and `FAMILIES` holds the colours, the make and the moss of a family. Food has gold roofs, craft and stores brown ones, the watch oxblood, the gods dark red with a pale rim, water and baths apricot with a blue rim, the market the palest. The common homes climb from straw over shingle and sun-pale tiles to terracotta and an even deep red.

Two kinds must also differ in lightness or in shape. After a change of a family, draw every name that has it, then run `art/roofs.py` again: it also tells the snow which colours are straw.

## Iron from the land

[iron.py](iron.py) draws the ore, the open cut, the tunnel and the yard of the smelters. The front looks to -y. Lay the pictures on each other with the same anchor and side:

| Place | Pictures, from below | Tiles |
| --- | --- | ---: |
| Signs in the land | `ironrock_1..2` in three shapes, `oldslag_1` with `oldslagsod_1`. Flat, on the ground: `ironearth_1` and `ironbeach_1` in three shapes from one side, `ironseep_1` (0 straight, 1 a bend, 2 where it dries up) | 2, 2, 2, 1, 1 |
| Open cut, step 1 to 3 | `ironcut_<step>`, `ironcutsod_<step>` | 3 |
| Tunnel | `ironadit_1` found, `_2` timber, `_3` old with red water, `_4` closed with boards. `irondrain_1` lies on 3 or 4 | 3 |
| Who comes out of the dark | `ironadit_out_1..8` on `ironadit_2` or `_3`: one tile of the way. After the last one the walker `ironcarry` begins at `path` | 3 |
| Yard | `ironyard_1` at rest, `ironyard_2` at work with `ironyard_work_1..12` | 3 |
| Beside it | `ironslag_1..4` grows with the years, `ironore_1..2` waits | 1 |
| In the store | `ironstack_1..3`: 1, 2, 3 loads | 1 |

`ironcutsod` and `oldslagsod` are grass in grey. The game gives them the colour of the ground in this season (`grassTint`), as `quarrysod`. The tunnel has no grass of its own: it is a toe of the mountain, with the same grey rock and scree, and it also stands alone at the foot of a slope.

Figures: `ironpick` and `ironrake` have 6 pictures on the spot, `ironcarry` (ore and a lamp), `ironload` (ore), `ironback` (empty) and `ironbar` walk with 8.

`iron_points.py` writes `src/view/ironPoints.json`: smoke, glow and lamps, where the pick men stand, where the red water leaves the tunnel. Run it after a change of a model.

## Snow on roofs

`art/roofs.py` asks the models where their roofs are and writes `out/roofs.webp`. Nothing is rendered for it. Run it after each new pack of the sheets: its first lines say how. A test fails when it is forgotten.

The great works are laid on a canvas in the page, so their snow is another thing. `great_grow.py -- WORK SIDE snow` hangs one lamp above each state (see `great_snow.py`), and `great_snow_sheets.py art/out WORK` writes the masks to `out/snow`, with the finished work in winter: its sail rolled up, its trees bare. They follow the names of the patches and not the sheets, so a new pack leaves them right. Make them again when a work is drawn again. `great_snow_paths.py` says where people walk. `src/view/greatSnowFiles.ts` names the works that the page reads.

## War

[soldiers.py](soldiers.py), [horses.py](horses.py), [war_things.py](war_things.py), [warships.py](warships.py). Themes `war`, `horses`, `walls` and `warships`.

**A shade on a wall that is not in the picture.** After `m.cover('shade')`, a face of the material `catch` takes the shade as the floor does, and a box of `catchback` keeps what lies behind it out. See `wall_behind` in war_things.py.

**A man and his shield are two pictures.** `shield_NAME` has the frames and sides of `NAME`, the same anchor, and the shade of both. Lay the man, then his shield, then what he wears: `roll_soldier`, `pack_soldier`, `helm_spearman`, or `old_soldier`, which makes an old man of a soldier in a fight. All of these are cut out by the man and by his shield, so nothing else comes between them.

**The colour of a band.** `src/view/warShields.json` has `FIELD`, the palette numbers that are the painted field of a shield: only in pictures `shield_*`, never on the man. `signman` has a bare pole, because the game draws his cloth, see `src/view/war/standards.ts`. Keep the light of each pixel. `signs` says where the middle of the sign lies in each picture, in pixels from the anchor, and how much its rows climb per hundred pixels. 0 means that no sign shows. `CHESTNUT` makes the bay horse of a rider chestnut.

| Figure | Frames | Speed |
|---|---|---|
| `NAME` alone | walk 8 | one tile in 8 pictures |
| `_stand` `_ready` | 4, 2 | 900, 500 ms |
| `_throw` `_strike` | 6 | 160, 130 ms. The weapon leaves the hand after picture 2 |
| `_cover` | 4 with a shield, 2 without | 90 ms, then the last one stays |
| `_yield` `_hurt` | 4, 1 | half a tile in 4 pictures, backwards; he sits |
| `_guard` | 8 | .4 tile in 8 pictures, about .8 second. Behind a high shield: levies, spearman, soldier, signman |
| `_run` | 8 | 1.5 tiles in 8 pictures. The last steps before the lines meet: levies, spearman, soldier, valleyman, peltast, men of the road |
| `_chop` | 6 | as `_strike`, from above (club and axe: from the side). Mix both |
| `_parry` | 4 | 140 ms. He sees it come, takes it on the shield, gives, pushes back. Begin it when the man opposite is at picture 3 of his blow |
| `_hold` | 4 | Under the roof of shields, with `_cover_3`: 0 rests, 1 looks out for 700 ms, 2 takes a blow for 200 ms, 3 sets his shoulder to it for 400 ms. Each man at his own time |
| `_fall` | 4 | 180 ms, once: struck, on a knee, a hand on the ground, down. Then `_hurt_0` |
| `carry` | 8 | walk |
| `horse` `horseB` `horseC` `rider` `mare_walk` `breeder` | 8 | .7 tile in 8 pictures |
| `horse_canter` `rider_canter` `rider_half` | 8 | 1.5 tiles in 8 pictures. `half` looks between side 0 and side 3, and turns with them |
| `ballista` `onager` `ram` | 8 | walk. `_set` is the engine at work, 6 pictures. Without men, one picture each: `_left`, `_broken`, `_burnt`. `_burns` is the fire on `_left`, 3 pictures, one over into the next. `onager` is only a name: what one sees is the stone thrower of these years, with two arms, a slide and a winch, six men and two oxen |
| `roadman_climb` `roadmanB_climb` `roadmanC_climb` | 8 | up a ladder, one second. `climb` in `warPoints.json` says from where to where |
| `slinger` `archer` `peltast` `_strike` `_parry` `_run` | 6, 4, 8 | as above. A knife, the bow as a stick, the last javelin |
| `roadslinger` `roadslingerB` | as `slinger` | two herdsmen. At close quarters they swing the bag with the stones |
| `rider_strike` `roadrider_strike` `roadriderB_strike` | 6 | 130 ms, the horse steps on the spot |
| `rider_fall` `_down` `_hurt` | 4, 3, 1 | 110 ms, with the horse in its canter; then the man alone, 200 ms. Ours with their `shield_`. The same for `roadrider` and `roadriderB` |
| `riderhorse` `farmhorse` `farmhorseB` | 8 | the horses of `rider`, `roadrider` and `roadriderB` without a man: walk, `_canter`, `_stand` |
| `trireme` `liburna` | 8 | one tile in 8 pictures. Backwards: the same pictures in the other order, without the wake . The hull lies still in all eight: the game lets her surge, `surge` in `warPoints.json` |
| `_rest`, `wake_`, `mast_` | 2, 4, 1 | `wake_` lies under the ship, `mast_` on it. Only the trireme has `_half` |
| `guardboat` `raidboat` | 8 | The boat of the town and the boat of who comes, see [warboats.py](warboats.py). Also `_rest` (2), `wake_` (4) and `_hurt` (2, 900 ms: after a fight she lies still, and one man empties her with a pail). `mast_guardboat` is 1 picture. The mast of the other one lies in the boat |

`roadman`, `roadmanB` and `roadmanC` are three men: a club, a goad for oxen, a hedge knife on a pole. They do the same things, so mix them. From `_run` to `_strike` or `_chop` goes without a picture between, and also from `_guard` to `_cover_2`.

In a line under cover the shields of two men close the gap between them. Nobody stands at the right hand of the last man on the right. He turns to that side and takes picture 1, his shield on the ground.

| Name | Size | Stages |
|---|---|---|
| `wall_1..3` | 1 | The wall along x, its outside at -y. 2 the breast wall and 3 a broken one lie on 1 |
| `wallcorner_1..2` `wallend_1..2` | 1 | Outside on the long side, outside in the nook; an end, three walls that meet |
| `wallstep_1` | 1 | The ground goes up a level, or down with variant 1 |
| `wallmark_1..3` | 1 | On `wall`: a breach, in repair, years of rain (for one stretch in four) |
| `towngate_1` with `gatewing_1..4` | 3 | Wings open, half, shut, broken in, shut but split, and the same while the ram strikes |
| `towntower_1..2` with `towerguard_1` | 2 | Ready, burned; four men on the first |
| `wallhole_1..4` | 1 | A hole, in the place of the wall: 1 one tile wide, 2 and 3 the left and the right end of a wide one as one looks at the outside, 4 between them. Two variants. The wall beside it stays an ordinary `wall_1` with its `wall_2`: the broken edge belongs to the hole. `climb` in `warPoints.json` is the height of the heap |
| `palisade_1..5` | 1 | A piece, a corner, stakes gone, new stakes, its end at +x. `palisadesite_1..2` is its site, sides 0 and 1. `palisade_burns_1` is its fire |
| `fencegate_1` with `fencewing_1..6` | 3 | The gate of a fence, as large as `towngate`, and its wing with the numbers of `gatewing`. `fencegatesite_1..2` is its site, sides 0 and 1 |
| `palisadesod` `palisadesitesod` `fencegatesod` `fencegatesitesod` | as the picture below | The turf in grey, directly on the picture with the same stage and side. The game tints it (`grassTint`), as `quarrysod` |
| `siegeladder_1..2` | 1 | On a wall, on a fence, both one tile further to +y. It is placed as a figure, so its picture carries its own shade (`_o`), on the earth and on that wall |
| `ladderfall_1..6` | 3 | The ladder on a wall is pushed off, 110 ms each, and lies on the ground. Its anchor is the tile of `siegeladder`. Variant 1 has a man on it up to picture 4 |
| `surgeon` `warsmithy` `shieldshop` `drillfield` `horseyard` with `_work_1` | 2, 2, 2, 4, 3 | At rest, and at work with the layer |
| `armoury_1` with `armoury_stock_1..2` and `armoury_work_1` | 3 | Empty, half, full, the day on which the men take their arms (on stock 2) |
| `signaltower_2` | 1 | Burned down. `signaltower_burns_1` is its fire |
| `signaltower_1` with `signaltower_work_1..3` | 1 | Nobody on it; smoke by day, fire by night, one man watches |
| `engineyard_1` with `yardwork_1..3` | 3 | Three steps. Variant 0 ballista, 1 stone thrower, 2 ram |
| `shipshed_1` with `shedship_1..3` | 4 | A ship in bay 1, 2, 3. Variant 0 a trireme, 1 a liburna, 2 a guard boat. The bay furthest away comes first |
| `slip_trireme_1..5` `slip_liburna_1..4` `slip_guardboat_1..4` | 4 | On `slip`, as the other hulls |
| `wallsite` `gatesite` `towersite` `surgeonsite` `smithysite` `shieldsite` `armourysite` `drillsite` `horsesite` `signalsite` `enginesite` `shedsite` `_1..2` | as the building | Only sides 0 and 1: side 2 shows 0, side 3 shows 1 |

**Flames.** `NAME_burns_1` with three variants, as in [fire.py](fire.py), for `shieldshop`, `warsmithy`, `armoury`, `surgeon`, `drillfield`, `horseyard`, `engineyard`, `shipshed`, `towntower` and `towngate`. Hide the `_work` layer first. After the fire the tower is `towntower_2`.

**Three soldiers.** `soldier` has all that he was given. `soldierB` has no helmet, long hair, a bound leg and a bare shield that somebody has patched. `soldierC` is the oldest: a grey helmet, a grey beard, a worn cloak, and a shield in a leather cover. B and C have every act of `soldier`, and no colour and no sign on the shield, so they are not in `warShields.json`. `roll_` and `pack_` exist for B. C has only `pack_`, for he wears his cloak. Neither needs `old_`.

**Soldiers who wait while the engines work:** `campshield` (B sits on his shield, 6 pictures, 900 ms), `campspear` (C) and `campspearB` (4, 1200 ms), `campbread` (`soldier` eats, 6, 500 ms), `campblade` (C and a whetstone, 8, 300 ms, the last two 1200 ms).

**Who waits before a shut gate.** [camp.py](camp.py): `campsit` `campsitB` `campsitC` (6 pictures, 700 ms), `camplean` `campleanC` (4, 1200 ms), `campbones` (two men, 8, 280 ms, then 4 s on the last one), `campsleep` `campsleepC` (4, 900 ms) and `camppot`, a fire with a pot (4, 260 ms, one over into the next). Give each man his own time.

**Nobody works in the picture of a site.** [war_points.py](war_points.py) writes three crews for each state to `src/view/warPoints.json`, with the sides from which one sees them. It also holds smoke, glow, sparks and lamps, the men on a wall and on a tower, the dust of the engines, the ram of a ship and the bays of the shed. Run it after a change of a model.

The light lines at the hulls are those of `water_lines.py`. The shade of a thin shaft breaks into specks: `WHOLE_SHADE` in `reduce.py` names the figures whose shade loses every piece under 26 pixels.
