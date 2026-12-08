/** Validated, history-entry-local return context; separate from new-hymn insertion. */
export type HymnReturnContext = {
  returnToMassId?: number;
  returnToSelectionId?: number;
  returnScrollY?: number;
};
export function hymnReturnContext(value: unknown): HymnReturnContext {
  if (!value || typeof value !== 'object') return {};
  const state = value as Record<string, unknown>;
  const id = state.returnToMassId;
  if (typeof id !== 'number' || !Number.isSafeInteger(id) || id <= 0) return {};
  return {
    returnToMassId: id,
    ...(typeof state.returnToSelectionId === 'number' &&
    Number.isSafeInteger(state.returnToSelectionId) &&
    state.returnToSelectionId > 0
      ? { returnToSelectionId: state.returnToSelectionId }
      : {}),
    ...(typeof state.returnScrollY === 'number' &&
    Number.isFinite(state.returnScrollY) &&
    state.returnScrollY >= 0
      ? { returnScrollY: state.returnScrollY }
      : {}),
  };
}
