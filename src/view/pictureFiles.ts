// Pictures that are no sheet of sprites: the roofs that take snow, and the masks of the great works for the same snow. Few towns need
// them in the first minutes. So they are parts of the page of their own, and on a website files of their own. build.ts makes the
// address of each one: import address from '../../art/out/roofs.webp'. Which towns need one says extrasOf() in art.ts.
import '../boot/pageParts';

/** What stands before the name of a part, where another picture has "data:". A test that runs without a build has a path there. */
const PART = 'part:';
/** Milliseconds until the next try without a word of the player. */
const TRIES_AFTER = 10_000;

export class PictureFile {
  private url?: string;
  private loading?: Promise<void>;
  /** It did not come, or the browser could not unpack it. */
  private lateAt?: number;
  /** It is unpacked and where it is used. Only then a town that needs it goes on. */
  isInPlace = false;

  /** "install" unpacks the picture at this address and puts it in its place. */
  constructor(
    private readonly address: string,
    private readonly install: (url: string) => Promise<void>,
  ) {}

  get isLate() {
    return !this.isInPlace && this.lateAt !== undefined;
  }
  /** Call it as often as you like. "isAgain": the player asks, so now. It fails when the picture does not come. */
  async bring(isAgain = false) {
    if (this.isInPlace) return;
    const isResting = this.lateAt !== undefined && performance.now() - this.lateAt < TRIES_AFTER;
    if (isResting && !isAgain && !this.loading) throw new Error('A picture is late');
    this.loading ??= this.load();
    await this.loading;
  }
  private async load() {
    try {
      this.url ??= this.address.startsWith(PART)
        ? URL.createObjectURL(await globalThis.pageParts!.takePicture(this.address.slice(PART.length)))
        : this.address;
      await this.install(this.url);
      this.isInPlace = true;
      this.lateAt = undefined;
    } catch (problem) {
      this.lateAt = performance.now();
      throw problem;
    } finally {
      this.loading = undefined;
    }
  }
}
