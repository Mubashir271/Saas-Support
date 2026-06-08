'use client';

import { useState, useEffect } from 'react';
import { getWhatsAppConfig, saveWhatsAppConfig } from '@/lib/api';
import { getTenantId } from '@/lib/tenant';

export default function WhatsAppSettingsPage() {
  const [config, setConfig] = useState({
    phone_number_id: '',
    whatsapp_business_account_id: '',
    access_token: '',
    verify_token: '',
    is_active: false,
  });
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    getWhatsAppConfig(getTenantId()).then((data) => {
      if (data && data.phone_number_id) setConfig({ ...config, ...data });
    });
  }, []);

  async function handleSave() {
    setSaving(true);
    try {
      await saveWhatsAppConfig(getTenantId(), config);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch {
      alert('Save failed');
    } finally {
      setSaving(false);
    }
  }

  const webhookUrl = `${process.env.NEXT_PUBLIC_API_URL ?? 'https://your-api.railway.app'}/webhook/whatsapp`;

  return (
    <div className="p-6 max-w-2xl">
      <h1 className="text-2xl font-bold text-gray-900 mb-1">WhatsApp Integration</h1>
      <p className="text-sm text-gray-500 mb-6">Connect your Meta WhatsApp Business account</p>

      {/* Setup instructions */}
      <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 mb-5 text-sm text-blue-800">
        <p className="font-semibold mb-2">Setup steps:</p>
        <ol className="list-decimal list-inside space-y-1 text-blue-700">
          <li>Go to <strong>developers.facebook.com</strong> → create or open your App</li>
          <li>Add the <strong>WhatsApp</strong> product</li>
          <li>Set Webhook URL to: <code className="bg-blue-100 px-1 rounded">{webhookUrl}</code></li>
          <li>Set your Verify Token below and paste it in Meta's webhook config</li>
          <li>Subscribe to the <strong>messages</strong> webhook field</li>
          <li>Paste the Phone Number ID and Access Token from Meta's dashboard</li>
        </ol>
      </div>

      <div className="bg-white rounded-xl border p-5 space-y-4">
        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-1">Phone Number ID</label>
          <input
            value={config.phone_number_id}
            onChange={(e) => setConfig({ ...config, phone_number_id: e.target.value })}
            placeholder="From Meta Business Suite → WhatsApp → API Setup"
            className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-400"
          />
        </div>
        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-1">WhatsApp Business Account ID</label>
          <input
            value={config.whatsapp_business_account_id}
            onChange={(e) => setConfig({ ...config, whatsapp_business_account_id: e.target.value })}
            placeholder="WABA ID from Meta"
            className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-400"
          />
        </div>
        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-1">Access Token</label>
          <input
            type="password"
            value={config.access_token}
            onChange={(e) => setConfig({ ...config, access_token: e.target.value })}
            placeholder="Permanent access token from Meta"
            className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-400"
          />
        </div>
        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-1">Verify Token</label>
          <p className="text-xs text-gray-400 mb-1">Create any secret string and paste it in Meta's webhook verify token field</p>
          <input
            value={config.verify_token}
            onChange={(e) => setConfig({ ...config, verify_token: e.target.value })}
            placeholder="e.g. my-super-secret-verify-token"
            className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-400"
          />
        </div>
        <div className="flex items-center gap-3 pt-1">
          <input
            type="checkbox"
            id="is_active"
            checked={config.is_active}
            onChange={(e) => setConfig({ ...config, is_active: e.target.checked })}
            className="w-4 h-4 accent-indigo-600"
          />
          <label htmlFor="is_active" className="text-sm text-gray-700">
            Enable WhatsApp channel (bot will respond to incoming messages)
          </label>
        </div>

        <button
          onClick={handleSave}
          disabled={saving}
          className={`px-6 py-2.5 rounded-lg text-white font-medium text-sm ${saving ? 'bg-indigo-400' : saved ? 'bg-green-600' : 'bg-indigo-600 hover:bg-indigo-700'}`}
        >
          {saving ? 'Saving...' : saved ? 'Saved ✓' : 'Save Configuration'}
        </button>
      </div>
    </div>
  );
}
