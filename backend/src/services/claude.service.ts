import Groq from 'groq-sdk';
import { env } from '../config/env';

const groq = new Groq({ apiKey: env.GROQ_API_KEY });

const MODEL = 'llama-3.3-70b-versatile'; // Free, fast, smart

export interface GenerateOptions {
  system: string;
  messages: Array<{ role: 'user' | 'assistant'; content: string }>;
  maxTokens?: number;
}

export async function generateResponse(options: GenerateOptions): Promise<{
  text: string;
  inputTokens: number;
  outputTokens: number;
}> {
  const response = await groq.chat.completions.create({
    model: MODEL,
    max_tokens: options.maxTokens ?? 1024,
    messages: [
      { role: 'system', content: options.system },
      ...options.messages,
    ],
  });

  const text = response.choices[0]?.message?.content ?? '';
  const usage = response.usage;

  return {
    text,
    inputTokens: usage?.prompt_tokens ?? 0,
    outputTokens: usage?.completion_tokens ?? 0,
  };
}

export async function generateTicketTitle(conversationSummary: string): Promise<string> {
  const response = await groq.chat.completions.create({
    model: MODEL,
    max_tokens: 60,
    messages: [
      {
        role: 'user',
        content: `Generate a short 1-sentence support ticket title (max 80 chars) summarizing this issue:\n\n${conversationSummary}\n\nRespond with ONLY the title, nothing else.`,
      },
    ],
  });

  return (response.choices[0]?.message?.content ?? 'Customer support request').trim().slice(0, 100);
}
