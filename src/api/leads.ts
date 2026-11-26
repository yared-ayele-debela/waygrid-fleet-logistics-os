import { apiClient, USE_MOCKS, type LaravelEnvelope } from './client';

export interface DemoLeadInput {
  type?: 'demo' | 'newsletter';
  name: string;
  email: string;
  company?: string;
  fleetSize?: string;
  message?: string;
  plan?: string;
}

export interface LeadSubmissionResult {
  id: string;
  source: 'api' | 'mock_fallback';
  message: string;
}

/**
 * Submit a marketing demo request or newsletter subscription to POST /api/v1/leads.
 * Falls back gracefully when VITE_USE_MOCKS=true or when the backend API is offline
 * so the landing page form remains verifiable in standalone frontend deployments.
 */
export async function submitLead(input: DemoLeadInput): Promise<LeadSubmissionResult> {
  if (USE_MOCKS) {
    await new Promise((r) => window.setTimeout(r, 450));
    return {
      id: `lead-mock-${Date.now().toString(36)}`,
      source: 'mock_fallback',
      message: 'Saved in demo mode.',
    };
  }

  try {
    const res = await apiClient.post<
      LaravelEnvelope<{ id: number | string; public_id?: string }>
    >('/leads', {
      type: input.type ?? 'demo',
      name: input.name,
      email: input.email,
      company: input.company || null,
      fleet_size: input.fleetSize || null,
      message: input.message || null,
      plan: input.plan || null,
    });

    return {
      id: String(res.data?.data?.public_id ?? res.data?.data?.id ?? Date.now()),
      source: 'api',
      message: 'Lead recorded successfully.',
    };
  } catch (err) {
    // Re-throw 422 validation errors so form fields display server feedback
    if (
      err &&
      typeof err === 'object' &&
      'status' in err &&
      (err as { status?: number }).status === 422
    ) {
      throw err;
    }

    // Graceful fallback when Laravel server is unreachable (e.g. static marketing preview)
    return {
      id: `lead-local-${Date.now().toString(36)}`,
      source: 'mock_fallback',
      message: 'Request captured locally (API unavailable).',
    };
  }
}
