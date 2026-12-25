import { TIME_SLOTS, TIME_SLOT_VALUES } from '../../../shared/time-slots.mjs';

export { TIME_SLOTS, TIME_SLOT_VALUES };

export function getTimeSlotLabel(value) {
  return TIME_SLOTS.find((slot) => slot.value === value)?.label ?? value;
}
