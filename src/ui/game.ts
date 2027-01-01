// What all panels share: the open town, the picture, the tool in the hand and the speed.
import { box } from '../blackbox/box';
import type { CrossingKind } from '../data/crossings';
import type { SpringOffer } from '../sim/aqueduct';
import type { CrossingDrag } from '../sim/crossingDrag';
import type { CrossingOffer } from '../sim/crossings';
import type { DitchPreview } from '../sim/ditches';
import type { Town } from '../sim/town';
import type { Need, ToolName } from '../sim/types';
import type { MapPoint } from '../view/camera';
import { type Lens, View } from '../view/view';
import { $, setHidden } from './dom';

/** "field" is the brush for the crops. */
export type Tool = 'hand' | 'copy' | 'district' | 'field' | ToolName;

/** What the mouse does while its button is down. */
export interface Drag {
  /** "design" draws a garden or a line, "rows" places one piece on each tile. */
  kind:
    | 'pan'
    | 'street'
    | 'round'
    | 'plots'
    | 'remove'
    | 'design'
    | 'rows'
    | 'block'
    | 'district'
    | 'ditch'
    | 'wall'
    | 'field';
  erase?: boolean;
  /** The mouse or finger that it belongs to. */
  pointer: number;
  /** The tile where it began. -1 = outside the map. */
  from: number;
  /** The same place, finer than a tile. */
  start?: MapPoint;
  /** Where the pointer began, on the screen. */
  x: number;
  y: number;
  moved: boolean;
  /** Where the pointer was when the map last moved with it. The wheel and a turn move the map too, in between. */
  lastX: number;
  lastY: number;
  rightButton: boolean;
  /** A street: it goes along x first. Undefined while the player has not shown it. */
  alongX?: boolean;
  /** The tiles of a round so far. */
  walk?: number[];
  /** Remove that began on a tree or a rock clears only those, and one that began on a street leaves the wood alone. */
  onlyWild?: boolean;
  /** Remove that began on a garden wall takes only walls, and never the homes behind them. */
  onlyWalls?: boolean;
  /** Remove that began on a field takes only fields, and one that began beside it leaves them alone. */
  onlyFields?: boolean;
  /** Tiles that asked for a plot already. */
  asked?: Set<number>;
}

/** The crossing that the player draws. It waits for his click after he let go on the other bank: then it is pinned. */
export interface CrossingDraft extends CrossingDrag {
  offers: CrossingOffer[];
  kind: CrossingKind;
  isPinned: boolean;
}

/** The tower in the hand and its springs. After a click the card waits for the choice of a spring: then it is pinned. */
export interface AqueductDraft {
  x: number;
  y: number;
  offers: SpringOffer[];
  /** The tile of the chosen spring. */
  spring: number;
  isPinned: boolean;
}

/** The ditch that the player draws. If it dries a marsh, the card waits for his answer: then it is pinned. */
export interface DitchDraft {
  drawn: number[];
  plan: DitchPreview;
  isPinned: boolean;
}

/** "hover" has this value when the tile under the pointer must be looked at again. */
export const LOOK_AGAIN = -2;

export const game = {
  view: new View(),
  town: undefined as unknown as Town, // main.ts opens a town before anything else reads it
  tool: 'hand' as Tool,
  /** The tool of the last building or street. Copy takes it again. */
  lastBuilt: undefined as Tool | undefined,
  /** 0 = pause, else 1, 2 or 4, and 10 in free play. */
  speed: 1,
  /** Grows when the marks on the map must be drawn again. */
  marksRevision: 0,
  drag: null as Drag | null,
  /** While this finger moves the small map, a second one must not start building on the large map. */
  smallPointer: undefined as number | undefined,
  crossing: null as CrossingDraft | null,
  aqueduct: null as AqueductDraft | null,
  ditch: null as DitchDraft | null,
  /** The tile under the pointer. */
  hover: LOOK_AGAIN,
  /** The building with goods that got its first click with Remove. The second one removes it. */
  asksToRemove: 0,
  /** The id of the round that the next hand-drawn line replaces. */
  redraw: null as number | null,
};

/** What several panels ask from others. main.ts fills this in, so that the files do not import in a circle. */
export const commands = {} as {
  closeFind(): void;
  setTool(tool: Tool): void;
  setSpeed(speed: number): void;
  /** Back to the start: the first side, the first size, the gate. */
  firstView(): void;
  /** After the opening card. */
  goToStart(): void;
  /** Opens this plan with signs above only these homes, and closes the ledger. */
  showPlan(lens: Lens, asked: { ids: number[]; need: Need }): void;
  /** The names of all springs, as soon as somebody holds the tower of an aqueduct. */
  markSprings(): void;
  /** The tool in the hand changed: what it shows at the pointer is new, also in the middle of a drag. */
  lookNow(): void;
  /** Back to the title. Nothing is saved. */
  toTitle(): void;
  /** Goes on with the town that lies in this place. */
  openPlace(name: string): void;
  /** All panels show the town as it is now, without waiting for the next refresh. */
  refresh(): void;
};

export function redrawMarks() {
  game.marksRevision++;
}
export function lookAgain() {
  game.marksRevision++;
  game.hover = LOOK_AGAIN;
}
/** The card goes away, and the keyboard goes back to the page. */
export function hideCard() {
  setHidden($('crossing'), true);
}
/** The mouse lets go of everything, and what it showed goes away. Nothing is built or removed. */
export function dropDrag() {
  game.town?.endStroke();
  game.drag = null;
  game.crossing = null;
  game.aqueduct = null;
  game.ditch = null;
  hideCard();
  game.asksToRemove = 0;
  game.view.hints = {};
  $('tip').hidden = true;
  lookAgain();
}

// ---------- the memory of the browser ----------
const PREFIX = 'senate-';
export const storage = {
  get(key: string) {
    try {
      return localStorage.getItem(PREFIX + key);
    } catch (error) {
      box.problem('storage', error);
      return null;
    }
  },
  /** The same, but undefined if the browser does not let us look: that is not an empty place. */
  look(key: string): string | null | undefined {
    try {
      return localStorage.getItem(PREFIX + key);
    } catch (error) {
      box.problem('storage', error);
      return undefined;
    }
  },
  /** False if the browser is full or keeps nothing. The game also works without saves. */
  set(key: string, value: string): boolean {
    try {
      localStorage.setItem(PREFIX + key, value);
      return true;
    } catch (error) {
      box.problem('storage', error);
      if (box.makeRoom()) {
        try {
          localStorage.setItem(PREFIX + key, value);
          return true;
        } catch (again) {
          box.problem('storage', again);
        }
      }
      return false;
    }
  },
  remove(key: string) {
    try {
      localStorage.removeItem(PREFIX + key);
    } catch (error) {
      box.problem('storage', error);
    }
  },
  /** All keys that begin like this. */
  keys(start: string): string[] {
    return this.list(start) ?? [];
  },
  /** Before throwing anything away, distinguish an empty list from a browser that refused it. */
  list(start: string): string[] | undefined {
    try {
      return Object.keys(localStorage)
        .filter((key) => key.startsWith(PREFIX + start))
        .map((key) => key.slice(PREFIX.length))
        .sort();
    } catch (error) {
      box.problem('storage', error);
      return undefined;
    }
  },
  /** Undefined if there is nothing or if it cannot be read. */
  getJson<T>(key: string): T | undefined {
    try {
      return JSON.parse(this.get(key) ?? 'null') ?? undefined;
    } catch (error) {
      box.problem('storage', error);
      return undefined;
    }
  },
};
