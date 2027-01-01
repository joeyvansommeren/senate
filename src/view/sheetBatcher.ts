// How the graphics card draws the pictures of art/. A sheet holds a number for each pixel and no colour: its place in
// art/out/palette.json. That is one byte in place of four, and all sheets of a town take 40 MB in place of 160. This
// program looks the colours up, and draws everything else as Pixi does. All go in one batch.
import {
  BatcherPipe,
  colorBitGl,
  compileHighShaderGl,
  DefaultBatcher,
  ExtensionType,
  extensions,
  fragmentGlTemplate,
  GlProgram,
  generateTextureBatchBitGl,
  getBatchSamplersUniformGroup,
  globalUniformsBitGl,
  ImageSource,
  type InstructionSet,
  roundPixelsBitGl,
  Shader,
  vertexGlTemplate,
  type WebGLRenderer,
} from 'pixi.js';
import palette from '../../art/out/palette.json';
import { sheetSnow, snowUniforms } from './snow';
import { roofPicture, roofsOf } from './snowRoofs';

/** The source of a sheet with numbers. */
export class SheetSource extends ImageSource {
  keep(resource: ImageSource['resource']) {
    this.resource = resource;
    // Pixi holds it in two places.
    this.options.resource = resource;
  }
}

/** The colours as the card wants them: already multiplied by how thick they are, in whole steps as in a picture. They stand
 * in the program itself. */
const colours = palette
  .map(([red, green, blue, alpha]) => {
    const part = (colour: number) => Math.round((colour * alpha) / 255);
    return `vec4(${part(red)}, ${part(green)}, ${part(blue)}, ${alpha})`;
  })
  .join(', ');

/** Pixi gives each corner a flag for "whole pixels only", which is 0 or 1. These bits beside it mark a sheet, and a picture
 * on which snow can lie. Above them stands the number of its roofs, see snowRoofs.ts. */
const IS_SHEET = 2;
const IS_SNOWY = 4;
/** Only its roofs do. */
const IS_PIECE = 8;
const ROOFS_FROM = 16;
/** Pictures that turn white: art.ts says which. */
const snowy = new WeakMap<object, number>();
export const letSnowOn = (texture: object, sheet: number, isPiece = false) =>
  snowy.set(texture, IS_SNOWY + (isPiece ? IS_PIECE : 0) + ROOFS_FROM * roofsOf(sheet));
const sheetBit = (maxTextures: number) => {
  const snow = sheetSnow(maxTextures);
  return {
    name: 'sheet-numbers-bit',
    vertex: {
      header: 'flat out int vIsSheet; flat out int vSnowy;',
      main: `int flags = int(aTextureIdAndRound.x); vIsSheet = (flags / ${IS_SHEET}) % 2; vSnowy = flags / ${IS_SNOWY};`,
    },
    fragment: {
      header: `flat in int vIsSheet; flat in int vSnowy;
      const vec4 PALETTE[${palette.length}] = vec4[${palette.length}](${colours});
      ${snow.header}`,
      // The normalized red channel holds the full eight-bit palette index.
      main: `if (vIsSheet == 1) {
      int number = int(outColor.r * 255.0 + 0.5);
      outColor = PALETTE[number] / 255.0;
      ${snow.main}
    }`,
    },
  };
};

/** Pixi writes its own programs for older cards, and those have no lists in them. */
const NEWER = '#version 300 es\n';
const shaders = new Map<number, Shader>();
/** One for all batches. */
function shaderFor(maxTextures: number) {
  let shader = shaders.get(maxTextures);
  if (!shader) {
    shader = new Shader({
      glProgram: new GlProgram({
        name: 'sheets',
        ...compileHighShaderGl({
          template: { vertex: NEWER + vertexGlTemplate, fragment: NEWER + fragmentGlTemplate },
          bits: [
            globalUniformsBitGl,
            colorBitGl,
            generateTextureBatchBitGl(maxTextures),
            sheetBit(maxTextures),
            roundPixelsBitGl,
          ],
        }),
      }),
      resources: {
        batchSamplers: getBatchSamplersUniformGroup(maxTextures),
        snow: snowUniforms,
      },
    });
    shaders.set(maxTextures, shader);
  }
  return shader as DefaultBatcher['shader'];
}

