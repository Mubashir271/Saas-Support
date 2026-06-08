'use client';

import { useState, useEffect } from 'react';
import { getWidgetConfig, updateWidgetConfig } from '@/lib/api';
import { getTenantId } from '@/lib/tenant';

export default function WidgetSettingsPage() {
  const [config, setConfig] = useState({
    primary_color: '#4F46E5',
    bot_name: 'Assistant',
    welcome_message: 'Hi! How can I help you today?',
    placeholder_text: 'Type your message...',
    position: 'bottom-right',
  });
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    getWidgetConfig(getTenantId()).then((data) => {
      if (data && data.bot_name) setConfig(data);
    });
  }, []);

  async function handleSave() {
    setSaving(true);
    try {
      await updateWidgetConfig(getTenantId(), config);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch {
      alert('Save failed');
    } finally {
      setSaving(false);
    }
  }

  const tenantId = getTenantId();
  const embedCode = `<script src="${process.env.NEXT_PUBLIC_WIDGET_URL ?? 'http://localhost:5173/widget.iife.js'}" data-client-id="${tenantId}" async></script>`;

  return (
    <div className="p-6 max-w-2xl">
      <h1 className="text-2xl font-bold text-gray-900 mb-1">Widget Settings</h1>
      <p className="text-sm text-gray-500 mb-6">Customize the embedded chat widget for your website</p>

      <div className="space-y-5">
        <div className="bg-white rounded-xl border p-5 grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1">Bot Name</label>
            <input
              value={config.bot_name}
              onChange={(e) => setConfig({ ...config, bot_name: e.target.value })}
              className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-400"
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1">Brand Color</label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={config.primary_color}
                onChange={(e) => setConfig({ ...config, primary_color: e.target.value })}
                className="w-10 h-10 rounded border cursor-pointer"
              />
              <input
                value={config.primary_color}
                onChange={(e) => setConfig({ ...config, primary_color: e.target.value })}
                className="flex-1 border rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:border-indigo-400"
              />
            </div>
          </div>
          <div className="col-span-2">
            <label className="block text-sm font-semibold text-gray-700 mb-1">Welcome Message</label>
            <input
              value={config.welcome_message}
              onChange={(e) => setConfig({ ...config, welcome_message: e.target.value })}
              className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-400"
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1">Input Placeholder</label>
            <input
              value={config.placeholder_text}
              onChange={(e) => setConfig({ ...config, placeholder_text: e.target.value })}
              className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-400"
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1">Position</label>
            <select
              value={config.position}
              onChange={(e) => setConfig({ ...config, position: e.target.value })}
              className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-400"
            >
              <option value="bottom-right">Bottom Right</option>
              <option value="bottom-left">Bottom Left</option>
            </select>
          </div>
        </div>

        <button
          onClick={handleSave}
          disabled={saving}
          className={`px-6 py-2.5 rounded-lg text-white font-medium text-sm ${saving ? 'bg-indigo-400' : saved ? 'bg-green-600' : 'bg-indigo-600 hover:bg-indigo-700'}`}
        >
          {saving ? 'Saving...' : saved ? 'Saved ✓' : 'Save Changes'}
        </button>

        {/* Embed code */}
        <div className="bg-gray-900 rounded-xl p-4">
          <p className="text-xs text-gray-400 mb-2 font-medium">Embed code — paste into your website's &lt;body&gt;</p>
          <code className="text-xs text-green-400 break-all block">{embedCode}</code>
        </div>
      </div>
    </div>
  );
}
