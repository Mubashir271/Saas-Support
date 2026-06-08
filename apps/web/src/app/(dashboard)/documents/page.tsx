'use client';

import { useState, useEffect, useRef } from 'react';
import { listDocuments, uploadDocument, deleteDocument } from '@/lib/api';
import { getTenantId } from '@/lib/tenant';

interface Doc {
  id: string;
  filename: string;
  file_size: number;
  status: string;
  chunk_count: number;
  error_message?: string;
  created_at: string;
}

const STATUS_STYLES: Record<string, string> = {
  processing: 'bg-yellow-100 text-yellow-700',
  ready: 'bg-green-100 text-green-700',
  error: 'bg-red-100 text-red-700',
};

function formatBytes(bytes: number): string {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / 1024 / 1024).toFixed(1) + ' MB';
}

export default function DocumentsPage() {
  const [docs, setDocs] = useState<Doc[]>([]);
  const [uploading, setUploading] = useState(false);
  const [loading, setLoading] = useState(true);
  const fileRef = useRef<HTMLInputElement>(null);

  async function load() {
    setLoading(true);
    try {
      const data = await listDocuments(getTenantId());
      setDocs(data);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  // Poll while any doc is processing
  useEffect(() => {
    const hasProcessing = docs.some((d) => d.status === 'processing');
    if (!hasProcessing) return;
    const t = setInterval(load, 4000);
    return () => clearInterval(t);
  }, [docs]);

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      await uploadDocument(getTenantId(), file);
      await load();
    } catch {
      alert('Upload failed. Check file type (PDF, DOCX, TXT)');
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  async function handleDelete(id: string, name: string) {
    if (!confirm(`Delete "${name}"? This will remove all its training data.`)) return;
    await deleteDocument(getTenantId(), id);
    setDocs((prev) => prev.filter((d) => d.id !== id));
  }

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Knowledge Base</h1>
          <p className="text-sm text-gray-500 mt-1">Upload docs, PDFs, or FAQs to train your chatbot</p>
        </div>
        <label className={`cursor-pointer px-4 py-2 rounded-lg text-sm font-medium text-white ${uploading ? 'bg-indigo-400 cursor-not-allowed' : 'bg-indigo-600 hover:bg-indigo-700'}`}>
          {uploading ? 'Uploading...' : '+ Upload Document'}
          <input
            ref={fileRef}
            type="file"
            accept=".pdf,.docx,.doc,.txt,.md"
            className="hidden"
            onChange={handleUpload}
            disabled={uploading}
          />
        </label>
      </div>

      <div className="bg-white rounded-xl border">
        {loading ? (
          <div className="py-12 text-center text-gray-400">Loading...</div>
        ) : docs.length === 0 ? (
          <div className="py-16 text-center text-gray-400">
            <div className="text-4xl mb-3">📄</div>
            <p className="font-medium">No documents yet</p>
            <p className="text-sm mt-1">Upload a PDF or DOCX to start training your bot</p>
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-gray-50 text-left">
                <th className="px-4 py-3 text-gray-500 font-medium">File</th>
                <th className="px-4 py-3 text-gray-500 font-medium">Size</th>
                <th className="px-4 py-3 text-gray-500 font-medium">Status</th>
                <th className="px-4 py-3 text-gray-500 font-medium">Chunks</th>
                <th className="px-4 py-3 text-gray-500 font-medium">Uploaded</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {docs.map((doc) => (
                <tr key={doc.id} className="border-b last:border-0 hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium text-gray-800 max-w-xs truncate">
                    {doc.filename}
                  </td>
                  <td className="px-4 py-3 text-gray-500">{formatBytes(doc.file_size ?? 0)}</td>
                  <td className="px-4 py-3">
                    <span className={`text-xs px-2 py-1 rounded-full ${STATUS_STYLES[doc.status] ?? ''}`}>
                      {doc.status}
                      {doc.status === 'processing' && ' ⏳'}
                    </span>
                    {doc.error_message && (
                      <p className="text-xs text-red-500 mt-0.5 truncate max-w-xs" title={doc.error_message}>
                        {doc.error_message}
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-3 text-gray-500">{doc.chunk_count || '—'}</td>
                  <td className="px-4 py-3 text-gray-400 whitespace-nowrap">
                    {new Date(doc.created_at).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => handleDelete(doc.id, doc.filename)}
                      className="text-red-400 hover:text-red-600 text-xs"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
