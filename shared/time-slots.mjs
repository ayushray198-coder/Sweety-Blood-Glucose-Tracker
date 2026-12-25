export const TIME_SLOTS = Object.freeze([
  Object.freeze({ value: 'MORNING_FASTING', label: 'Morning (fasting)', order: 1 }),
  Object.freeze({ value: 'AFTER_BREAKFAST', label: 'After breakfast', order: 2 }),
  Object.freeze({ value: 'AFTER_LUNCH', label: 'After lunch', order: 3 }),
  Object.freeze({ value: 'AFTER_DINNER', label: 'After dinner', order: 4 }),
]);

export const TIME_SLOT_VALUES = Object.freeze(TIME_SLOTS.map(({ value }) => value));
