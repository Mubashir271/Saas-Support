import { supabaseAdmin } from '../db/supabase';
import { generateTicketTitle } from './claude.service';

const HARD_ESCALATION_PHRASES = [
  'speak to human',
  'talk to agent',
  'human please',
  'real person',
  'speak to someone',
  'talk to someone',
  'contact support',
  'escalate',
  'need a manager',
  'speak to manager',
  'supervisor',
];

const UNCERTAINTY_SIGNALS = [
  "i don't have information",
  "i don't have that information",
  "i'm not sure",
  'you may want to contact',
  'i cannot find',
  "that's outside my knowledge",
  'i do not have',
  'speak with a human agent',
  'connect you with a human',
];

export type EscalationReason =
  | 'user_requested'
  | 'no_relevant_knowledge'
  | 'bot_uncertain'
  | 'conversation_looping';

export interface EscalationResult {
  shouldEscalate: boolean;
  reason?: EscalationReason;
}

const CASUAL_PATTERNS = /^(hey|hi|hello|howdy|sup|yo|hiya|good\s+(morning|afternoon|evening)|how are you|how's it going|what's up|thanks|thank you|ok|okay|sure|great|cool|bye|goodbye|see you|cheers)[\s!?.]*$/i;

function isSubstantiveQuestion(message: string): boolean {
  // Short greetings and casual messages don't need knowledge base docs
  if (message.trim().length < 15) return false;
  if (CASUAL_PATTERNS.test(message.trim())) return false;
  return true;
}

export function evaluateEscalation(params: {
  userMessage: string;
  botResponse: string;
  topRagScore: number;
  hasDocuments: boolean;
  messageCount: number;
  customPhrases?: string[];
}): EscalationResult {
  const userLower = params.userMessage.toLowerCase();
  const botLower = params.botResponse.toLowerCase();

  const allPhrases = [...HARD_ESCALATION_PHRASES, ...(params.customPhrases ?? [])];

  // Rule 1: User explicitly asks for human
  if (allPhrases.some((p) => userLower.includes(p))) {
    return { shouldEscalate: true, reason: 'user_requested' };
  }

  // Rule 2: Low RAG score — only escalate if tenant has docs AND it's a real question (not a greeting)
  if (params.hasDocuments && params.topRagScore < 0.65 && isSubstantiveQuestion(params.userMessage)) {
    return { shouldEscalate: true, reason: 'no_relevant_knowledge' };
  }

  // Rule 3: Bot signals it can't help with something specific
  if (UNCERTAINTY_SIGNALS.some((s) => botLower.includes(s))) {
    return { shouldEscalate: true, reason: 'bot_uncertain' };
  }

  // Rule 4: Conversation looping without resolution
  if (params.messageCount >= 6 && params.messageCount % 6 === 0) {
    return { shouldEscalate: true, reason: 'conversation_looping' };
  }

  return { shouldEscalate: false };
}

export async function createTicketFromConversation(
  tenantId: string,
  conversationId: string,
  escalationReason: EscalationReason,
  lastMessages: Array<{ role: string; content: string }>
): Promise<string> {
  // Update conversation status
  await supabaseAdmin
    .from('conversations')
    .update({ status: 'escalated' })
    .eq('id', conversationId);

  // Generate ticket title from conversation
  const summary = lastMessages
    .slice(-4)
    .map((m) => `${m.role}: ${m.content}`)
    .join('\n');

  const title = await generateTicketTitle(summary).catch(() => 'Customer support request');

  // Create ticket
  const { data: ticket, error } = await supabaseAdmin
    .from('tickets')
    .insert({
      tenant_id: tenantId,
      conversation_id: conversationId,
      title,
      escalation_reason: escalationReason,
      status: 'open',
      priority: 'normal',
    })
    .select('id')
    .single();

  if (error || !ticket) throw new Error(`Failed to create ticket: ${error?.message}`);

  return ticket.id as string;
}

export function getEscalationMessage(ticketId: string): string {
  const ref = ticketId.slice(0, 8).toUpperCase();
  return `I'm connecting you with a human agent who will be able to help you further. Your reference number is #${ref}. An agent will respond shortly.`;
}
