// The screen with the settings.
import { FREE_TITLE, SETTINGS } from '../data/text';
import { openAllTools } from '../sim/story';
import { diskSettingsHtml, forgetDisk } from './disk';
import { html, onAction } from './dom';
import { commands, game, redrawMarks } from './game';
import { reportButton } from './recovery';
import { closeButton, closeScreen, isOpen, showScreen } from './screens';
import { changeSettings, settings } from './settings';
import { play, tryMusic } from './sound';
import { knowTools } from './tools';

const close = () => closeScreen('settings');

export function toggleSettings() {
  forgetDisk();
  if (isOpen('settings')) close();
  else
    showScreen({
      id: 'settings',
      label: SETTINGS.title,
      html: optionsHtml,
      escape: close,
      light: true,
      stopsClock: true,
    });
}

function optionsHtml() {
  const inTown = !isOpen('title');
  const toggle = (name: string, key: string, on: boolean) =>
    `<label><span>${name}</span><input type="checkbox" role="switch" data-change="${key}"${on ? ' checked' : ''}></label>`;
  const allTools = game.town.state.story?.allTools;
  const slider = (name: string, key: string, value: number) => {
    const part = Math.round(value * 100);
    return `<label><span>${name}</span><input type="range" min="0" max="100" step="5" value="${part}" data-change="${key}" style="--part:${part}%"${settings.sound ? '' : ' disabled'}></label>`;
  };
  return html(
    `<header><h1>${SETTINGS.title}</h1>${closeButton('settings')}</header>`,
    toggle(SETTINGS.sound, 'sound', settings.sound),
    slider(SETTINGS.volume, 'volume', settings.volume),
    slider(SETTINGS.music, 'music', settings.music),
    inTown && !!game.town.state.story && toggle(SETTINGS.allTools, 'all-tools', !!allTools),
    inTown && toggle(SETTINGS.auto, 'auto', game.town.state.auto),
    diskSettingsHtml(),
    inTown &&
      `<div class="buttons"><button data-do="new-game">${game.town.state.freePlay ? FREE_TITLE.fresh : SETTINGS.fresh}</button><button data-do="to-title">${SETTINGS.toTitle}</button></div>`,
    // Nobody needs it on a good day, so it stands last.
    `<div class="buttons">${reportButton}</div>`,
  );
}

const isOn = (input: HTMLElement) => (input as HTMLInputElement).checked;
const partOf = (input: HTMLElement) => Number((input as HTMLInputElement).value) / 100;
onAction({
  settings: toggleSettings,
  sound: (input) => {
    changeSettings({ sound: isOn(input) });
    commands.refresh();
  },
  volume: (input) => {
    changeSettings({ volume: partOf(input) });
    commands.refresh();
    play('click');
  },
  music: (input) => {
    changeSettings({ music: partOf(input) });
    commands.refresh();
    tryMusic();
  },
  'all-tools': (input) => {
    openAllTools(game.town, isOn(input));
    knowTools(); // who asks for all of them does not need a mark on each
    commands.refresh();
  },
  auto: (input) => {
    game.town.setAuto(isOn(input));
    redrawMarks();
  },
});
