// How large can a town be? Opens large towns in a hidden browser and measures ticks, pictures, saves and memory.
// Use: bun tools/scale.ts <size>x<people> ... [--profile=out.cpuprofile] [--shot=out.png] [--forecast] [--june] [--frames=600] [--slow=2]
// --slow=2 gives the page half of the speed of this processor, to see how an older Mac does. The graphics card stays.
// For example: bun tools/scale.ts 128x10000 192x20000
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { openBrowser } from './browser';

const args = process.argv.slice(2);
const option = (name: string) => args.find((a) => a.startsWith(`--${name}=`))?.split('=')[1];
const frames = Number(option('frames') ?? 600);
const towns = args.filter((a) => !a.startsWith('--')).map((a) => a.split('x').map(Number));

const page = join(mkdtempSync(join(tmpdir(), 'scale-')), 'index.html');
const build = Bun.spawnSync(['bun', 'run', 'build.ts', 'tools/scale-page.ts', page], {
  cwd: resolve(import.meta.dir, '..'),
});
if (build.exitCode) throw new Error(build.stderr.toString() + build.stdout.toString());

const browser = await openBrowser();
try {
  for (const [size, people] of towns) {
    const tab = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
    tab.on('pageerror', (e) => console.error('Error in the page:', String(e)));
    await tab.goto(`file://${page}`);
    await tab.waitForFunction('Boolean(window.scale)', undefined, { timeout: 20000 });
    const ask = (code: string) =>
      tab.evaluate(`window.scale.${code}`) as Promise<Record<string, unknown> | null>;
    const show = async (name: string, code: string) =>
      console.log(name.padEnd(9), JSON.stringify(await ask(code)));
    console.log(`\n=== ${size} tiles, ${people} people`);
    const opened = await ask(`open(${size}, ${people})`);
    console.log('open     ', JSON.stringify(opened));
    if (opened && !opened.problem) {
      // The first month fills what the town keeps, and the streets.
      await show('warm-up', 'ticks(840)');
      const profile = option('profile');
      const client = await tab.context().newCDPSession(tab);
      await client.send('Emulation.setCPUThrottlingRate', { rate: Number(option('slow') ?? 1) });
      if (profile) {
        await client.send('Profiler.enable');
        await client.send('Profiler.start');
      }
      for (const speed of [1, 4, 10]) await show(`speed ${speed}`, `frames(${speed}, ${frames})`);
      await show('month', 'ticks(840)');
      if (profile) await Bun.write(profile, JSON.stringify((await client.send('Profiler.stop')).profile));
      await show('changes', 'changes()');
      await show('turn', 'turn()');
      await show('pan', 'pan()');
      await client.send('HeapProfiler.collectGarbage');
      await show('memory', 'memory()');
      if (args.includes('--june')) for (const speed of [1, 10]) await show(`june ${speed}`, `june(${speed})`);
      if (args.includes('--forecast')) await show('forecast', 'look()');
      await show('town', 'count()');
      const shot = option('shot');
      if (shot) await tab.screenshot({ path: shot });
    }
    await tab.close();
  }
} finally {
  await browser.close();
}
