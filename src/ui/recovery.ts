// The question is ordinary page content. It must still work when the canvas cannot draw.
import { UPDATE_PRIORITY } from 'pixi.js';
import { box } from '../blackbox/box';
import { isId, REPORT_KEY } from '../blackbox/report';
import { listenForProblems, scriptError } from '../boot/problems';
import { RECOVERY } from '../data/text/recovery';
import { stepCard } from '../view/art';
import { refreshBar, setSpeed } from './bar';
import { download, onAction } from './dom';
import { dropDrag, game } from './game';
import { passSave } from './saves';
import { closeScreen, isOpen, showScreen } from './screens';

let resumeAt = 0;
export const reportButton = `<button data-do="save-report">${RECOVERY.report}</button>`;

async function saveReport() {
  const text = await box.file();
  download(new Blob([text], { type: 'application/json' }), 'senate-report.json');
}

onAction({
  'save-report': saveReport,
  'resume-town': () => {
    closeScreen('recovery');
    box.stopped = false;
    box.guard('refresh', () => setSpeed(resumeAt));
  },
});

export function watchProblems(resetClock: () => void) {
  listenForProblems((task, error) => box.problem(task, error));
  window.addEventListener('error', (event) => box.problem('window', scriptError(event)));
  window.addEventListener('unhandledrejection', (event) => box.problem('unhandledrejection', event.reason));
  window.addEventListener('storage', (event) => {
    if (event.key === REPORT_KEY && !event.newValue) box.yieldSpace();
  });
  box.onStop = (town, show, task) => {
    resumeAt = game.speed;
    game.speed = game.view.speed = 0;
    resetClock();
    passSave(game.town, town);
    game.town = town;
    if (show) {
      const why = task === 'step' ? RECOVERY.step : task === 'refresh' ? RECOVERY.refresh : RECOVERY.draw;
      showScreen({
        id: 'recovery',
        label: RECOVERY.title,
        stopsClock: true,
        html: () =>
          `<h1>${RECOVERY.title}</h1><p>${why}</p><div class="buttons"><button class="main" data-do="resume-town">${RECOVERY.resume}</button>${reportButton}</div>`,
      });
    }
    // A second fault in the damaged view must never hide the question or start another frame.
    try {
      dropDrag();
      game.view.reset();
      refreshBar();
    } catch (error) {
      box.problem('refresh', error);
    }
  };
}

export function protectCanvas() {
  const { app } = game.view;
  app.canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    box.stop('webgl', new Error());
  });
  // Pixi submits the finished picture in a separate, lower priority ticker callback.
  app.ticker.remove(app.render, app);
  const finish = () => {
    app.render();
    stepCard(game.view.begun);
  };
  app.ticker.add(() => box.guard('draw', finish), app, UPDATE_PRIORITY.LOW);
}

/** Only registered action names and known answer identifiers. Never a label or a text field. */
export function action(name: string, element: HTMLElement, run: () => void) {
  const { answer, take, yes, way, site, kind } = element.dataset;
  const input = element instanceof HTMLInputElement ? element : undefined;
  const choice =
    answer ??
    take ??
    way ??
    site ??
    kind ??
    (yes ? 'yes' : input?.type === 'radio' ? input.value : undefined);
  const detail = choice && isId(choice) ? choice : name.startsWith('answer') ? 'no' : undefined;
  box.note('action', name);
  if (detail) box.note('answer', detail);
  if (input?.type === 'text' || input?.type === 'range' || isOpen('title') || box.stopped) return run();
  box.guard('action', () => box.change(run));
}
