import { supabaseAdmin } from '../db/supabase';
import { embedQuery } from './embedding.service';

export interface RetrievedChunk {
  id: string;
  document_id: string;
  content: string;
  metadata: Record<string, unknown>;
  similarity: number;
}

export async function retrieveRelevantChunks(
  tenantId: string,
  query: string,
  matchThreshold = 0.65,
  matchCount = 5
): Promise<{ chunks: RetrievedChunk[]; topScore: number }> {
  const embedding = await embedQuery(query);

  const { data, error } = await supabaseAdmin.rpc('search_chunks', {
    p_tenant_id: tenantId,
    p_embedding: JSON.stringify(embedding),
    p_match_threshold: matchThreshold,
    p_match_count: matchCount,
  });

  if (error) {
    console.error('Vector search error:', error);
    return { chunks: [], topScore: 0 };
  }

  const chunks = (data ?? []) as RetrievedChunk[];
  const topScore = chunks.length > 0 ? chunks[0].similarity : 0;

  return { chunks, topScore };
}

export async function buildSystemPrompt(
  tenantId: string,
  chunks: RetrievedChunk[]
): Promise<string> {
  const { data: botConfig } = await supabaseAdmin
    .from('bot_configs')
    .select('system_prompt')
    .eq('tenant_id', tenantId)
    .single();

  const basePrompt = botConfig?.system_prompt ??
    'You are a helpful customer support assistant.';

  if (chunks.length === 0) {
    return `${basePrompt}

You can have normal friendly conversations (greetings, small talk, general questions). However, for specific product or service questions where you need detailed information, let the user know you don't have that specific information and offer to connect them with a human agent.`;
  }

  const knowledgeBase = chunks
    .map((c, i) => `[Article ${i + 1}]:\n${c.content}`)
    .join('\n\n');

  return `${basePrompt}

Use ONLY the following knowledge base articles to answer the user's question. If the answer is not in the articles, say so clearly and offer to connect them with a human agent.

KNOWLEDGE BASE:
${knowledgeBase}

RULES:
- Answer concisely and helpfully based on the articles above
- If you cannot find the answer, say "I don't have information about that" and suggest speaking with a human agent
- If the user asks to speak to a human, acknowledge immediately and let them know a ticket will be created`;
}

export async function getConversationHistory(
  conversationId: string,
  maxMessages = 10
): Promise<Array<{ role: 'user' | 'assistant'; content: string }>> {
  const { data } = await supabaseAdmin
    .from('messages')
    .select('role, content')
    .eq('conversation_id', conversationId)
    .in('role', ['user', 'assistant'])
    .order('created_at', { ascending: false })
    .limit(maxMessages);

  if (!data) return [];
  return (data as Array<{ role: string; content: string }>)
    .reverse()
    .map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content }));
}
