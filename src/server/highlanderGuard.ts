import { z } from 'zod';
import { createServerFn } from '@tanstack/react-start';
import { setResponseHeader } from '@tanstack/react-start/server';
import { apiFetch } from './utils/api';

const counter = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);
const event = z.enum(['browser_origin_denied', 'generation_access_denied', 'two_factor_rate_limited', 'finance_budget_denied', 'finance_reconciliation_pending']);
const security = z.object({
  scope: z.literal('process'),
  durable: z.literal(false),
  windowSeconds: z.literal(60),
  windowStart: z.string().datetime(),
  counts: z.object({
    browser_origin_denied: counter,
    generation_access_denied: counter,
    two_factor_rate_limited: counter,
    finance_budget_denied: counter,
    finance_reconciliation_pending: counter,
  }),
  alerts: z.array(z.object({ type: event, count: counter, threshold: counter })).max(5),
});
const usage = z.object({
  scope: z.literal('process'),
  durable: z.literal(false),
  dayUtc: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  missingEntries: counter,
  droppedObservations: counter,
  coverage: z.literal('partial_unreconciled'),
  actualCostMicroUsd: z.null(),
  providerUsage: z.array(z.object({
    provider: z.enum(['groq', 'openrouter', 'unknown']),
    model: z.string().max(200),
    reportedInputTokens: counter,
    reportedOutputTokens: counter,
    usageEntries: counter,
  })).max(256).optional(),
  rows: z.array(z.object({
    user: z.string().regex(/^[a-f0-9]{24}$/i),
    reportedInputTokens: counter,
    reportedOutputTokens: counter,
    usageEntries: counter,
    observations: counter,
    missingEntries: counter,
  })).max(10000),
});

type Reading<T> = { state: 'ok'; value: T } | { state: 'forbidden' | 'unavailable' | 'error' };

async function read<T>(path: string, schema: z.ZodType<T>): Promise<Reading<T>> {
  try {
    const response = await apiFetch(path, {
      method: 'GET', cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(10000),
    });
    if (response.status === 401 || response.status === 403) return { state: 'forbidden' };
    if (response.status === 404) return { state: 'unavailable' };
    if (!response.ok) return { state: 'error' };
    const parsed = schema.safeParse(await response.json());
    return parsed.success ? { state: 'ok', value: parsed.data } : { state: 'error' };
  } catch (error) {
    if (error instanceof Error && ['OPENID_SESSION_ENDED', 'AUTH_SESSION_CHECK_UNAVAILABLE'].includes(error.message)) throw error;
    return { state: 'error' };
  }
}

// Existing server-side session; upstream enforces ACCESS_ADMIN and operator allowlist.
// Sequential calls avoid simultaneous refresh-token rotations. No client-selected URL.
export const highlanderGuardFn = createServerFn({ method: 'GET' }).handler(async () => {
  setResponseHeader('Cache-Control', 'private, no-store');
  const guard = await read('/api/admin/highlander-guard', security);
  if (guard.state === 'forbidden') return { guard, usage: { state: 'forbidden' } as Reading<z.infer<typeof usage>> };
  return { guard, usage: await read('/api/admin/highlander-guard/usage', usage) };
});

const providerCosts = z.object({
  provider: z.literal('openrouter'),
  scope: z.literal('process'),
  durable: z.literal(false),
  dayUtc: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  reportedGenerations: counter,
  pendingGenerations: counter,
  droppedObservations: counter,
  reportedMicroUsd: counter.nullable(),
  actualCostMicroUsd: z.null(),
  rows: z.array(z.object({ user: z.string().regex(/^[a-f0-9]{24}$/i), reportedMicroUsd: counter, generations: counter })).max(2000),
});
export const highlanderProviderCostsFn = createServerFn({ method: 'GET' }).handler(async () => {
  setResponseHeader('Cache-Control', 'private, no-store');
  return read('/api/admin/highlander-guard/provider-costs', providerCosts);
});

const studioReport = z.object({
  version: z.literal(1),
  source: z.literal('studio_generation'),
  scope: z.literal('generation_created_utc_day'),
  dayUtc: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  generations: counter, pending: counter, completed: counter, failed: counter, refunded: counter,
  netCreditsCharged: counter,
  recordedQuoteUsd: z.number().finite().nonnegative().nullable(),
  actualCostUsd: z.null(),
}).refine(value => value.pending + value.completed + value.failed === value.generations &&
  value.refunded <= value.generations &&
  (value.generations === 0 ? value.recordedQuoteUsd === null : value.recordedQuoteUsd !== null));
export const highlanderStudioReportFn = createServerFn({ method: 'GET' }).handler(async () => {
  setResponseHeader('Cache-Control', 'private, no-store');
  return read('/api/admin/highlander-guard/studio', studioReport);
});
