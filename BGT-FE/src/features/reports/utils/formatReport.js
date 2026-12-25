export function formatAverage(value) {
  return value === null || value === undefined ? '—' : Number(value).toFixed(1);
}

export function formatReportValue(value) {
  return value === null || value === undefined ? '—' : `${value} mg/dl`;
}
