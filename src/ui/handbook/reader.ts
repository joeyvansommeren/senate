import { PACKED_PICTURE_ERROR } from '../../boot/pageParts';
import { handbook } from '../../data/handbook';
import { links, type Page, type Rules } from '../../data/handbook/page';
import { indexOfPages, BOOK as words } from '../../data/handbook/reader';
import { CROP_NAMES } from '../../data/text/fields';
import { PAGE_OPEN } from '../../data/text/page-open';
import { asText } from '../dom';
import { calendarHtml, monthsOfCrop } from '../farmCalendar';
import { svg } from '../icons';
import { painted } from '../paint';
import { bookPicture } from './bookArt';
import { drawScene } from './drawScene';

type GameDoor = { rules?: Rules; showFor: (id: string) => (() => void) | undefined };

async function illustrate(img: HTMLImageElement, name: string) {
  const picture = await bookPicture(name, () => img.isConnected);
  if (!picture || !img.isConnected) return;
  const scale = Math.max(1, Math.min(6, Math.floor(Math.min(320 / picture.width, 200 / picture.height))));
  img.width = picture.width * scale;
  img.src = picture.url;
}

function showArt(target: HTMLElement, drawing: Promise<void>) {
  void drawing.catch((problem) => {
    if (!(problem instanceof Error) || problem.name !== PACKED_PICTURE_ERROR) throw problem;
    const article = target.closest('article');
    if (target.isConnected && article && !article.querySelector('[data-picture-problem]')) {
      const notice = document.createElement('p');
      notice.setAttribute('role', 'status');
      notice.setAttribute('data-picture-problem', '');
      notice.textContent = globalThis.pageParts?.isWhole ? PAGE_OPEN.damagedPicture : PAGE_OPEN.latePicture;
      article.prepend(notice);
    }
  });
}

const arrow = (direction: 'back' | 'forward', label: string) =>
  `<button type="button" class="book-${direction}" data-do="book-${direction}" title="${label}" aria-label="${label}">${svg('back', 22)}</button>`;

function shell(inGame: boolean) {
  return `<header class="book-bar">
 ${inGame ? `<button type="button" class="book-fold" data-do="book-fold" aria-controls="book-list">${svg('bookmark')}${words.contents}</button>` : `<a href="#contents" data-do="book-page" data-id="contents" class="book-name">${painted('reading')}<b>${words.game}</b> ${words.name}</a>`}
 <div>${arrow('back', words.back)}${arrow('forward', words.next)}<span class="book-chapter"></span>
 ${inGame ? `<button type="button" data-do="book-close" aria-label="${words.close}" title="${words.close}">${svg('close', 24)}</button>` : `<button type="button" class="book-print">${words.print}</button>`}</div></header>
 <aside id="book-list"><label>${painted('find')}<input type="search" aria-label="${words.search}" placeholder="${words.search}" autocomplete="off"></label>
 <nav aria-label="${words.contents}"></nav></aside><main tabindex="-1"><article></article></main>`;
}

function table(p: Page, rich: (s: string) => string) {
  if (!p.facts?.length) return '';
  return `<div class="book-facts"><table><tbody>${p.facts
    .map((row, index) => {
      const header = p.headings?.includes(index);
      return `<tr>${row
        .map((cell, i) => {
          const sign = cell.match(/^@(\w+) /);
          const value = sign ? painted(sign[1]) + rich(cell.slice(sign[0].length)) : rich(cell);
          return header
            ? `<th scope="col">${value}</th>`
            : i
              ? `<td>${value}</td>`
              : `<th scope="row">${value}</th>`;
        })
        .join('')}</tr>`;
    })
    .join('')}</tbody></table></div>`;
}

