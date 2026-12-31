import { expect, test } from 'bun:test';
import { VALLEY } from '../src/data/maps';
import { saveTown } from '../src/sim/save';
import { Town } from '../src/sim/town';
import { wireActions } from '../src/ui/dom';
import { commands } from '../src/ui/game';
import { isAway, letGo, lookAround, onlyHere, takeOver } from '../src/ui/oneWindow';
import { readSave } from '../src/ui/saves';

async function withWriterElsewhere(run: (requests: LockOptions[], give: () => void) => Promise<void>) {
  let give = () => {};
  const prior = ['window', 'localStorage', 'navigator', 'document'].map((key) => ({
    key,
    descriptor: Object.getOwnPropertyDescriptor(globalThis, key),
  }));
  const requests: LockOptions[] = [];
  const locks = {
    query: async () => ({ held: [{ name: 'senate-writer' }] }),
    async request(_name: string, options: LockOptions, claim: () => void) {
      requests.push(options);
      if (options.steal) return claim();
      await new Promise<void>((resolve, reject) => {
        give = () => resolve(claim());
        options.signal!.addEventListener('abort', () => reject(options.signal!.reason), { once: true });
      });
    },
  };
  const items = new Map<string, string>();
  const storage = {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => items.set(key, value),
    removeItem: (key: string) => items.delete(key),
  };
  try {
    Object.defineProperties(globalThis, {
      window: { configurable: true, value: new EventTarget() },
      localStorage: { configurable: true, value: storage },
      navigator: { configurable: true, value: { locks } },
    });
    await lookAround(false);
    await run(requests, () => give());
  } finally {
    letGo();
    for (const { key, descriptor } of prior) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else Reflect.deleteProperty(globalThis, key);
    }
  }
}

test('leaving a town while Play here waits cannot take the other window’s lock later', async () => {
  await withWriterElsewhere(async (requests) => {
    const waiting = takeOver();
    expect(isAway()).toBe(true);
    letGo();
    expect(await waiting).toBe(false);
    expect(isAway()).toBe(false);
    expect(requests.map((o) => !!o.steal)).toEqual([false]);
  });
});

test('two clicks on Found while the other window saves begin just one town', async () => {
  await withWriterElsewhere(async (_, give) => {
    const towns: string[] = [];
    onlyHere(() => towns.push('first'));
    onlyHere(() => towns.push('second'));
    await Bun.sleep(0);
    const before = towns.slice();
    give();
    await Bun.sleep(0);
    expect(before).toEqual([]);
    expect(towns).toEqual(['second']);
  });
});

test('Escape from the founding sheet cancels a late start on that land', async () => {
  await withWriterElsewhere(async (_, give) => {
    const button = { isConnected: true };
    let towns = 0;
    onlyHere(() => towns++, button);
    button.isConnected = false;
    give();
    await Bun.sleep(0);
    expect(towns).toBe(0);
    expect(isAway()).toBe(true);
  });
});

test('Escape from Found cannot take a sleeping window’s lock after the timeout', async () => {
  await withWriterElsewhere(async (requests) => {
    const button = { isConnected: true };
    let towns = 0;
    onlyHere(() => towns++, button);
    button.isConnected = false;
    await Bun.sleep(2600);
    expect(towns).toBe(0);
    expect(requests.map((o) => !!o.steal)).toEqual([false]);
    expect(isAway()).toBe(true);
  });
});

test('a late rename cannot write after leaving the row or close the next name field', async () => {
  await withWriterElsewhere(async (_, give) => {
    const first = 'free-arretium-open';
    const next = 'free-arretium-open.second';
    for (const name of [first, next]) localStorage.setItem(`senate-save-${name}`, saveTown(new Town(VALLEY)));
    let field: unknown;
    const page = Object.assign(new EventTarget(), {
      closest: () => field,
      getElementById: () => null,
      querySelector: () => null,
    });
    Object.defineProperty(globalThis, 'document', { configurable: true, value: page });
    await import('../src/ui/italyPage');
    const refresh = commands.refresh;
    commands.refresh = () => {};
    try {
      wireActions(
        () => {},
        (_name, _element, run) => run(),
      );
      const act = (action: string, save: string, value?: string) => {
        field = { isConnected: true, dataset: { do: action, change: action, save }, value };
        page.dispatchEvent(new Event(value === undefined ? 'click' : 'input'));
      };
      act('write-name', first);
      act('town-name', first, 'Old choice');
      act('give-name', first);
      act('pick-town', next);
      act('write-name', next);
      act('town-name', next, 'New choice');
      give();
      await Bun.sleep(0);
      expect(readSave(first)!.state.freePlay!.names).toBeUndefined();
      act('give-name', next);
      act('give-name', next);
      give();
      await Bun.sleep(0);
      expect(readSave(next)!.state.freePlay!.names?.town).toBe('New choice');
    } finally {
      commands.refresh = refresh;
    }
  });
});
