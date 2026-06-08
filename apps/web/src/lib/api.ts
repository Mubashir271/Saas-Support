const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

function tenantHeaders(tenantId: string, agentId?: string): Record<string, string> {
  return {
    'Content-Type': 'application/json',
    'x-tenant-id': tenantId,
    ...(agentId ? { 'x-agent-id': agentId } : {}),
  };
}

// --- Documents ---
export async function listDocuments(tenantId: string) {
  const res = await fetch(`${API_BASE}/api/v1/documents`, {
    headers: tenantHeaders(tenantId),
    cache: 'no-store',
  });
  if (!res.ok) throw new Error('Failed to load documents');
  return res.json();
}

export async function deleteDocument(tenantId: string, id: string) {
  const res = await fetch(`${API_BASE}/api/v1/documents/${id}`, {
    method: 'DELETE',
    headers: tenantHeaders(tenantId),
  });
  if (!res.ok) throw new Error('Failed to delete document');
}

export async function uploadDocument(tenantId: string, file: File) {
  const form = new FormData();
  form.append('file', file);
  const res = await fetch(`${API_BASE}/api/v1/documents`, {
    method: 'POST',
    headers: { 'x-tenant-id': tenantId },
    body: form,
  });
  if (!res.ok) throw new Error('Upload failed');
  return res.json();
}

// --- Tickets ---
export async function listTickets(tenantId: string, status?: string) {
  const url = status
    ? `${API_BASE}/api/v1/tickets?status=${status}`
    : `${API_BASE}/api/v1/tickets`;
  const res = await fetch(url, { headers: tenantHeaders(tenantId), cache: 'no-store' });
  if (!res.ok) throw new Error('Failed to load tickets');
  return res.json();
}

export async function getTicket(tenantId: string, id: string) {
  const res = await fetch(`${API_BASE}/api/v1/tickets/${id}`, {
    headers: tenantHeaders(tenantId),
    cache: 'no-store',
  });
  if (!res.ok) throw new Error('Failed to load ticket');
  return res.json();
}

export async function replyToTicket(tenantId: string, ticketId: string, message: string, agentId?: string) {
  const res = await fetch(`${API_BASE}/api/v1/tickets/${ticketId}/reply`, {
    method: 'POST',
    headers: tenantHeaders(tenantId, agentId),
    body: JSON.stringify({ message }),
  });
  if (!res.ok) throw new Error('Failed to send reply');
  return res.json();
}

export async function updateTicket(tenantId: string, ticketId: string, updates: Record<string, unknown>) {
  const res = await fetch(`${API_BASE}/api/v1/tickets/${ticketId}`, {
    method: 'PATCH',
    headers: tenantHeaders(tenantId),
    body: JSON.stringify(updates),
  });
  if (!res.ok) throw new Error('Failed to update ticket');
  return res.json();
}

// --- Settings ---
export async function getBotConfig(tenantId: string) {
  const res = await fetch(`${API_BASE}/api/v1/settings/bot`, {
    headers: tenantHeaders(tenantId),
    cache: 'no-store',
  });
  return res.json();
}

export async function updateBotConfig(tenantId: string, data: Record<string, unknown>) {
  const res = await fetch(`${API_BASE}/api/v1/settings/bot`, {
    method: 'PATCH',
    headers: tenantHeaders(tenantId),
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error('Failed to update bot config');
  return res.json();
}

export async function getWidgetConfig(tenantId: string) {
  const res = await fetch(`${API_BASE}/api/v1/settings/widget`, {
    headers: tenantHeaders(tenantId),
    cache: 'no-store',
  });
  return res.json();
}

export async function updateWidgetConfig(tenantId: string, data: Record<string, unknown>) {
  const res = await fetch(`${API_BASE}/api/v1/settings/widget`, {
    method: 'PATCH',
    headers: tenantHeaders(tenantId),
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error('Failed to update widget config');
  return res.json();
}

export async function getWhatsAppConfig(tenantId: string) {
  const res = await fetch(`${API_BASE}/api/v1/settings/whatsapp`, {
    headers: tenantHeaders(tenantId),
    cache: 'no-store',
  });
  return res.json();
}

export async function saveWhatsAppConfig(tenantId: string, data: Record<string, unknown>) {
  const res = await fetch(`${API_BASE}/api/v1/settings/whatsapp`, {
    method: 'POST',
    headers: tenantHeaders(tenantId),
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error('Failed to save WhatsApp config');
  return res.json();
}
