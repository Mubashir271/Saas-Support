import type { FastifyInstance } from 'fastify';
import type { MultipartFile } from '@fastify/multipart';
import { supabaseAdmin } from '../db/supabase';
import { processDocument } from '../services/document.service';

const ALLOWED_MIME_TYPES = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/msword',
  'text/plain',
  'text/markdown',
];

const MAX_FILE_SIZE = 20 * 1024 * 1024; // 20MB

export async function documentRoutes(fastify: FastifyInstance): Promise<void> {
  // POST /api/v1/documents — upload and process a document
  fastify.post('/', async (request, reply) => {
    const tenantId = (request.headers['x-tenant-id'] as string) ?? '';
    if (!tenantId) return reply.status(401).send({ error: 'Missing x-tenant-id header' });

    let file: MultipartFile | undefined;
    try {
      file = await request.file({ limits: { fileSize: MAX_FILE_SIZE } });
    } catch {
      return reply.status(400).send({ error: 'File too large (max 20MB)' });
    }

    if (!file) return reply.status(400).send({ error: 'No file uploaded' });

    const mimeType = file.mimetype;
    if (!ALLOWED_MIME_TYPES.includes(mimeType)) {
      return reply.status(400).send({
        error: 'Unsupported file type. Allowed: PDF, DOCX, DOC, TXT, MD',
      });
    }

    // Read file buffer
    const buffer = await file.toBuffer();
    const filePath = `${tenantId}/${Date.now()}-${file.filename}`;

    // Upload to Supabase Storage
    const { error: uploadErr } = await supabaseAdmin.storage
      .from('documents')
      .upload(filePath, buffer, { contentType: mimeType });

    if (uploadErr) {
      return reply.status(500).send({ error: `Storage upload failed: ${uploadErr.message}` });
    }

    // Create document record
    const { data: doc, error: docErr } = await supabaseAdmin
      .from('documents')
      .insert({
        tenant_id: tenantId,
        filename: file.filename,
        file_path: filePath,
        file_size: buffer.length,
        mime_type: mimeType,
        status: 'processing',
      })
      .select('id, filename, status, created_at')
      .single();

    if (docErr || !doc) {
      return reply.status(500).send({ error: 'Failed to create document record' });
    }

    // Process asynchronously
    setImmediate(() => {
      processDocument(doc.id as string, tenantId).catch((err) => {
        console.error(`Document processing failed for ${doc.id}:`, err);
      });
    });

    return reply.status(202).send(doc);
  });

  // GET /api/v1/documents — list documents for tenant
  fastify.get('/', async (request, reply) => {
    const tenantId = (request.headers['x-tenant-id'] as string) ?? '';
    if (!tenantId) return reply.status(401).send({ error: 'Missing x-tenant-id header' });

    const { data, error } = await supabaseAdmin
      .from('documents')
      .select('id, filename, file_size, mime_type, status, chunk_count, error_message, created_at')
      .eq('tenant_id', tenantId)
      .order('created_at', { ascending: false });

    if (error) return reply.status(500).send({ error: error.message });
    return reply.send(data ?? []);
  });

  // DELETE /api/v1/documents/:id
  fastify.delete('/:id', async (request, reply) => {
    const tenantId = (request.headers['x-tenant-id'] as string) ?? '';
    const { id } = request.params as { id: string };

    if (!tenantId) return reply.status(401).send({ error: 'Missing x-tenant-id header' });

    const { data: doc } = await supabaseAdmin
      .from('documents')
      .select('file_path')
      .eq('id', id)
      .eq('tenant_id', tenantId)
      .single();

    if (!doc) return reply.status(404).send({ error: 'Document not found' });

    // Delete from storage
    await supabaseAdmin.storage.from('documents').remove([doc.file_path as string]);

    // Delete record (chunks cascade)
    await supabaseAdmin.from('documents').delete().eq('id', id);

    return reply.status(204).send();
  });
}
