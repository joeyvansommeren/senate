import { expect, test } from 'bun:test';
import { shortcutKey } from '../src/ui/shortcuts';

function press(key: string, changes: Partial<KeyboardEvent> = {}) {
  return {
    key,
    defaultPrevented: false,
    isComposing: false,
    repeat: false,
    altKey: false,
    ctrlKey: false,
    metaKey: false,
    shiftKey: false,
    ...changes,
  };
}

test('before a rank card the page still takes Settings, help and Escape', () => {
  for (const key of [',', '?', 'Escape'])
    expect(shortcutKey(press(key, { shiftKey: key === '?' }), false, true)).toBe(key.toLowerCase());
  for (const key of ['s', 'l', 'g', 'm', 'd', ' ', 'ArrowLeft', '+', 'Enter', '1']) {
    expect(shortcutKey(press(key), false, true)).toBeUndefined();
    expect(shortcutKey(press(key), false, false)).toBe(key.toLowerCase());
  }
});

test('only plain Control or Command Z takes back a town order while playing', () => {
  expect(shortcutKey(press('z', { ctrlKey: true, metaKey: true }), false, false)).toBeUndefined();
  for (const modifier of [{ ctrlKey: true }, { metaKey: true }]) {
    const undo = press('z', modifier);
    expect(shortcutKey(undo, false, false)).toBe('undo');
    expect(shortcutKey(undo, false, true)).toBeUndefined();
    expect(shortcutKey(undo, true, false)).toBeUndefined();
    for (const key of [',', '?', 'd', 'Escape', 's'])
      expect(shortcutKey(press(key, modifier), false, false)).toBeUndefined();
    for (const extra of [{ shiftKey: true }, { altKey: true }, { repeat: true }])
      expect(shortcutKey({ ...undo, ...extra }, false, false)).toBeUndefined();
  }
});

test('a held key moves, zooms or steps through choices without answering twice', () => {
  for (const key of ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', '+', '=', '-', 'Tab'])
    expect(shortcutKey(press(key, { repeat: true }), false, false)).toBe(key.toLowerCase());
  for (const key of ['Escape', 'Enter', 's', 'g', ',', '?'])
    expect(shortcutKey(press(key, { repeat: true }), false, false)).toBeUndefined();
});

test('typing accents or using a field leaves the page alone', () => {
  for (const key of ['Escape', 'Enter', 's', '?', ',', 'é', ' ']) {
    expect(shortcutKey(press(key), true, false)).toBeUndefined();
    expect(shortcutKey(press(key, { isComposing: true }), false, false)).toBeUndefined();
    expect(shortcutKey(press(key, { defaultPrevented: true }), false, false)).toBeUndefined();
  }
  for (const key of ['Dead', 'Process']) expect(shortcutKey(press(key), false, false)).toBeUndefined();
  // Outside a field the place of é on a Belgian keyboard still selects a lens.
  expect(shortcutKey(press('é'), false, false)).toBe('é');
});
