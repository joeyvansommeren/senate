// The real picture of the game without a screen: a page of paper without pixels, and a card that takes everything. So a test can
// draw a whole town, turn the map and change to another town, and look at what stands there. Nobody can see colours here.
import { Texture } from 'pixi.js';
import type { Town } from '../src/sim/town';
import { View } from '../src/view/view';

const KEYS = [
  'document',
  'pageParts',
  'Path2D',
  'HTMLCanvasElement',
  'CanvasRenderingContext2D',
  'ImageData',
  'Image',
  'HTMLImageElement',
  'devicePixelRatio',
  'matchMedia',
  'window',
] as const;

class Paper {
  width = 1;
  height = 1;
  style = {};
  private pen?: object;
  getContext(kind: string) {
    if (kind !== '2d') return null;
    this.pen ??= penOf(this);
    return this.pen;
  }
  toDataURL() {
    return 'data:,';
  }
}
const pixels = (width: number, height: number) => ({
  width,
  height,
  data: new Uint8ClampedArray(width * height * 4).fill(255),
});
function penOf(canvas: Paper) {
  const own: Record<PropertyKey, unknown> = {
    canvas,
    getImageData: (_x: number, _y: number, width: number, height: number) => pixels(width, height),
    createImageData: pixels,
    measureText: (text: string) => ({
      width: text.length * 7,
      actualBoundingBoxLeft: 0,
      actualBoundingBoxRight: text.length * 7,
      actualBoundingBoxAscent: 10,
      actualBoundingBoxDescent: 3,
    }),
    createLinearGradient: () => ({ addColorStop() {} }),
    createRadialGradient: () => ({ addColorStop() {} }),
  };
  return new Proxy(own, { get: (pen, key) => (key in pen ? pen[key] : () => undefined) });
}

/** Any box of the page: it takes everything and shows nothing. */
const box = (): object =>
  new Proxy(() => {}, {
    get: (_, key) => (key === Symbol.toPrimitive ? () => '' : box()),
    apply: () => undefined,
  });

/** Gives the page to the files of src/view, and the way back. "sheets" says when a sheet of pictures is unpacked. */
export function standInPage(sheets: (number: number) => Promise<void> = async () => {}) {
  const before = KEYS.map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)] as const);
  Object.assign(globalThis, {
    document: {
      createElement: () => new Paper(),
      activeElement: null,
      documentElement: { lang: 'en' },
      querySelector: () => null,
      getElementById: () => box(),
      addEventListener() {},
      body: {},
    },
    window: { addEventListener() {} },
    matchMedia: () => ({ matches: false, addEventListener() {} }),
    pageParts: {
      isWhole: true,
      isHere: () => true,
      takePicture: async () => new Blob(),
      unpack: async () => ({ width: 2048, height: 2048, close() {} }),
      takeSheet: async (number: number) => {
        await sheets(number);
        return { picture: { width: 2048, height: 2048, close() {} }, file: new Blob() };
      },
    },
    Path2D: class {
      moveTo() {}
      lineTo() {}
      closePath() {}
    },
    HTMLCanvasElement: Paper,
    HTMLImageElement: class {},
    CanvasRenderingContext2D: class {},
    ImageData: class {
      data: Uint8ClampedArray;
      width: number;
      height: number;
      /** With its pixels, or only with its size. */
      constructor(...all: [Uint8ClampedArray, number, number] | [number, number]) {
        const [width, height] = all.slice(-2) as [number, number];
        this.data = all.length === 3 ? all[0] : new Uint8ClampedArray(width * height * 4);
        this.width = width;
        this.height = height;
      }
    },
    devicePixelRatio: 2,
  });
  return () => {
    for (const [key, own] of before)
      if (own) Object.defineProperty(globalThis, key, own);
      else Reflect.deleteProperty(globalThis, key);
  };
}

/** A view as the game makes it, for a screen of this size. */
export function newView(width = 1440, height = 900): View {
  const v = new View();
  const renderer = { screen: { width, height }, resolution: 2, resize() {}, texture: { initSource() {} } };
  Object.defineProperty(v.app, 'screen', { get: () => renderer.screen });
  v.app.renderer = renderer as unknown as typeof v.app.renderer;
  v.assemble();
  v.icons = new Proxy(new Map<string, Texture>(), {
    get: (icons, key) => {
      if (key === 'get') return () => Texture.EMPTY;
      const one = Reflect.get(icons, key);
      return typeof one === 'function' ? one.bind(icons) : one;
    },
  });
  return v;
}
let clock = 1000;
/** So many pictures, one sixtieth of a second apart. */
export function draw(v: View, t: Town, pictures = 1) {
  for (let i = 0; i < pictures; i++) {
    clock += 16;
    v.begun = performance.now();
    v.draw(t, clock, 0, `${t.revision}`);
  }
}
