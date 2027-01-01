export const ORDER_TITLE_ID = "draft-order-title";
export const START_TITLE_ID = "draft-start-title";
export const TURN_LINE_ID = "draft-turn";
/** The button that opens the list of names. */
export const PICK_BUTTON_ID = "draft-pick-name";
export const CORRECTION_BACK_ID = "draft-correction-back";
export const CORRECTION_SAVE_ID = "draft-correction-save";
export const correctButtonId = (turn: number) => `draft-correct-${turn}`;
export const CAPTAIN_LINE_ID = "draft-captain";
export const captainButtonId = (turn: number) => `draft-captain-${turn}`;
export const EXTRA_ROUND_TITLE_ID = "extra-round-title";
export const DEATH_RECORD_ID = "death-record";
export const DEATH_SAVE_ID = "death-record-save";
export const deathUndoId = (turn: number) => `death-undo-${turn}`;
export const UNLISTED_RECORD_ID = "unlisted-record";
export const UNLISTED_SAVE_ID = "unlisted-record-save";
