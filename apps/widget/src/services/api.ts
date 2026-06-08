const API_BASE = (window as any).__SAAS_WIDGET_API__ ?? 'http://localhost:3001';

let authToken: string | null = null;
let conversationId: string | null = null;

export function setToken(token: string, convId: string): void {
  authToken = token;
  conversationId = convId;
}

export function getConversationId(): string | null {
  return conversationId;
}

export async function startSession(params: {
  clientId: string;
  sessionId: string;
  userId?: string;
  userEmail?: string;
}): Promise<{ token: string; conversation_id: string }> {
  const res = await fetch(`${API_BASE}/api/v1/chat/session`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      client_id: params.clientId,
      session_id: params.sessionId,
      user_id: params.userId,
      user_email: params.userEmail,
    }),
  });

  if (!res.ok) throw new Error('Failed to start session');
  return res.json();
}

export async function fetchWidgetConfig(clientId: string): Promise<{
  primary_color: string;
  bot_name: string;
  welcome_message: string;
  placeholder_text: string;
  position: string;
}> {
  const res = await fetch(`${API_BASE}/api/v1/chat/config?client_id=${clientId}`);
  if (!res.ok) throw new Error('Failed to fetch widget config');
  return res.json();
}

export async function sendMessage(message: string): Promise<{
  message: string;
  escalated: boolean;
  escalation_message?: string;
  ticket_id?: string;
}> {
  const res = await fetch(`${API_BASE}/api/v1/chat/message`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${authToken}`,
    },
    body: JSON.stringify({ message }),
  });

  if (!res.ok) throw new Error('Failed to send message');
  return res.json();
}

export function connectSSE(
  onAgentMessage: (content: string) => void
): () => void {
  if (!authToken || !conversationId) return () => {};

  const url = `${API_BASE}/api/v1/chat/stream`;
  const evtSource = new EventSource(`${url}?token=${encodeURIComponent(authToken)}&conversation_id=${conversationId}`);

  evtSource.onmessage = (e) => {
    try {
      const data = JSON.parse(e.data);
      if (data.type === 'agent_message') {
        onAgentMessage(data.content);
      }
    } catch {}
  };

  return () => evtSource.close();
}
