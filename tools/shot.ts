// Opens the built game in a hidden browser, runs an optional script in the page, and saves a picture.
// Use: bun tools/shot.ts <out.png> [script.js] [--size=1440x900] [--wait=1500]
// The script may use `game` (see the end of src/ui/main.ts) and may return a value, which is printed as JSON.
import { GAME_PAGE, openBrowser } from './browser';

const args = process.argv.slice(2);
const option = (name: string, fallback: string) =>
  args.find((a) => a.startsWith(`--${name}=`))?.split('=')[1] ?? fallback;
const [out, script] = args.filter((a) => !a.startsWith('--'));
if (!out) throw new Error('Give the name of the picture');

const [width, height] = option('size', '1440x900').split('x').map(Number);
const browser = await openBrowser();
try {
  const page = await browser.newPage({ viewport: { width: width!, height: height! } });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(GAME_PAGE);
  await page.waitForFunction('Boolean(window.game)', undefined, { timeout: 15000 });
  if (script) {
    const result = await page.evaluate(`(async () => { ${await Bun.file(script).text()} })()`);
    if (result !== undefined) console.log(JSON.stringify(result, null, 1));
  }
  await page.waitForTimeout(Number(option('wait', '1500')));
  await page.screenshot({ path: out });
  if (errors.length) {
    console.error('Errors in the page:', errors.join('\n'));
    process.exitCode = 1;
  }
} finally {
  await browser.close();
}
