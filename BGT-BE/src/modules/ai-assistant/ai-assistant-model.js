export function toConversation(row) {
  return {
    id: row.id,
    title: row.title,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    patientId: row.patient_id ?? null,
    patientName: row.patient_name ?? null,
  };
}

export function toAssistantMessage(row) {
  return {
    id: row.id,
    role: row.role,
    content: row.content,
    replyToId: row.in_reply_to ?? null,
    generationMode: row.generation_mode ?? null,
    metadata: row.metadata ?? {},
    createdAt: row.created_at,
  };
}
