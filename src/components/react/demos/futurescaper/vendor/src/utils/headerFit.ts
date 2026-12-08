export interface FitState {
  compact: boolean;
  /** Row width the tools needed at full size, measured the last time they overflowed. */
  needed: number;
}

/** Next compact state from the header row's width (`available`) and its content width (`content`). */
export function fitTools(state: FitState, m: { available: number; content: number }): FitState {
  if (!state.compact) {
    return m.content > m.available ? { compact: true, needed: m.content } : state;
  }
  return m.available >= state.needed ? { compact: false, needed: state.needed } : state;
}
