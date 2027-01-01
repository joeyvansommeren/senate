import { expect, test } from 'bun:test';
import { resolve } from 'node:path';
import {
  isArrowFunction,
  isCallExpression,
  isClassDeclaration,
  isConditionalExpression,
  isFunctionDeclaration,
  isFunctionExpression,
  isIdentifier,
  isMethodDeclaration,
  isObjectLiteralExpression,
  isPropertyAccessExpression,
  isPropertyDeclaration,
  isStringLiteral,
  isTemplateLiteralToken,
  isVariableStatement,
  type Node,
  SyntaxKind,
} from 'typescript/ast';
import { API } from 'typescript/async';
import { PANEL_ACTIONS } from '../tools/random-panels';

// Find calls rather than words in comments, and registrations rather than only buttons that happened to be visible.
// Non-actions are deliberately named here. A new public method is a command until somebody checks it.
const queries = ['bld', 'listOf', 'month', 'isFixed', 'familiesInUndo', 'isLate', 'backFor'];
// Taking down a building uses refundAfterRelief. The clock calls clearUndo after relief,
// and settleRemovals when a flood or its bill makes a removal final. settleGrowth when the first stage of a giant ends. leaveAltar belongs to the opening of a great temple.
const internal = [
  'act',
  'remember',
  'settle',
  'rebuild',
  'forgetBuilding',
  'refundAfterRelief',
  'clearUndo',
  'settleRemovals',
  'settleGrowth',
  'leaveAltar',
];

async function scan(api: API, path: string, look: (node: Node) => void, functions?: string[]) {
  const file = resolve(import.meta.dir, '..', path);
  await using parsed = await api.createSourceFile(file, await Bun.file(file).text());
  function visit(node: Node) {
    look(node);
    node.forEachChild(visit);
  }
  if (!functions) return visit(parsed.sourceFile);
  for (const node of parsed.sourceFile.statements)
    if (isFunctionDeclaration(node) && node.name && functions.includes(node.name.text)) visit(node);
}

function checkActions(label: string, names: Set<string>, played: string[]) {
  const missing = [...names].filter((name) => !played.includes(name));
  if (missing.length) throw Error(`Random player has no step for ${label}: ${missing.join(', ')}`);
}

test('every public Town command has a call in the random player', async () => {
  await using api = new API();
  const commands = new Set<string>();
  const played: string[] = [];
  await scan(api, 'src/sim/town.ts', (node) => {
    if (!isClassDeclaration(node) || node.name?.text !== 'Town') return;
    for (const member of node.members) {
      if (
        !isMethodDeclaration(member) &&
        !(
          isPropertyDeclaration(member) &&
          member.initializer &&
          (isArrowFunction(member.initializer) || isFunctionExpression(member.initializer))
        )
      )
        continue;
      if (
        member.modifiers?.some(
          (m) => m.kind === SyntaxKind.PrivateKeyword || m.kind === SyntaxKind.ProtectedKeyword,
        )
      )
        continue;
      if (isIdentifier(member.name) || isStringLiteral(member.name)) commands.add(member.name.text);
    }
  });
  for (const name of [...queries, ...internal]) commands.delete(name);
  function playedByTown(node: Node) {
    if (!isCallExpression(node) || !isPropertyAccessExpression(node.expression)) return;
    const { expression, name } = node.expression;
    if (isIdentifier(expression) && expression.text === 't') played.push(name.text);
  }
  // Placing a building to prepare a save is no substitute for choosing that tool during play.
  await scan(api, 'tools/random-player.ts', playedByTown, ['randomPlayer', 'checkBack']);
  await scan(api, 'tools/random-openings.ts', playedByTown, ['storyChoices']);
  expect(commands.has('setOrder')).toBe(true);
  checkActions('Town', commands, played);
});

