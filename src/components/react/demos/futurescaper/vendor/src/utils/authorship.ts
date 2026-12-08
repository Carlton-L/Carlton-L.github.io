import type { ByUser, Consequence } from '../types';

/**
 * Authorship of a draft card when it is saved. A draft the user wrote is 'written'. A generated draft is 'edited'
 * when its text differs from what the AI returned, and undefined (AI-written) when it doesn't.
 */
export function byUserOnCommit(
  draft: { generated?: boolean; generatedText?: string } | undefined,
  finalText: string,
): ByUser | undefined {
  if (!draft?.generated) return 'written';
  return finalText.trim() === (draft.generatedText ?? '').trim() ? undefined : 'edited';
}

/**
 * Authorship of a saved card after an edit. Changing the text of an AI-written card makes it 'edited'.
 * A card the user wrote stays 'written'. Edits that leave the text alone change nothing.
 */
export function byUserAfterEdit(card: Pick<Consequence, 'text' | 'byUser'>, nextText: string | undefined): ByUser | undefined {
  if (nextText === undefined || nextText.trim() === card.text.trim()) return card.byUser;
  return card.byUser === 'written' ? 'written' : 'edited';
}

/**
 * Authorship field for a pre-flight seed kept as a first-order card. `suggestedText` is the AI's text for the seed,
 * or undefined when the user added the seed. Spread the result into the card.
 */
export function seedByUser(suggestedText: string | undefined, finalText: string): { byUser?: ByUser } {
  if (suggestedText === undefined) return { byUser: 'written' };
  return suggestedText.trim() === finalText.trim() ? {} : { byUser: 'edited' };
}

/** True when the AI wrote the card's text and no person has written or edited it. Drafts and empty cards are false. */
export function isAiWritten(c: Pick<Consequence, 'byUser' | 'draft' | 'text'>): boolean {
  return !c.byUser && !c.draft && c.text.trim() !== '';
}
