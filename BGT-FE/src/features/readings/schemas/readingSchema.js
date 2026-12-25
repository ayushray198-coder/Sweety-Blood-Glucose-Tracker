export function validateGlucoseInput(value) {
  if (!value.trim()) return 'Please enter a glucose value.';
  const glucoseValue = Number(value);
  if (!Number.isInteger(glucoseValue) || glucoseValue < 40 || glucoseValue > 600) {
    return 'Value must be between 40 and 600 mg/dl.';
  }
  return null;
}

export function isFutureReadingDate(readingDate, today) {
  return Boolean(readingDate && readingDate > today);
}
