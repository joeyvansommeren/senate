type Press = Pick<
  KeyboardEvent,
  'key' | 'defaultPrevented' | 'isComposing' | 'repeat' | 'altKey' | 'ctrlKey' | 'metaKey' | 'shiftKey'
>;

/** Leave typing, including accents and Undo in a name, to the field. */
export function shortcutKey(e: Press, typing: boolean, calm: boolean): string | undefined {
  const key = e.key.toLowerCase();
  if (typing || e.defaultPrevented || e.isComposing || key === 'dead' || key === 'process' || e.altKey)
    return;
  // Hold to move, zoom or step through choices. The map also takes held spaces to prevent scrolling.
  if (
    e.repeat &&
    !['arrowup', 'arrowdown', 'arrowleft', 'arrowright', '+', '=', '-', 'tab', ' '].includes(key)
  )
    return;
  if (e.ctrlKey || e.metaKey)
    return !calm && key === 'z' && !e.shiftKey && e.ctrlKey !== e.metaKey ? 'undo' : undefined;
  // The town waits for its card. Settings, the handbook and closing a panel still belong to the page.
  if (calm && ![',', '?', 'escape'].includes(key)) return;
  return key;
}
