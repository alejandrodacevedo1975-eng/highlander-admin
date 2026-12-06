import { beforeEach, describe, expect, it, vi } from 'vitest';
const apiFetchMock = vi.fn();
vi.mock('./utils/api', () => ({ apiFetch: (...args: unknown[]) => apiFetchMock(...args) }));
vi.mock('@tanstack/react-start', () => ({
  createServerFn: () => ({ handler: (fn: () => unknown) => fn }),
}));
vi.mock('@tanstack/react-start/server', () => ({ setResponseHeader: vi.fn() }));
import { highlanderGuardFn, highlanderProviderCostsFn, highlanderStudioReportFn } from './highlanderGuard';
const counts = { browser_origin_denied: 1, generation_access_denied: 0, two_factor_rate_limited: 0, finance_budget_denied: 0, finance_reconciliation_pending: 0 };
const guard = { scope: 'process', durable: false, windowSeconds: 60, windowStart: '2026-12-06T05:00:00.000Z', counts, alerts: [] };
const usage = { scope: 'process', durable: false, dayUtc: '2026-12-06', missingEntries: 0, droppedObservations: 0, coverage: 'partial_unreconciled', actualCostMicroUsd: null, rows: [] };
const reply = (status: number, body: object) => new Response(JSON.stringify(body), { status });
beforeEach(() => apiFetchMock.mockReset());
describe('highlanderGuardFn', () => {
  it('reads fixed routes in sequence with no cache or redirects, strips unexpected fields', async () => {
    apiFetchMock.mockResolvedValueOnce(reply(200, { ...guard, unexpected: 'discard' })).mockResolvedValueOnce(reply(200, usage));
    expect(await highlanderGuardFn()).toEqual({ guard: { state: 'ok', value: guard }, usage: { state: 'ok', value: usage } });
    expect(apiFetchMock.mock.calls.map(([path]) => path)).toEqual(['/api/admin/highlander-guard', '/api/admin/highlander-guard/usage']);
    expect(apiFetchMock.mock.calls[0][1]).toMatchObject({ method: 'GET', cache: 'no-store', redirect: 'error' });
  });
  it('stops after forbidden', async () => {
    apiFetchMock.mockResolvedValueOnce(reply(403, {}));
    expect(await highlanderGuardFn()).toEqual({ guard: { state: 'forbidden' }, usage: { state: 'forbidden' } });
    expect(apiFetchMock).toHaveBeenCalledTimes(1);
  });
  it('distinguishes unavailable from observed zero', async () => {
    apiFetchMock.mockResolvedValueOnce(reply(404, {})).mockResolvedValueOnce(reply(200, usage));
    expect(await highlanderGuardFn()).toEqual({ guard: { state: 'unavailable' }, usage: { state: 'ok', value: usage } });
  });
  it('rejects invalid counts and unverified costs', async () => {
    apiFetchMock.mockResolvedValueOnce(reply(200, { ...guard, counts: { ...counts, browser_origin_denied: -1 } })).mockResolvedValueOnce(reply(200, { ...usage, actualCostMicroUsd: 12 }));
    expect(await highlanderGuardFn()).toEqual({ guard: { state: 'error' }, usage: { state: 'error' } });
  });
  it('preserves expired session handling', async () => {
    apiFetchMock.mockRejectedValueOnce(new Error('OPENID_SESSION_ENDED'));
    await expect(highlanderGuardFn()).rejects.toThrow('OPENID_SESSION_ENDED');
  });
});

describe('highlanderProviderCostsFn', () => {
  const costs = { provider:'openrouter', scope:'process', durable:false, dayUtc:'2026-12-06', reportedGenerations:1, pendingGenerations:0, droppedObservations:0, reportedMicroUsd:1500, actualCostMicroUsd:null, rows:[] };
  it('reads reported cost through the authorized fixed route without claiming actual cost', async () => {
    apiFetchMock.mockResolvedValueOnce(reply(200, costs));
    expect(await highlanderProviderCostsFn()).toEqual({ state:'ok', value:costs });
    expect(apiFetchMock.mock.calls[0][0]).toBe('/api/admin/highlander-guard/provider-costs');
  });
  it('does not replace unknown amounts with zero or accept fake actual costs', async () => {
    apiFetchMock.mockResolvedValueOnce(reply(200, {...costs, actualCostMicroUsd: 100}));
    expect(await highlanderProviderCostsFn()).toEqual({state:'error'});
    apiFetchMock.mockResolvedValueOnce(reply(404, {}));
    expect(await highlanderProviderCostsFn()).toEqual({state:'unavailable'});
  });
});

describe('highlanderStudioReportFn', () => {
  const studio = {version:1,source:'studio_generation',scope:'generation_created_utc_day',dayUtc:'2026-12-06',generations:2,pending:1,completed:1,failed:0,refunded:0,netCreditsCharged:5,recordedQuoteUsd:0.5,actualCostUsd:null};
  it('reads authorized aggregate and rejects unsupported actual cost', async () => {
    apiFetchMock.mockResolvedValueOnce(reply(200, {...studio, privateField:'discard'}));
    expect(await highlanderStudioReportFn()).toEqual({state:'ok',value:studio});
    expect(apiFetchMock.mock.calls[0][0]).toBe('/api/admin/highlander-guard/studio');
    apiFetchMock.mockResolvedValueOnce(reply(200, {...studio,actualCostUsd:1}));
    expect(await highlanderStudioReportFn()).toEqual({state:'error'});
    apiFetchMock.mockResolvedValueOnce(reply(403,{}));
    expect(await highlanderStudioReportFn()).toEqual({state:'forbidden'});
  });
});