/** The players with a law of their own: they play the land, the pits, the visits and the war, and the large one plays the rest. */
const PLAYERS = [
  'tools/random-player.ts',
  'tools/random-openings.ts',
  'tools/grove-law.ts',
  'tools/pit-moves.ts',
  'test/visit-law.test.ts',
  // Walls stand only in a town that knows raids, and its player has all laws too.
  'test/war/war-town.ts',
];
test('every act of the rules that a panel uses has a call in the random player', async () => {
  await using api = new API();
  const root = resolve(import.meta.dir, '..');
  /** Only a name that the file brings in from the rules. The same word in a list of texts is something else. */
  const broughtIn = async (path: string) => {
    const text = await Bun.file(resolve(root, path)).text();
    return [...text.matchAll(/import \{([^}]*)\} from '[^']*\/sim\/[^']*'/g)].flatMap(([, names]) =>
      names.split(',').map((name) => name.trim().split(' as ')[0]),
    );
  };
  const inPanels = new Set<string>();
  for (const file of new Bun.Glob('src/ui/**/*.ts').scanSync(root))
    for (const name of await broughtIn(file)) inPanels.add(name);
  const acts = new Set<string>();
  for (const file of new Bun.Glob('src/sim/**/*.ts').scanSync(root)) {
    await using parsed = await api.createSourceFile(
      resolve(root, file),
      await Bun.file(resolve(root, file)).text(),
    );
    /** Each function that the file gives to others, with its name. */
    for (const node of parsed.sourceFile.statements) {
      if (!isFunctionDeclaration(node) && !isVariableStatement(node)) continue;
      if (!node.modifiers?.some((m) => m.kind === SyntaxKind.ExportKeyword)) continue;
      const own = isFunctionDeclaration(node)
        ? [[node.name?.text, node] as const]
        : node.declarationList.declarations.map(
            (one) => [isIdentifier(one.name) ? one.name.text : undefined, one] as const,
          );
      for (const [name, body] of own) {
        let isAct = false;
        const look = (part: Node) => {
          if (
            isCallExpression(part) &&
            isPropertyAccessExpression(part.expression) &&
            isIdentifier(part.expression.expression) &&
            part.expression.expression.text === 't' &&
            ['act', 'remember'].includes(part.expression.name.text)
          )
            isAct = true;
          part.forEachChild(look);
        };
        look(body);
        if (isAct && name && inPanels.has(name)) acts.add(name);
      }
    }
  }
  // A player must use it: a name that is only brought in does nothing.
  const played: string[] = [];
  for (const path of PLAYERS)
    await scan(api, path, (node) => {
      if (isCallExpression(node) && isIdentifier(node.expression)) played.push(node.expression.text);
      // "const say = isLamp ? lightLamp : callNeighbours", and then say(t).
      if (isConditionalExpression(node))
        for (const one of [node.whenTrue, node.whenFalse]) if (isIdentifier(one)) played.push(one.text);
    });
  expect(acts.size).toBeGreaterThan(20);
  checkActions('the rules', acts, played);
});

test('each panel action is a step the page player can choose', async () => {
  await using api = new API();
  const actions = new Set<string>();
  const controls = new Set<string>();
  function buttons(text: string) {
    for (const match of text.matchAll(/data-(?:do|change)=["']([\w-]+)["']/g)) controls.add(match[1]);
  }
  buttons(await Bun.file(resolve(import.meta.dir, '../index.html')).text());
  for (const file of new Bun.Glob('src/ui/**/*.ts').scanSync(resolve(import.meta.dir, '..'))) {
    await scan(api, file, (node) => {
      if (isStringLiteral(node) || isTemplateLiteralToken(node)) buttons(node.text);
      if (!isCallExpression(node) || !isIdentifier(node.expression) || node.expression.text !== 'onAction')
        return;
      const list = node.arguments[0];
      if (!isObjectLiteralExpression(list)) throw Error(`Cannot check onAction in ${file}`);
      for (const action of list.properties) {
        const name = 'name' in action ? action.name : undefined;
        if (!name || !(isIdentifier(name) || isStringLiteral(name)))
          throw Error(`Cannot check a panel action in ${file}`);
        actions.add(name.text);
      }
    });
  }
  checkActions('panel', actions, PANEL_ACTIONS);
  checkActions('button', controls, PANEL_ACTIONS);
  expect([...actions].sort()).toEqual([...PANEL_ACTIONS].sort());
});
