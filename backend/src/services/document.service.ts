import { supabaseAdmin } from '../db/supabase';
import { parseFile } from '../utils/pdf-parser';
import { chunkText } from '../utils/chunker';
import { embedDocuments } from './embedding.service';

export async function processDocument(documentId: string, tenantId: string): Promise<void> {
  try {
    // Fetch document record
    const { data: doc, error: docErr } = await supabaseAdmin
      .from('documents')
      .select('*')
      .eq('id', documentId)
      .single();

    if (docErr || !doc) throw new Error('Document not found');

    // Download file from Supabase Storage
    const { data: fileData, error: fileErr } = await supabaseAdmin.storage
      .from('documents')
      .download(doc.file_path);

    if (fileErr || !fileData) throw new Error('Failed to download file from storage');

    const buffer = Buffer.from(await fileData.arrayBuffer());

    // Parse text from file
    const text = await parseFile(buffer, doc.mime_type);

    if (!text.trim()) throw new Error('No text content extracted from file');

    // Chunk the text
    const chunks = chunkText(text, { document_id: documentId, filename: doc.filename });

    if (chunks.length === 0) throw new Error('No chunks generated');

    // Generate embeddings in batches
    const embeddings = await embedDocuments(chunks.map((c) => c.content));

    // Bulk insert chunks with embeddings
    const rows = chunks.map((chunk, i) => ({
      tenant_id: tenantId,
      document_id: documentId,
      chunk_index: chunk.index,
      content: chunk.content,
      token_count: Math.ceil(chunk.content.length / 4),
      embedding: JSON.stringify(embeddings[i]), // pgvector accepts JSON array string
      metadata: chunk.metadata,
    }));

    // Insert in batches of 100
    for (let i = 0; i < rows.length; i += 100) {
      const batch = rows.slice(i, i + 100);
      const { error: insertErr } = await supabaseAdmin
        .from('document_chunks')
        .insert(batch);

      if (insertErr) throw new Error(`Chunk insert failed: ${insertErr.message}`);
    }

    // Mark document as ready
    await supabaseAdmin
      .from('documents')
      .update({ status: 'ready', chunk_count: chunks.length })
      .eq('id', documentId);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    await supabaseAdmin
      .from('documents')
      .update({ status: 'error', error_message: message })
      .eq('id', documentId);
    throw err;
  }
}
