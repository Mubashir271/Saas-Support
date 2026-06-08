import { createClient } from '@supabase/supabase-js';
import ws from 'ws';
import { env } from '../config/env';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const realtimeOptions = { realtime: { transport: ws as any } };

// Admin client — bypasses RLS, for internal server use only
export const supabaseAdmin = createClient(
  env.SUPABASE_URL,
  env.SUPABASE_SERVICE_ROLE_KEY,
  { auth: { persistSession: false }, ...realtimeOptions }
);

// Anon client — used with user JWTs, respects RLS
export const supabase = createClient(
  env.SUPABASE_URL,
  env.SUPABASE_ANON_KEY,
  { auth: { persistSession: false }, ...realtimeOptions }
);
