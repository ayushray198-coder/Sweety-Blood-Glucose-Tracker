export function toReading(row) {
  if (!row) return null;
  return {
    id: row.id,
    userId: row.user_id,
    readingDate: row.reading_date,
    timeSlot: row.time_slot,
    glucoseValue: Number(row.glucose_value),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
