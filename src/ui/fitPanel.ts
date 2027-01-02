// Preserve count and day together. A folded line still opens the full entry.
import { $ } from './dom';

// The generated rows know when their words changed. Fit again only after that or a change in room.
let fitted = '';
export function fitPanel(title: string, body: string, footText: string) {
  const foot = $('subject-foot');
  const list = $('subject-list');
  if (!foot.offsetWidth) return;
  const key = [
    innerWidth,
    innerHeight,
    list.clientHeight,
    !list.scrollTop,
    document.fonts.status,
    title,
    body,
    footText,
  ].join('|');
  if (fitted === key) return;
  fitted = key;
  for (const row of foot.querySelectorAll<HTMLElement>('.aim,.promise')) {
    row.classList.remove('short');
    const label = row.querySelector('span')!;
    const limit = row.classList.contains('aim') ? 24 : 36;
    const tooLong = () => label.offsetHeight > limit || row.scrollWidth > row.clientWidth + 1;
    if (label.dataset.full) label.textContent = label.dataset.full;
    row.removeAttribute('title');
    if (tooLong()) {
      row.title = row.textContent?.trim() ?? '';
      row.classList.add('short');
      if (tooLong() && label.dataset.compact) {
        label.dataset.full = label.textContent!;
        label.textContent = label.dataset.compact;
      }
    }
  }
  // At the top of Today, leave a partially visible line for the next scroll.
  const today = list.querySelector<HTMLElement>('[data-key=today]');
  if (today && list.scrollTop === 0) {
    const bottom = list.getBoundingClientRect().bottom;
    const rows = today.querySelectorAll<HTMLElement>('button.item');
    for (const row of rows) row.style.marginTop = '';
    for (const row of rows) {
      const box = row.getBoundingClientRect();
      if (box.bottom <= bottom) continue;
      if (box.top < bottom) row.style.marginTop = `${Math.ceil(bottom - box.top)}px`;
      break;
    }
  }
  for (const el of $('subject').querySelectorAll<HTMLElement>('.facts>*')) {
    const long = [...el.children].some(
      (child) => child.scrollWidth > child.clientWidth + 1 || child.scrollHeight > child.clientHeight + 1,
    );
    if (long) el.title = el.textContent?.trim() ?? '';
  }
}