/** One reader. A file can keep a bookmark in its address. A town keeps its own history until Escape. */
export function readBook(root: HTMLElement, first: string, game?: GameDoor) {
  const pages = handbook(game?.rules);
  const search = indexOfPages(pages);
  const contents: Page = {
    id: 'contents',
    title: words.contents,
    chapter: words.name,
    intro: words.index,
    picture: words.cover,
  };
  const byId = new Map([contents, ...pages].map((p) => [p.id, p]));
  const chapters = new Map<string, Page[]>();
  for (const page of pages) {
    if (page.id === 'stuck') continue;
    if (!chapters.has(page.chapter)) chapters.set(page.chapter, []);
    chapters.get(page.chapter)!.push(page);
  }
  const groups = Array.from(chapters);
  for (const [chapter, list] of groups)
    if (
      ['Buildings', 'People', 'Goods', 'Ornaments', 'Land and water', 'Animals and transport'].includes(
        chapter,
      )
    )
      list.sort((a, b) => a.title.localeCompare(b.title, 'en'));
  const link = (id: string, label?: string) =>
    `<a href="#${id}" data-do="book-page" data-id="${id}">${asText(label ?? byId.get(id)!.title)}</a>`;
  const rich = (text: string) => asText(text).replace(links, (_, id, label) => link(id, label));
  root.innerHTML = shell(!!game);
  const input = root.querySelector('input')!;
  const nav = root.querySelector('nav')!;
  const main = root.querySelector('main')!;
  const article = root.querySelector('article')!;
  const back = root.querySelector<HTMLButtonElement>('.book-back')!;
  const forward = root.querySelector<HTMLButtonElement>('.book-forward')!;
  const path = [byId.has(first) ? first : contents.id];
  let at = 0;
  const aside = root.querySelector('aside')!;
  const toggle = root.querySelector<HTMLButtonElement>('.book-fold');
  function fold(closed = !aside.hidden) {
    if (!toggle) return;
    if (closed && aside.contains(document.activeElement)) toggle.focus({ preventScroll: true });
    aside.hidden = closed;
    root.classList.toggle('folded', closed);
    toggle.setAttribute('aria-expanded', String(!closed));
    if (!closed) nav.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' });
  }
  fold(first !== 'contents' && byId.has(first));
  let show: (() => void) | undefined;

  function list(focus = false) {
    const query = input.value.trim();
    const current = byId.get(path[at])!;
    if (query) {
      const results = search(query);
      nav.innerHTML =
        results
          .map((p) => link(p.id, p.title).replace('</a>', `<small>${asText(p.chapter)}</small></a>`))
          .join('') || `<p>${words.none}</p>`;
      nav.scrollTop = 0;
      return;
    }
    nav.innerHTML =
      link('contents') +
      link('stuck') +
      groups
        .map(
          ([
            name,
            group,
          ]) => `<details${name === current.chapter || (current === contents && group === groups[0][1]) ? ' open' : ''}>
 <summary>${asText(name)}</summary>${group.map((p) => link(p.id)).join('')}</details>`,
        )
        .join('');
    const selected = nav.querySelector<HTMLElement>(`[data-id="${current.id}"]`)!;
    selected.setAttribute('aria-current', 'page');
    if (focus) selected.scrollIntoView({ block: 'nearest' });
  }

  function render(focus = true) {
    const p = byId.get(path[at])!;
    input.value = '';
    back.disabled = at === 0;
    forward.disabled = at === path.length - 1;
    root.querySelector('.book-chapter')!.textContent = p.chapter;
    if (!game) document.title = `${p.title} · ${words.name} · ${words.game}`;
    show = game?.showFor(p.id);
    article.dataset.page = p.id;
    const calendar =
      p.id === 'fields'
        ? (['millet', 'beans'] as const)
            .map(
              (crop) =>
                `<div class="book-crop">${painted(crop)}<b>${CROP_NAMES[crop]}</b>${calendarHtml(monthsOfCrop(crop))}</div>`,
            )
            .join('')
        : '';
    const canvas = '<canvas aria-hidden="true"></canvas>';
    const houses = p.ladder
      ? `<div class="book-houses">${canvas}<div class="book-house-names">${p.ladder.map((step) => link(step.id, step.title)).join('')}</div></div>`
      : canvas;
    const drawing = p.scene
      ? `<figure class="book-scene">${houses}${calendar}<figcaption>${rich(p.caption!)}</figcaption></figure>`
      : '';
    const ladder =
      p.ladder
        ?.map(
          (step) =>
            `<section class="book-step"><div><img alt=""><h2>${link(step.id, step.title)}</h2><small>${step.capacity}</small></div>${table({ ...p, headings: [], facts: step.rows }, rich)}</section>`,
        )
        .join('') ?? '';
    article.innerHTML = `<header><div><h1>${asText(p.title)}</h1>${p.scope ? `<small class="book-scope">${asText(p.scope)}</small>` : ''}<p>${rich(p.intro)}</p>
 ${show ? `<button type="button" data-do="book-show">${painted('find')}${words.show}</button>` : ''}</div>${p.picture ? '<figure><img alt=""></figure>' : ''}</header>
 ${drawing}
 ${(p.paragraphs ?? []).map((s) => `<p>${rich(s)}</p>`).join('')}
 ${ladder}
 ${p === contents ? link('stuck') + groups.map(([name, group]) => `<details><summary>${asText(name)}</summary><div>${group.map((one) => link(one.id)).join('')}</div></details>`).join('') : ''}
 ${table(p, rich)}
 ${p.quote ? `<blockquote>“${asText(p.quote)}”${p.speaker ? `<cite>${asText(p.speaker)}</cite>` : ''}</blockquote>` : ''}
 ${p.tip ? `<section><h2>${words.tip}</h2><p>${rich(p.tip)}</p></section>` : ''}
 ${p.more?.length ? `<footer><h2>${words.more}</h2>${[...new Set(p.more)].map((id) => link(id)).join('')}</footer>` : ''}`;
    if (p.picture) {
      const img = article.querySelector('img')!;
      showArt(img, illustrate(img, p.picture));
    }
    if (p.scene) {
      const canvas = article.querySelector('canvas')!;
      showArt(canvas, drawScene(canvas, p.scene, p.ladder));
    }
    article.querySelectorAll<HTMLImageElement>('.book-step img').forEach((img, i) => {
      showArt(img, illustrate(img, p.ladder![i].picture));
    });
    // The new page may give the contents less height. Scroll to its link only after it fits.
    list(true);
    main.scrollTop = 0;
    if (focus) main.focus({ preventScroll: true });
  }
  function go(id: string) {
    if (!byId.has(id)) id = 'contents';
    if (path[at] !== id) {
      path.splice(++at, Infinity, id);
      if (!game) history.pushState({ at }, '', `#${id}`);
    }
    render();
  }
  function turn(step: number) {
    if (!path[at + step]) return;
    if (!game) return history.go(step);
    at += step;
    render();
  }

  input.oninput = () => list();
  input.onkeydown = (e) => {
    if (e.key === 'Enter' && !e.isComposing && !e.repeat && input.value.trim())
      nav.querySelector('a')?.click();
  };
  root.addEventListener('click', (e) => {
    const target = (e.target as Element).closest('a');
    if (target && (game || (!e.metaKey && !e.ctrlKey))) e.preventDefault();
  });
  const reader = { go, fold, back: () => turn(-1), forward: () => turn(1), show: () => show?.() };
  if (!game) {
    history.replaceState({ at }, '');
    window.onpopstate = ({ state }) => {
      if (state && path[state.at]) at = state.at;
      else {
        const id = location.hash.slice(1);
        path.splice(++at, Infinity, byId.has(id) ? id : 'contents');
        history.replaceState({ at }, '');
      }
      render();
    };
    root.addEventListener('click', (e) => {
      const target = (e.target as Element).closest<HTMLElement>('[data-id]');
      if (target && !e.metaKey && !e.ctrlKey) go(target.dataset.id!);
    });
    back.onclick = reader.back;
    forward.onclick = reader.forward;
    root.querySelector<HTMLButtonElement>('.book-print')!.onclick = () => window.print();
  }
  render(false);
  return reader;
}
