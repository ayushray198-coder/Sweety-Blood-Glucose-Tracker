CREATE TABLE IF NOT EXISTS ai_conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  assignment_id UUID REFERENCES doctor_patient_assignments(id) ON DELETE CASCADE,
  title VARCHAR(120) NOT NULL DEFAULT 'New conversation',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ai_conversations_owner_updated_idx
  ON ai_conversations (user_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS ai_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES ai_conversations(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('USER', 'ASSISTANT')),
  content TEXT NOT NULL CHECK (CHAR_LENGTH(content) BETWEEN 1 AND 5000),
  client_request_id UUID,
  in_reply_to UUID REFERENCES ai_messages(id) ON DELETE CASCADE,
  generation_mode TEXT CHECK (generation_mode IN ('AI', 'DETERMINISTIC')),
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT ai_messages_shape_check CHECK (
    (role = 'USER' AND in_reply_to IS NULL AND generation_mode IS NULL)
    OR
    (role = 'ASSISTANT' AND client_request_id IS NULL AND in_reply_to IS NOT NULL AND generation_mode IS NOT NULL)
  )
);

CREATE INDEX IF NOT EXISTS ai_messages_conversation_created_idx
  ON ai_messages (conversation_id, created_at, id);

CREATE UNIQUE INDEX IF NOT EXISTS ai_messages_user_request_uidx
  ON ai_messages (conversation_id, client_request_id)
  WHERE role = 'USER' AND client_request_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS ai_messages_reply_uidx
  ON ai_messages (in_reply_to)
  WHERE role = 'ASSISTANT' AND in_reply_to IS NOT NULL;
