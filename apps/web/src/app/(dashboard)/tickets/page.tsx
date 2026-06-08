'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { listTickets, updateTicket } from '@/lib/api';
import { getTenantId } from '@/lib/tenant';

interface Ticket {
  id: string;
  title: string;
  status: string;
  priority: string;
  escalation_reason: string;
  created_at: string;
  conversation: { channel: string; whatsapp_phone?: string };
}

const STATUS_COLORS: Record<string, string> = {
  open: 'bg-red-100 text-red-700',
  in_progress: 'bg-yellow-100 text-yellow-700',
  resolved: 'bg-green-100 text-green-700',
  closed: 'bg-gray-100 text-gray-500',
};

const PRIORITY_COLORS: Record<string, string> = {
  low: 'text-gray-500',
  normal: 'text-blue-600',
  high: 'text-orange-600',
  urgent: 'text-red-600 font-semibold',
};

export default function TicketsPage() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [filter, setFilter] = useState('open');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await listTickets(getTenantId(), filter === 'all' ? undefined : filter);
      setTickets(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => { load(); }, [load]);

  // Auto-refresh every 15s for live ticket feed
  useEffect(() => {
    const t = setInterval(load, 15000);
    return () => clearInterval(t);
  }, [load]);

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Support Tickets</h1>
        <button onClick={load} className="text-sm text-indigo-600 hover:underline">Refresh</button>
      </div>

      {/* Status filter tabs */}
      <div className="flex gap-2 mb-4">
        {['open', 'in_progress', 'resolved', 'all'].map((s) => (
          <button
            key={s}
            onClick={() => setFilter(s)}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium capitalize transition-colors ${
              filter === s ? 'bg-indigo-600 text-white' : 'bg-white border text-gray-600 hover:bg-gray-50'
            }`}
          >
            {s.replace('_', ' ')}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="text-gray-400 py-10 text-center">Loading tickets...</div>
      ) : tickets.length === 0 ? (
        <div className="text-center py-16 text-gray-400">
          <div className="text-4xl mb-3">🎉</div>
          <p>No {filter} tickets. All clear!</p>
        </div>
      ) : (
        <div className="space-y-2">
          {tickets.map((ticket) => (
            <Link
              key={ticket.id}
              href={`/tickets/${ticket.id}`}
              className="block bg-white rounded-xl border hover:border-indigo-300 hover:shadow-sm transition-all p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_COLORS[ticket.status] ?? ''}`}>
                      {ticket.status.replace('_', ' ')}
                    </span>
                    <span className={`text-xs ${PRIORITY_COLORS[ticket.priority] ?? ''}`}>
                      {ticket.priority}
                    </span>
                    <span className="text-xs text-gray-400 capitalize">
                      {ticket.conversation?.channel === 'whatsapp' ? '📱 WhatsApp' : '💬 Widget'}
                    </span>
                  </div>
                  <p className="font-medium text-gray-800 truncate">{ticket.title ?? 'Untitled ticket'}</p>
                  <p className="text-xs text-gray-400 mt-0.5">
                    #{ticket.id.slice(0, 8).toUpperCase()} · {new Date(ticket.created_at).toLocaleString()}
                  </p>
                </div>
                <button
                  onClick={async (e) => {
                    e.preventDefault();
                    await updateTicket(getTenantId(), ticket.id, { status: 'resolved' });
                    load();
                  }}
                  className="text-xs text-green-600 hover:text-green-800 whitespace-nowrap"
                >
                  Resolve ✓
                </button>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
