// The recorded run, answered call by call. The product's build asks the backend for one level at
// a time: first-order consequences, then the children of each parent, then an action for a few
// cards. Each answer here is what the backend sent for that same call when the run was recorded.
import build from '../../../../../data/demos/futurescaper-agents-build.json';
import balance from '../../../../../data/demos/futurescaper-agents-balance.json';

type Card = { id: string; order: number; parentIds: string[]; category: string; nodeType?: string };

const built = build.consequences as Card[];
const balanced = balance.consequences as Card[];
const isAction = (c: Card) => c.nodeType === 'action';

/** The scenario and settings the run was recorded with. */
export const scenario = { input: build.input, generationConfig: build.generationConfig };

/** The finished build, for a visitor who asked for less motion: the map appears whole. */
export const finished = { input: build.input, consequences: build.consequences };

/** POST /generate: the first-order consequences. */
export function firstOrder(count?: number) {
  const cards = built.filter((c) => c.order === 1 && !isAction(c));
  return { order: 1, consequences: cards.slice(0, count ?? cards.length) };
}

/** POST /expand during the build: the recorded children of one parent. */
export function childrenOf(parentId: string, count: number) {
  const cards = built.filter((c) => c.parentIds[0] === parentId && !isAction(c)).slice(0, count);
  return { order: cards[0]?.order ?? 0, parent_id: parentId, consequences: cards };
}

/** POST /expand from Balance: the recorded cards for one dimension under one parent. Empty for a dimension the recording did not balance. */
export function balanceFor(parentId: string, dimension: string, count: number) {
  const cards = balanced.filter((c) => c.parentIds[0] === parentId && c.category === dimension).slice(0, count);
  return { order: cards[0]?.order ?? 0, parent_id: parentId, consequences: cards };
}

/** POST /ideas: the recorded action for one card, if the run made one. */
export function actionsFor(targetId: string, count: number) {
  const ideas = built.filter((c) => c.parentIds[0] === targetId && isAction(c)).slice(0, count);
  return { target_id: targetId, ideas };
}
