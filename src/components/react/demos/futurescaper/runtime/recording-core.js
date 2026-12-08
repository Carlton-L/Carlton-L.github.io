// The recorded run, answered call by call. The product's build asks the backend for one level at
// a time: first-order consequences, then the children of each parent, then an action for a few
// cards. Each answer here is what the backend sent for that same call when the run was recorded.
// Plain functions over the two fixtures, so tests/unit/futurescaper-recording.test.mjs can run them.

const isAction = (c) => c.nodeType === 'action';

/**
 * @param {{ input: object, generationConfig: object, consequences: object[] }} build
 * @param {{ consequences: object[] }} balance
 */
export function makeRecording(build, balance) {
  const built = build.consequences;
  const balanced = balance.consequences;
  return {
    /** The scenario and settings the run was recorded with. */
    scenario: { input: build.input, generationConfig: build.generationConfig },

    /** The finished build, for a visitor who asked for less motion: the map appears whole. */
    finished: { input: build.input, consequences: built },

    /** POST /generate: the first-order consequences. */
    firstOrder(count) {
      const cards = built.filter((c) => c.order === 1 && !isAction(c));
      return { order: 1, consequences: cards.slice(0, count ?? cards.length) };
    },

    /** POST /expand during the build: the recorded children of one parent. */
    childrenOf(parentId, count) {
      const cards = built.filter((c) => c.parentIds[0] === parentId && !isAction(c)).slice(0, count);
      return { order: cards[0]?.order ?? 0, parent_id: parentId, consequences: cards };
    },

    /** POST /expand from Balance: the recorded cards for one dimension under one parent. Empty for a dimension the recording did not balance. */
    balanceFor(parentId, dimension, count) {
      const cards = balanced.filter((c) => c.parentIds[0] === parentId && c.category === dimension).slice(0, count);
      return { order: cards[0]?.order ?? 0, parent_id: parentId, consequences: cards };
    },

    /** POST /ideas: the recorded action for one card, if the run made one. */
    actionsFor(targetId, count) {
      const ideas = built.filter((c) => c.parentIds[0] === targetId && isAction(c)).slice(0, count);
      return { target_id: targetId, ideas };
    },
  };
}
