export type TenantPlan = 'free' | 'starter' | 'pro';
export type UserRole = 'agent' | 'admin' | 'owner';
export type DocumentStatus = 'processing' | 'ready' | 'error';
export type ConversationChannel = 'widget' | 'whatsapp';
export type ConversationStatus = 'active' | 'escalated' | 'closed';
export type TicketStatus = 'open' | 'in_progress' | 'resolved' | 'closed';
export type TicketPriority = 'low' | 'normal' | 'high' | 'urgent';
export type MessageRole = 'user' | 'assistant' | 'agent';

export interface Tenant {
  id: string;
  name: string;
  slug: string;
  plan: TenantPlan;
  created_at: string;
}

export interface Document {
  id: string;
  tenant_id: string;
  filename: string;
  file_path: string;
  file_size: number;
  mime_type: string;
  status: DocumentStatus;
  chunk_count: number;
  error_message?: string;
  created_at: string;
}

export interface Conversation {
  id: string;
  tenant_id: string;
  channel: ConversationChannel;
  session_id?: string;
  user_identifier?: string;
  whatsapp_phone?: string;
  whatsapp_contact_name?: string;
  status: ConversationStatus;
  created_at: string;
  updated_at: string;
}

export interface Message {
  id: string;
  conversation_id: string;
  tenant_id: string;
  role: MessageRole;
  content: string;
  sources?: Array<{ chunk_id: string; document_name: string; similarity: number }>;
  agent_id?: string;
  tokens_used: number;
  created_at: string;
}

export interface Ticket {
  id: string;
  tenant_id: string;
  conversation_id: string;
  title?: string;
  status: TicketStatus;
  priority: TicketPriority;
  assigned_to?: string;
  escalation_reason?: string;
  resolution_notes?: string;
  created_at: string;
  updated_at: string;
  resolved_at?: string;
}

export interface WidgetConfig {
  tenant_id: string;
  primary_color: string;
  bot_name: string;
  welcome_message: string;
  placeholder_text: string;
  position: 'bottom-right' | 'bottom-left';
  allowed_domains: string[];
}

export interface BotConfig {
  tenant_id: string;
  system_prompt: string;
  escalation_phrases: string[];
  max_context_messages: number;
  language: string;
}

// API request/response types
export interface ChatMessageRequest {
  tenant_id: string;
  session_id: string;
  message: string;
  user_identifier?: string;
}

export interface ChatMessageResponse {
  conversation_id: string;
  message: string;
  escalated: boolean;
  ticket_id?: string;
}

export interface StartSessionRequest {
  client_id: string;
  session_id: string;
  user_id?: string;
  user_email?: string;
}

export interface StartSessionResponse {
  token: string;
  conversation_id: string;
}

export interface TicketReplyRequest {
  message: string;
}
