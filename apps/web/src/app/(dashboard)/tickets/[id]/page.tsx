'use client';

import { useState, useEffect, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { getTicket, replyToTicket, updateTicket } from '@/lib/api';
import { getTenantId, getAgentId } from '@/lib/tenant';

interface Message {
  id: string;
  role: string;
  content: string;
  created_at: string;
  agent_id?: string;
}

interface Ticket {
  id: string;
  title: string;
  status: string;
  priority: string;
  escalation_reason: string;
  created_at: string;
  messages: Message[];
  conversation: { channel: string; whatsapp_phone?: string };
}

const ROLE_LABELS: Record<string, { label: string; cls: string }> = {
  user: { label: 'Customer', cls: 'bg-gray-100 text-gray-800 self-start' },
  assistant: { label: 'Bot', cls: 'bg-indigo-50 text-indigo-800 self-start' },
  agent: { label: 'Agent', cls: 'bg-green-50 text-green-800 self-start' },
};

export default function TicketDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [reply, setReply] = useState('');
  const [sending, setSending] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  async function load() {
    const data = await getTicket(getTenantId(), id);
    setTicket(data);
  }

  useEffect(() => { load(); }, [id]);
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [ticket?.messages]);

  async function handleReply() {
    if (!reply.trim() || sending) return;
    setSending(true);
    try {
      await replyToTicket(getTenantId(), id, reply.trim(), getAgentId());
      setReply('');
      await load();
    } catch (e) {
      alert('Failed to send reply');
    } finally {
      setSending(false);
    }
  }

  async function handleStatusChange(status: string) {
    await updateTicket(getTenantId(), id, { status });
    await load();
  }

  if (!ticket) {
    return <div className="p-6 text-gray-400">Loading ticket...</div>;
  }

  return (
    <div className="p-6 max-w-3xl">
      {/* Header */}
      <div className="mb-5">
        <button onClick={() => router.back()} className="text-sm text-indigo-600 hover:underline mb-3 block">
          ← Back to tickets
        </button>
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-gray-900">{ticket.title ?? 'Untitled ticket'}</h1>
            <p className="text-sm text-gray-500 mt-1">
              #{ticket.id.slice(0, 8).toUpperCase()} · {ticket.conversation?.channel === 'whatsapp' ? '📱 WhatsApp' : '💬 Widget'} · {ticket.escalation_reason?.replace('_', ' ')}
            </p>
          </div>
          <div className="flex gap-2">
            {ticket.status !== 'resolved' && (
              <button
                onClick={() => handleStatusChange('resolved')}
                className="px-3 py-1.5 bg-green-600 text-white text-sm rounded-lg hover:bg-green-700"
              >
                Resolve
              </button>
            )}
            {ticket.status !== 'closed' && (
              <button
                onClick={() => handleStatusChange('closed')}
                className="px-3 py-1.5 bg-gray-200 text-gray-700 text-sm rounded-lg hover:bg-gray-300"
              >
                Close
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Conversation */}
      <div className="bg-white rounded-xl border p-4 mb-4 max-h-[50vh] overflow-y-auto">
        <div className="flex flex-col gap-3">
          {ticket.messages.map((msg) => {
            const style = ROLE_LABELS[msg.role] ?? ROLE_LABELS.user;
            return (
              <div key={msg.id} className="flex flex-col">
                <span className="text-xs text-gray-400 mb-1">
                  {style.label} · {new Date(msg.created_at).toLocaleTimeString()}
                </span>
                <div className={`rounded-xl px-4 py-2.5 text-sm max-w-[85%] whitespace-pre-wrap ${style.cls}`}>
                  {msg.content}
                </div>
              </div>
            );
          })}
          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Reply box */}
      {ticket.status !== 'closed' && (
        <div className="bg-white rounded-xl border p-4">
          <p className="text-sm font-medium text-gray-700 mb-2">Reply as Agent</p>
          <textarea
            value={reply}
            onChange={(e) => setReply(e.target.value)}
            placeholder="Type your reply to the customer..."
            rows={4}
            className="w-full border rounded-lg p-3 text-sm resize-none focus:outline-none focus:border-indigo-400"
          />
          <div className="flex justify-end mt-2">
            <button
              onClick={handleReply}
              disabled={sending || !reply.trim()}
              className="px-4 py-2 bg-indigo-600 text-white text-sm rounded-lg hover:bg-indigo-700 disabled:opacity-50"
            >
              {sending ? 'Sending...' : 'Send Reply'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
