import { postgres } from '../../database/postgres.js';
import { toAssistantMessage, toConversation } from './ai-assistant-model.js';

const conversationProjection = `c.id, c.title, c.created_at, c.updated_at,
  a.patient_id, p.name AS patient_name`;

export async function createConversation({ userId, assignmentId = null, title = 'New conversation' }, database = postgres) {
  const result = await database.query(
    `INSERT INTO ai_conversations (user_id, assignment_id, title)
     VALUES ($1, $2, $3)
     RETURNING id, title, created_at, updated_at`,
    [userId, assignmentId, title],
  );
  return toConversation(result.rows[0]);
}

export async function listConversations(userId, database = postgres) {
  const result = await database.query(
    `SELECT ${conversationProjection}
       FROM ai_conversations c
       LEFT JOIN doctor_patient_assignments a
         ON a.id = c.assignment_id AND a.doctor_id = c.user_id
       LEFT JOIN users p ON p.id = a.patient_id AND p.role = 'PATIENT'
      WHERE c.user_id = $1
      ORDER BY c.updated_at DESC, c.id DESC
      LIMIT 100`,
    [userId],
  );
  return result.rows.map(toConversation);
}

export async function findConversation(userId, conversationId, database = postgres) {
  const result = await database.query(
    `SELECT ${conversationProjection}, c.assignment_id
       FROM ai_conversations c
       LEFT JOIN doctor_patient_assignments a
         ON a.id = c.assignment_id AND a.doctor_id = c.user_id
       LEFT JOIN users p ON p.id = a.patient_id AND p.role = 'PATIENT'
      WHERE c.user_id = $1 AND c.id = $2`,
    [userId, conversationId],
  );
  const row = result.rows[0];
  if (!row) return null;
  return { ...toConversation(row), assignmentId: row.assignment_id ?? null };
}

export async function listMessages(userId, conversationId, database = postgres) {
  const result = await database.query(
    `SELECT m.id, m.role, m.content, m.in_reply_to, m.generation_mode, m.metadata, m.created_at
       FROM ai_messages m
       JOIN ai_conversations c ON c.id = m.conversation_id AND c.user_id = $1
      WHERE m.conversation_id = $2
      ORDER BY m.created_at ASC, m.id ASC`,
    [userId, conversationId],
  );
  return result.rows.map(toAssistantMessage);
}

export async function findMessage(userId, conversationId, messageId, database = postgres) {
  const result = await database.query(
    `SELECT m.id, m.role, m.content, m.created_at
       FROM ai_messages m
       JOIN ai_conversations c ON c.id = m.conversation_id AND c.user_id = $1
      WHERE m.conversation_id = $2 AND m.id = $3`,
    [userId, conversationId, messageId],
  );
  return result.rows[0] ?? null;
}

export async function createUserMessage({ conversationId, content, clientRequestId }, database = postgres) {
  const inserted = await database.query(
    `INSERT INTO ai_messages (conversation_id, role, content, client_request_id, metadata)
     VALUES ($1, 'USER', $2, $3, jsonb_build_object('processingStartedAt', NOW()))
     ON CONFLICT DO NOTHING
     RETURNING id, role, content, metadata, created_at`,
    [conversationId, content, clientRequestId],
  );
  if (inserted.rowCount > 0) {
    const userMessage = toAssistantMessage(inserted.rows[0]);
    return { created: true, userMessage, assistantMessage: null };
  }

  const existing = await database.query(
    `SELECT u.id, u.role, u.content, u.metadata, u.created_at,
            a.id AS assistant_id, a.role AS assistant_role, a.content AS assistant_content,
            a.in_reply_to AS assistant_reply_to, a.generation_mode AS assistant_generation_mode, a.metadata AS assistant_metadata,
            a.created_at AS assistant_created_at
       FROM ai_messages u
       LEFT JOIN ai_messages a ON a.in_reply_to = u.id
      WHERE u.conversation_id = $1 AND u.role = 'USER' AND u.client_request_id = $2`,
    [conversationId, clientRequestId],
  );
  const row = existing.rows[0];
  if (!row) return { created: false, userMessage: null, assistantMessage: null };
  return {
    created: false,
    userMessage: toAssistantMessage(row),
    assistantMessage: row.assistant_id ? toAssistantMessage({
      id: row.assistant_id,
      role: row.assistant_role,
      content: row.assistant_content,
      in_reply_to: row.assistant_reply_to,
      generation_mode: row.assistant_generation_mode,
      metadata: row.assistant_metadata,
      created_at: row.assistant_created_at,
    }) : null,
  };
}

