# Roman street depth trial

The trial has seven building views and six people at two heights. Each person has one pose.
The [job list](depth_trial.py) records the current sprite, stage, variant, plot and camera for each comparison.
These jobs stay outside the game tables. The street uses the 38 px group.

## What to keep at game size

- Put a cool contact shadow under each object. At a door, step or eave, put one sunlit edge beside the dark.
  Leave at least two visible colour steps between the lit and shaded walls. Keep plaster warm and below pure white.
- Build the groove between half-round cover tiles. Project the eaves far enough to shade the wall.
  A continuous cap joins the two slopes. Check the rhythm at 1× before adding smaller marks.
- Let the roof describe the building. Use straw at the stall, split wood on the drying shed,
  weathered clay on modest homes, red and fresh pale tile on richer ones. Reserve bronze and painted trim for civic use.
- Give each outline three changes in height or direction. Keep stairs, balconies, court trees and signs inside the plot.
  Leave the door and cart approach clear. Use two or three strong colours. Set the largest goods out front.
- Judge a figure by the head and feet beside a fixed door. Size the body before adding its tools.
  Keep the head small, the step wide and the face light with one dark pixel for the eye.
- Attach smoke to the flue. Let the dark base widen and fade as it rises.
  The 62 frames take 4.34 seconds. The potter stays still in the loop to isolate the smoke.

## Reproduce the boards

Use the repository root and a fresh, dedicated temporary directory. Unpacking replaces its `senate-art` folder.
Set `D` to an existing review directory and `TURN` to the shared queue script.

```sh
export TMPDIR="$D/tmp-depth"
mkdir -p "$TMPDIR"
"$TURN" python3 art/unpack.py
python3 art/depth_trial.py > "$D/render-depth.txt"
"$TURN" art/make.sh $(cat "$D/render-depth.txt")
python3 art/depth_review.py "$TMPDIR/senate-art/r" "$D"
```

With only `depth_*` names, [make.sh](make.sh) stops after the raw Metal renders.
It rejects mixed lists. Keep this cache separate from production draws.
For a CPU proof, use a separate raw directory and substitute this draw command.

```sh
"$TURN" /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python-exit-code 1 \
  -P art/render.py -- "$D/depth-cpu" 0/1 --depth-cpu $(cat "$D/render-depth.txt")
python3 art/depth_review.py "$D/depth-cpu" "$D"
```

[Buildings](depth_buildings.py) use the existing sun direction, cooler sky fill and short-range contact shading.
The plot check covers all vertices, including foliage. [People](depth_people.py) use the jointed walking pose and the same camera.
The [board tool](depth_review.py) reads current game layers and raw proofs, then resolves the final pixels in memory.
It saves `depth.png`, `depth-people.png`, `depth-street.png` and the animated `depth-smoke.png`.
The 3× views use whole pixels. Both street views share the same ground, positions and surrounding sprites.

## Metal review

The three workers drew 19 views and 19 shadows in a six-second run. The slowest worker
saved its last image after 4.574 seconds. The boards use those Metal images.

The 38 px group reads best on the street. The watchman's spear, the seller's two jars
and the farmer's hoe stay distinct at 1×. At 32 px the farmer has only five visible face pixels.
All twelve trial faces retain one eye. The door comparison checks that each figure and its load
clear the stall. On the street, the woodman crosses the open junction so the log clears the roofs.
Both versions put the farmer beyond the pine and keep the seller clear of the garden.

## Size and time

The build checked with the Metal boards is 13,696,831 bytes. The game loads no trial assets.
Across the seven Metal views, 25.8% of opaque building pixels fall below brightness 45, up from 7.35%.
Brightness uses 0.2126 red, 0.7152 green and 0.0722 blue on a 0–255 scale, excluding smoke and cast shadows.
The brightest trial pixel measures 242.5.

Two rough estimates give 13.4–13.8 MB at 32 px and 13.7–14.1 MB at 38 px. These are decimal MB.
One estimate scales by opaque area. The other counts neighbouring pixels that differ horizontally or vertically.
The seven buildings gain 7% in area, with nearly the same number of colour changes.
The six 38 px bodies lose 4% in area and 3% in colour changes.
The estimate assigns each sheet's bytes by occupied area, counting shared rectangles once.
It scales the building and person shares, keeps other art fixed and allows eight page bytes per seven sheet bytes.
Compression, new poses and other roofs could move the result outside this range.

[The full schedule](detail_schedule.py) counts 682 production names, 12,143 colour views and 8,116 shadows.
Its three-worker calibration gives about 31 minutes on Metal for drawing alone.
Allow roughly 40 minutes with finishing and packing. This excludes modelling, review and corrections.
The trial leaves all game pictures, animation layers, seasonal masks and snow maps unchanged.
