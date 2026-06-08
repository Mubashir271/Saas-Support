'use client';

import { useState, useEffect } from 'react';
import { getBotConfig, updateBotConfig } from '@/lib/api';
import { getTenantId } from '@/lib/tenant';

export default function BotSettingsPage() {
  const [config, setConfig] = useState({
    system_prompt: '',
    escalation_phrases: [] as string[],
    max_context_messages: 10,
  });
  const [phrasesInput, setPhrasesInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    getBotConfig(getTenantId()).then((data) => {
      if (data) {
        setConfig(data);
        setPhrasesInput((data.escalation_phrases ?? []).join('\n'));
      }
    });
  }, []);

  async function handleSave() {
    setSaving(true);
    try {
      await updateBotConfig(getTenantId(), {
        ...config,
        escalation_phrases: phrasesInput.split('\n').map((p: string) => p.trim()).filter(Boolean),
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch {
      alert('Save failed');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="p-6 max-w-2xl">
      <h1 className="text-2xl font-bold text-gray-900 mb-1">Bot Configuration</h1>
      <p className="text-sm text-gray-500 mb-6">Configure how your AI chatbot behaves</p>

      <div className="space-y-6">
        <div className="bg-white rounded-xl border p-5">
          <label className="block text-sm font-semibold text-gray-700 mb-2">
            System Prompt
          </label>
          <p className="text-xs text-gray-400 mb-2">Defines the bot's personality and instructions</p>
          <textarea
            value={config.system_prompt}
            onChange={(e) => setConfig({ ...config, system_prompt: e.target.value })}
            rows={8}
            className="w-full border rounded-lg p-3 text-sm font-mono resize-none focus:outline-none focus:border-indigo-400"
            placeholder="You are a helpful customer support assistant..."
          />
        </div>

        <div className="bg-white rounded-xl border p-5">
          <label className="block text-sm font-semibold text-gray-700 mb-2">
            Escalation Phrases
          </label>
          <p className="text-xs text-gray-400 mb-2">One phrase per line. If a customer says any of these, immediately escalate to an agent.</p>
          <textarea
            value={phrasesInput}
            onChange={(e) => setPhrasesInput(e.target.value)}
            rows={6}
            className="w-full border rounded-lg p-3 text-sm font-mono resize-none focus:outline-none focus:border-indigo-400"
            placeholder={`speak to human\ntalk to agent\nhuman please`}
          />
        </div>

        <div className="bg-white rounded-xl border p-5">
          <label className="block text-sm font-semibold text-gray-700 mb-2">
            Max Context Messages
          </label>
          <p className="text-xs text-gray-400 mb-2">How many previous messages the bot remembers per conversation (affects token cost)</p>
          <input
            type="number"
            min={1}
            max={20}
            value={config.max_context_messages}
            onChange={(e) => setConfig({ ...config, max_context_messages: parseInt(e.target.value) })}
            className="border rounded-lg px-3 py-2 text-sm w-24 focus:outline-none focus:border-indigo-400"
          />
        </div>

        <button
          onClick={handleSave}
          disabled={saving}
          className={`px-6 py-2.5 rounded-lg text-white font-medium text-sm ${saving ? 'bg-indigo-400' : saved ? 'bg-green-600' : 'bg-indigo-600 hover:bg-indigo-700'}`}
        >
          {saving ? 'Saving...' : saved ? 'Saved ✓' : 'Save Changes'}
        </button>
      </div>
    </div>
  );
}
