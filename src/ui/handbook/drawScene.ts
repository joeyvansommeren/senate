import type { Page } from '../../data/handbook/page';
import { type Point, scene } from '../../data/handbook/scenes';
import { patchNumbers } from '../../view/groundPatches';
import { bookPicture, groundPalette, PATCH, TILE_X, TILE_Y } from './bookArt';

const point = (x: number, y: number): Point => [Math.round((x - y) * TILE_X), Math.round((x + y) * TILE_Y)];
const patterns = new Map<number, CanvasPattern>();
// These are the town's patches of grass, road and soil, with the colours of May.
function surface(patch: number) {
  const known = patterns.get(patch);
  if (known) return known;
  const tile = Object.assign(document.createElement('canvas'), { width: PATCH, height: PATCH });
  const pen = tile.getContext('2d')!;
  const pixels = pen.createImageData(PATCH, PATCH);
  const colours = groundPalette();
  const data = pixels.data;
  const numbers = patchNumbers(patch);
  for (let i = 0; i < data.length; i += 4) {
    const colour = 4 * (patch * 16 + numbers[i / 4]);
    data[i] = colours[colour];
    data[i + 1] = colours[colour + 1];
    data[i + 2] = colours[colour + 2];
    data[i + 3] = 255;
  }
  pen.putImageData(pixels, 0, 0);
  const pattern = pen.createPattern(tile, 'repeat')!;
  patterns.set(patch, pattern);
  return pattern;
}
async function stamp(name: string, isOpen: () => boolean) {
  const picture = await bookPicture(name, isOpen);
  if (!picture) return undefined;
  const { url, left, top } = picture;
  const img = new Image();
  img.src = url;
  await img.decode();
  return { img, left, top };
}
export async function drawScene(canvas: HTMLCanvasElement, id: string, ladder?: Page['ladder']) {
  const plan = scene(id, ladder);
  const names = [...new Set(plan.pieces.map(([name]) => name))];
  const stamps = await Promise.all(names.map((name) => stamp(name, () => canvas.isConnected)));
  if (!canvas.isConnected) return;
  const parts = plan.pieces
    .sort((a, b) => a[1] + a[2] - b[1] - b[2])
    .map(([name, x, y]) => {
      const { img, left, top } = stamps[names.indexOf(name)]!;
      const [u, v] = point(x, y);
      return { img, x: u - left, y: v - top };
    });
  const polygons = plan.ground.map(([x, y, w, h, patch]) => {
    const a = x - 0.5,
      b = y - 0.5;
    return { patch, points: [point(a, b), point(a + w, b), point(a + w, b + h), point(a, b + h)] };
  });
  const bounds = polygons.flatMap((p) => p.points);
  for (const { img, x, y } of parts) bounds.push([x, y], [x + img.width, y + img.height]);
  const xs = bounds.map((p) => p[0]),
    ys = bounds.map((p) => p[1]);
  const left = Math.min(...xs) - 5,
    top = Math.min(...ys) - 6;
  canvas.width = Math.ceil(Math.max(...xs) - left) + 5;
  canvas.height = Math.ceil(Math.max(...ys) - top) + 6;
  const pen = canvas.getContext('2d')!;
  pen.translate(-left, -top);
  pen.imageSmoothingEnabled = false;
  const path = (points: Point[]) => {
    pen.beginPath();
    for (const [x, y] of points) pen.lineTo(x, y);
  };
  for (const { points, patch } of polygons) {
    path(points);
    pen.fillStyle = surface(patch);
    pen.fill();
  }
  pen.lineJoin = pen.lineCap = 'round';
  if (plan.ditch) {
    path(plan.ditch.map((p) => point(...p)));
    pen.strokeStyle = '#594632';
    pen.lineWidth = 20;
    pen.stroke();
    pen.strokeStyle = '#659f9b';
    pen.lineWidth = 13;
    pen.stroke();
  }
  for (const p of parts) pen.drawImage(p.img, p.x, p.y);
  const style = getComputedStyle(canvas);
  const red = style.getPropertyValue('--roof-red'),
    paper = style.getPropertyValue('--light');
  for (const { points, dashed } of plan.marks) {
    const line = points.map((p) => point(...p));
    path(line);
    pen.setLineDash(dashed ? [9, 7] : []);
    pen.strokeStyle = paper;
    pen.lineWidth = 6;
    pen.stroke();
    pen.strokeStyle = red;
    pen.lineWidth = 3;
    pen.stroke();
    pen.setLineDash([]);
    for (const [x, y] of [line[0], line.at(-1)!]) {
      pen.beginPath();
      pen.arc(x, y, 5, 0, Math.PI * 2);
      pen.fillStyle = red;
      pen.fill();
      pen.lineWidth = 2;
      pen.strokeStyle = paper;
      pen.stroke();
    }
  }
  canvas.dataset.scene = id;
}
