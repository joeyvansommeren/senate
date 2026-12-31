// bun tools/replay.ts senate-report.json
import { type Recording, replay } from '../src/blackbox/replay';
import { MAX_FILE, type Report } from '../src/blackbox/report';
import { loadTown, saveTown } from '../src/sim/save';
import type { Town } from '../src/sim/town';

export function readReport(text: string) {
  if (Buffer.byteLength(text) > MAX_FILE) throw Error('Report too large');
  const report: Report = JSON.parse(text);
  if (!report.replay) throw Error('No replay in this report. See the events and stack in the file.');
  const recording: Recording = JSON.parse(
    new TextDecoder().decode(Bun.gunzipSync(Buffer.from(report.replay, 'base64'))),
  );
  if (recording.tick !== report.tick) throw Error('Report and replay disagree');
  return { report, recording };
}

export function playReport(text: string, step = (town: Town) => town.step()) {
  const { report, recording } = readReport(text);
  const town = replay(recording);
  const task = report.fault?.task;
  if (task === 'step') step(town);
  if (task === 'save') saveTown(town);
  if (task === 'load')
    loadTown(saveTown(town), (error) => {
      throw error;
    });
  return { report, town };
}

if (import.meta.main) {
  const file = Bun.file(process.argv[2] ?? '');
  if (!process.argv[2] || !(await file.exists()))
    throw Error('Use bun tools/replay.ts <report.json> [--page]');
  if (file.size > MAX_FILE) throw Error('Report too large');
  const text = await file.text();
  const { commit, version, tick, map, fault } = JSON.parse(text) as Report;
  console.log({ version, commit, map, tick, fault });
  const { town, report } = playReport(text);
  console.log('Reached tick', town.state.tick);
  if (fault?.task === 'step') {
    console.error('The reported step did not throw on this build.');
    process.exitCode = 1;
  } else if (fault && process.argv.includes('--page')) {
    const { replayPage } = await import('./replay-page');
    const again = await replayPage(town, report);
    if (again) console.log('The page recorded the same operation and error type', again);
    else {
      console.error('The fault did not recur in the hidden browser.');
      process.exitCode = 1;
    }
  } else if (fault) console.log('The rules reached the incident. Use --page to retry in the hidden browser.');
}
