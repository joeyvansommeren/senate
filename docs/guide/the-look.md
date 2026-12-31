# The look

Isometric pixel art, warm and calm. A sunny town with deep shade. Read this before you draw, and [the art tools](../../art/README.md) before you render.

## Fixed sizes

| Thing | Value |
|---|---|
| Ground tile | 80 × 40 pixels, four fixed directions |
| Light | From the upper left, the shade falls to the lower right |
| A standing adult | 38 pixels. Children, animals, carts and doors follow from that |
| Colours | The shared palette of 256 in `art/out/palette.json`. No new colours for one picture |
| Zoom | Whole steps, so that each pixel stays sharp |

## A good building

- **It reads in one second at normal size.** The work, the goods or the shape says what it is. One clear thing stands in front.
- **Depth.** Really dark under eaves, in doors and between goods, in a cool violet. Beside it a light edge. Contact shade under everything that stands.
- **An outline that is no box.** At least three things break it: an outside stair, a balcony, a lean-to roof, an awning, a tree, a rack.
- **Roofs have rows.** A dark groove, a lit ridge. Thatch, wood, old dark tile, brick red and pale new tile show who lives there. Painted green is rare and belongs to a public or holy place.
- **A calm base and two or three strong accents:** cloth, painted wood, jars, fruit, bronze.
- **Straight Roman ridges.** Nothing curved from another part of the world.

## A good person

- A light face with one small eye. No dark bar across it.
- The tool stands free of the body and is a little larger than life.
- Who works bends, sets the feet wide and swings. Effort, never misery.
- Folds, belts and patches belong to a place on the body and move with it. Look at each walk as a strip and as a loop.

## Pixels

Marks are short strokes of 2 to 5 pixels along a joint, a plank or a fold. No lonely dots and no grain for its own sake. Paving and plaster are quiet, so that people stand out. Fire keeps the bright orange for itself. The eye decides, and not a number.

## Panels

Walnut frame, papyrus, bronze and one red. Few words. If a panel needs an explanation, change the panel. The page is `index.html`, the wood and paper are drawn in `src/ui/materials.ts`. It works from 900 × 640 upwards.
