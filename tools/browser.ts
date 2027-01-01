// The hidden browser of the tools, and the built game that they open in it.
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { resolve } from 'node:path';
import { chromium } from 'playwright-core';

export const GAME_PAGE = `file://${resolve(import.meta.dir, '../dist/index.html')}`;

export async function openBrowser() {
  const cache = `${homedir()}/Library/Caches/ms-playwright`;
  // A clean Mac has no such folder yet, and Linux keeps it elsewhere. To look into it would throw before the advice below.
  const shells = existsSync(cache)
    ? [...new Bun.Glob('chromium_headless_shell-*/*/chrome-headless-shell').scanSync(cache)].sort()
    : [];
  const args = ['--allow-file-access-from-files'];
  // Playwright knows its own place on Linux and Windows. Only a Mac draws with Metal.
  const executablePath = shells.length ? `${cache}/${shells.at(-1)}` : undefined;
  if (executablePath && existsSync(executablePath))
    return chromium.launch({ executablePath, args: ['--use-angle=metal', ...args] });
  return chromium.launch({ args }).catch((problem) => {
    throw new Error('No hidden Chromium found. Run: bunx playwright install chromium-headless-shell', {
      cause: problem,
    });
  });
}
