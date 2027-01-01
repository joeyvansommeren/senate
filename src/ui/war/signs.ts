// The sign of a band for a panel: the shield of the picture, in its colour and with its mark. The name always stands beside it.
import { SIGNS } from '../../data/look';
import { largeMark } from '../../view/war/marks';

const drawn = new Map<number, string>();
export function signHtml(sign: number): string {
  let svg = drawn.get(sign);
  if (!svg) {
    const { colour, edge, mark } = SIGNS[sign % SIGNS.length];
    const { rows, fine } = largeMark(sign);
    // A fine sign may be larger, so that its thin lines stay lines.
    const [dot, left, top] = fine > 1 ? [0.56, 2.96, 3.96] : [1, 5, 6];
    const dots = rows.flatMap((row, y) =>
      [...row].flatMap((one, x) =>
        one === '#'
          ? `<rect x="${(left + x * dot).toFixed(2)}" y="${(top + y * dot).toFixed(2)}" width="${dot}" height="${dot}"/>`
          : [],
      ),
    );
    const sharp = fine > 1 ? 'auto' : 'crispEdges';
    svg = `<svg class="sign" viewBox="0 0 16 18" width="24" height="27" shape-rendering="${sharp}" aria-hidden="true"><ellipse cx="8" cy="9" rx="8" ry="9" fill="${edge}"/><ellipse cx="8" cy="9" rx="6.6" ry="7.6" fill="${colour}"/><g fill="${mark}">${dots.join('')}</g></svg>`;
    drawn.set(sign, svg);
  }
  return svg;
}
