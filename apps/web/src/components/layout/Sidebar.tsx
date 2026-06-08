'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const nav = [
  { href: '/tickets', label: 'Tickets', icon: '🎫' },
  { href: '/documents', label: 'Knowledge Base', icon: '📄' },
  { href: '/settings/bot', label: 'Bot Config', icon: '🤖' },
  { href: '/settings/widget', label: 'Widget', icon: '💬' },
  { href: '/settings/whatsapp', label: 'WhatsApp', icon: '📱' },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="w-56 min-h-screen bg-gray-900 text-white flex flex-col">
      <div className="p-4 border-b border-gray-700">
        <span className="font-bold text-lg">SupportAI</span>
      </div>
      <nav className="flex-1 p-3 space-y-1">
        {nav.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors ${
              pathname.startsWith(item.href)
                ? 'bg-indigo-600 text-white'
                : 'text-gray-300 hover:bg-gray-800'
            }`}
          >
            <span>{item.icon}</span>
            {item.label}
          </Link>
        ))}
      </nav>
      <div className="p-4 border-t border-gray-700 text-xs text-gray-500">
        Free plan · <Link href="/settings/bot" className="text-indigo-400">Upgrade</Link>
      </div>
    </aside>
  );
}