/** Numbers of one corner of a sprite, and the place of the flags among them. */
const CORNER = 6;
const FLAGS = 5;
class SheetBatcher extends DefaultBatcher {
  constructor(options: ConstructorParameters<typeof DefaultBatcher>[0]) {
    super(options);
    this.shader = shaderFor(options.maxTextures);
  }
  override packQuadAttributes(...all: Parameters<DefaultBatcher['packQuadAttributes']>) {
    super.packQuadAttributes(...all);
    const [{ texture }, , numbers, index] = all;
    if (!(texture.source instanceof SheetSource)) return;
    const flags = IS_SHEET | (snowy.get(texture) ?? 0);
    for (let corner = 0; corner < 4; corner++) numbers[index + corner * CORNER + FLAGS] |= flags;
  }
  override _updateMaxTextures(maxTextures: number) {
    this.shader = shaderFor(maxTextures);
  }
}
/** One place on the card is for the picture of the roofs. */
const texturesOf = ({ limits }: WebGLRenderer) => limits.maxBatchableTextures - 1;
/** Pixi makes its own batcher for each list of things to draw. This one is there before it. */
class SheetPipe extends BatcherPipe {
  static override extension = {
    type: [ExtensionType.WebGLPipes],
    name: 'batch',
  } as unknown as typeof BatcherPipe.extension;
  constructor(...all: ConstructorParameters<typeof BatcherPipe>) {
    super(...all);
    this.renderer.runners.contextChange.add(this);
  }
  /** The card has lost everything, so it hears all of it again. */
  contextChange() {
    this.sent = new WeakMap();
  }
  override buildStart(list: InstructionSet) {
    const { _batchersByInstructionSet: batchers, renderer } = this as unknown as Inside;
    batchers[list.uid] ??= {
      default: new SheetBatcher({ maxTextures: texturesOf(renderer) }),
    };
    super.buildStart(list);
  }
  /** Pixi sends the numbers of a batch program to the card only once, on its first use. The snow changes with the days, and the
   * picture of the roofs has a place of its own, behind those of the batch. */
  override execute(batch: Parameters<BatcherPipe['execute']>[0]) {
    if (batch.action === 'startBatch') this.sendSnow(batch.batcher.shader);
    super.execute(batch);
  }
  private sendSnow(shader: Shader) {
    const { renderer } = this as unknown as Inside;
    const { uSnow } = snowUniforms.uniforms;
    const place = texturesOf(renderer);
    if (uSnow) renderer.texture.bind(roofPicture(), place);
    if (this.sent.get(shader) === uSnow) return;
    renderer.shader.bind(shader, this.sent.has(shader));
    renderer.shader.updateUniformGroup(snowUniforms);
    const { gl } = renderer;
    gl.uniform1i(gl.getUniformLocation(gl.getParameter(gl.CURRENT_PROGRAM), 'uRoofs'), place);
    this.sent.set(shader, uSnow);
  }
  private sent = new WeakMap<Shader, number>();
}
/** What Pixi keeps for itself. */
interface Inside {
  _batchersByInstructionSet: Record<number, Record<string, DefaultBatcher>>;
  renderer: WebGLRenderer;
}
/** Call it before the first picture. */
export function useSheetBatcher() {
  extensions.remove(BatcherPipe);
  extensions.add(SheetPipe);
}

/** Puts the colours in the place of the numbers. */
export function inColours(piece: ImageData) {
  const { data } = piece;
  for (let i = 0; i < data.length; i += 4) data.set(palette[data[i]], i);
  return piece;
}