export async function markUserMessageProcessing(userId, conversationId, userMessageId, database = postgres) {
  await database.query(
    `UPDATE ai_messages m
        SET metadata = jsonb_build_object('processingStartedAt', NOW())
       FROM ai_conversations c
      WHERE m.conversation_id = c.id AND c.user_id = $1
        AND m.conversation_id = $2 AND m.id = $3 AND m.role = 'USER'`,
    [userId, conversationId, userMessageId],
  );
}

export async function markUserMessageFailed(userId, conversationId, userMessageId, database = postgres) {
  await database.query(
    `UPDATE ai_messages m
        SET metadata = jsonb_build_object('failed', TRUE)
       FROM ai_conversations c
      WHERE m.conversation_id = c.id AND c.user_id = $1
        AND m.conversation_id = $2 AND m.id = $3 AND m.role = 'USER'`,
    [userId, conversationId, userMessageId],
  );
}

export async function markUserMessageComplete(userId, conversationId, userMessageId, database = postgres) {
  await database.query(
    `UPDATE ai_messages m
        SET metadata = '{}'::jsonb
       FROM ai_conversations c
      WHERE m.conversation_id = c.id AND c.user_id = $1
        AND m.conversation_id = $2 AND m.id = $3 AND m.role = 'USER'`,
    [userId, conversationId, userMessageId],
  );
}

export async function updateConversationTitle(userId, conversationId, firstMessage, database = postgres) {
  const title = firstMessage.replace(/\s+/g, ' ').trim().slice(0, 116);
  await database.query(
    `UPDATE ai_conversations
        SET title = $3, updated_at = NOW()
      WHERE id = $1 AND user_id = $2 AND title = 'New conversation'`,
    [conversationId, userId, title || 'New conversation'],
  );
}

export async function createAssistantMessage({ conversationId, replyToId, content, generationMode, metadata = {} }, database = postgres) {
  const result = await database.query(
    `INSERT INTO ai_messages (conversation_id, role, content, in_reply_to, generation_mode, metadata)
     VALUES ($1, 'ASSISTANT', $2, $3, $4, $5::jsonb)
     ON CONFLICT (in_reply_to) WHERE role = 'ASSISTANT' AND in_reply_to IS NOT NULL
     DO UPDATE SET content = EXCLUDED.content, generation_mode = EXCLUDED.generation_mode, metadata = EXCLUDED.metadata
     RETURNING id, role, content, in_reply_to, generation_mode, metadata, created_at`,
    [conversationId, content, replyToId, generationMode, JSON.stringify(metadata)],
  );
  await database.query('UPDATE ai_conversations SET updated_at = NOW() WHERE id = $1', [conversationId]);
  return toAssistantMessage(result.rows[0]);
}

export async function deleteConversation(userId, conversationId, database = postgres) {
  const result = await database.query(
    'DELETE FROM ai_conversations WHERE id = $1 AND user_id = $2 RETURNING id',
    [conversationId, userId],
  );
  return result.rowCount > 0;
}

export async function findUserMessage(userId, conversationId, userMessageId, database = postgres) {
  const result = await database.query(
    `SELECT m.id, m.content, m.role
       FROM ai_messages m
       JOIN ai_conversations c ON c.id = m.conversation_id AND c.user_id = $1
      WHERE m.conversation_id = $2 AND m.id = $3`,
    [userId, conversationId, userMessageId],
  );
  return result.rows[0] ?? null;
}

export async function deleteAssistantReply(userId, conversationId, userMessageId, database = postgres) {
  const result = await database.query(
    `DELETE FROM ai_messages a
      WHERE a.conversation_id = $1 AND a.in_reply_to = $3
        AND EXISTS (
          SELECT 1 FROM ai_conversations c
           WHERE c.id = $1 AND c.user_id = $2
        )
      RETURNING a.id`,
    [conversationId, userId, userMessageId],
  );
  return result.rowCount > 0;
}
