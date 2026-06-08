// For MVP: tenant ID is stored in localStorage after login
// In production this would come from Supabase Auth JWT claims

export const DEMO_TENANT_ID = '11111111-1111-1111-1111-111111111111';

export function getTenantId(): string {
  if (typeof window === 'undefined') return DEMO_TENANT_ID;
  return localStorage.getItem('tenant_id') ?? DEMO_TENANT_ID;
}

export function getAgentId(): string | undefined {
  if (typeof window === 'undefined') return undefined;
  return localStorage.getItem('agent_id') ?? undefined;
}
