// bun tools/share-picture.ts. Makes web/media/share.jpg, the picture that a chat shows with a link to the website, from the picture of June.
// Not every chat takes WebP or a large file, so it is a JPEG in the usual size. Run it again when june.webp changes.
export const SHARE = { width: 1200, height: 630, most: 300_000 };
/** The corner of the cut in june.webp: the baths, homes, wheat, the aqueduct and the river, in their own pixels. */
const CUT = { x: 120, y: 330 };

if (import.meta.main) {
  // Only here: the build of the website reads the size above, and needs no browser.
  const { openBrowser } = await import('./browser');
  const from = Buffer.from(await Bun.file('web/media/june.webp').arrayBuffer()).toString('base64');
  const browser = await openBrowser();
  try {
    const page = await browser.newPage();
    const made = await page.evaluate(
      async ({ from, size, cut }) => {
        const picture = new Image();
        picture.src = `data:image/webp;base64,${from}`;
        await picture.decode();
        const canvas = document.createElement('canvas');
        canvas.width = size.width;
        canvas.height = size.height;
        canvas.getContext('2d')!.drawImage(picture, -cut.x, -cut.y);
        // The best one that is small enough. Four letters of base64 are three bytes.
        for (let quality = 0.92; quality > 0.3; quality -= 0.02) {
          const text = canvas.toDataURL('image/jpeg', quality).split(',')[1];
          if ((text.length * 3) / 4 < size.most) return { text, quality };
        }
        return undefined;
      },
      { from, size: SHARE, cut: CUT },
    );
    if (!made) throw Error(`No quality is below ${SHARE.most} bytes`);
    const bytes = Buffer.from(made.text, 'base64');
    await Bun.write('web/media/share.jpg', bytes);
    console.log(
      `web/media/share.jpg, ${Math.round(bytes.length / 1000)} KB, quality ${made.quality.toFixed(2)}`,
    );
  } finally {
    await browser.close();
  }
}
