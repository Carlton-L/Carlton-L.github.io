import type { GenerationParams, Sentiment } from '../../types';

/** `fork` is a new draft before the user picks Generate or Write. */
export type DraftMode = 'fork' | 'generate' | 'edit';

/** State of an unsaved draft node. */
export interface DraftState {
  mode: DraftMode;
  /** Generation picker selections. Kept when the mode switches. */
  params: GenerationParams;
  /** True once a generation has produced content. */
  generated?: boolean;
  /** Text of the last generation, to tell an edited draft from one saved as generated. */
  generatedText?: string;
  /** Set when a pinned sentiment couldn't be met after the auto-retry. */
  sentimentMismatch?: Sentiment | null;
  /** AI detail level for this draft's generation. Unset means the map's default. */
  verbosity?: 'concise' | 'detailed';
}
