import { useState } from 'react';
import { useRouteContext } from '@tanstack/react-router';
import { highlanderGuardFn, highlanderProviderCostsFn, highlanderStudioReportFn } from '@/server/highlanderGuard';

const labels = {
  browser_origin_denied: 'Origen no autorizado',
  generation_access_denied: 'Acceso a generación rechazado',
  two_factor_rate_limited: 'Límite de intentos de doble factor',
  finance_budget_denied: 'Presupuesto rechazado',
  finance_reconciliation_pending: 'Conciliación pendiente',
};
const messages = {
  forbidden: 'Acceso restringido al operador autorizado.',
  unavailable: 'Monitor desactivado o todavía no publicado.',
  error: 'No fue posible obtener datos válidos.',
};
const fmt = (value: number) => value.toLocaleString('es-CO');

export function GuardDashboard() {
  const { user } = useRouteContext({ from: '/_app' });
  const [data, setData] = useState<Awaited<ReturnType<typeof highlanderGuardFn>> | null>(null);
  const [costs, setCosts] = useState<Awaited<ReturnType<typeof highlanderProviderCostsFn>> | null>(null);
  const [studio, setStudio] = useState<Awaited<ReturnType<typeof highlanderStudioReportFn>> | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  async function refresh() {
    setBusy(true);
    setFailed(false);
    setData(null);
    setCosts(null);
    setStudio(null);
    try {
      const result = await highlanderGuardFn();
      setData(result);
      if (result.guard.state !== 'forbidden' && result.usage.state !== 'forbidden') {
        const costResult = await highlanderProviderCostsFn();
        setCosts(costResult);
        if (costResult.state !== 'forbidden') setStudio(await highlanderStudioReportFn());
      }
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section aria-label="Monitor GUARD y consumo" className="rounded-lg border border-(--cui-color-stroke-default) bg-(--cui-color-background-panel) p-4 sm:p-5">
      <h2 className="mb-2 font-semibold">HIGHLANDER · GUARD y consumo</h2>
      <p className="mb-3 text-sm text-(--cui-color-text-muted)">Consulta privada del operador. Datos parciales en memoria; se pierden al reiniciar. No es un registro contable ni una auditoría completa.</p>
      <details className="mb-3 text-sm">
        <summary>Identificador de mi cuenta administrativa</summary>
        <p className="mt-2 break-all font-mono text-xs">{user.id}</p>
        <p className="text-xs">Solo para configurar el acceso del operador. No es una contraseña ni una clave API.</p>
      </details>
      <button type="button" disabled={busy} onClick={() => void refresh()} className="rounded-md border border-(--cui-color-stroke-default) px-3 py-2 text-sm">
        {busy ? 'Consultando…' : 'Consultar monitores'}
      </button>
      <div aria-live="polite" className="mt-4">
        {failed && <p>No se pudo consultar. Comprueba tu sesión.</p>}
        {studio && (
          <div className="mb-5">
            <h3 className="font-medium">STUDIO · actividad y créditos</h3>
            {studio.state !== 'ok' ? <p>{messages[studio.state]}</p> : (
              <>
                <p className="text-sm">Generaciones creadas el {studio.value.dayUtc} (UTC): {fmt(studio.value.generations)}.</p>
                <p className="text-sm">Completadas: {fmt(studio.value.completed)} · Pendientes: {fmt(studio.value.pending)} · Fallidas: {fmt(studio.value.failed)} · Reembolsadas: {fmt(studio.value.refunded)}.</p>
                <p className="text-sm">Créditos descontados no reembolsados: {fmt(studio.value.netCreditsCharged)}.</p>
                <p className="text-sm">Cotizaciones registradas (incluye fallidas): {studio.value.recordedQuoteUsd === null ? 'no disponible' : 'USD ' + studio.value.recordedQuoteUsd.toFixed(4)}. Costo real: pendiente de conciliación.</p>
                <p className="text-xs">Solo registros Generation, no representa todas las funciones ni ingresos.</p>
              </>
            )}
          </div>
        )}
        {costs && (
          <div className="mb-5">
            <h3 className="font-medium">OpenRouter · costo reportado</h3>
            {costs.state !== 'ok' ? <p>{messages[costs.state]}</p> : (
              <>
                <p className="text-sm">Día UTC: {costs.value.dayUtc}. Importe parcial: {costs.value.reportedMicroUsd === null ? 'no disponible' : 'USD ' + (costs.value.reportedMicroUsd / 1000000).toFixed(6)}.</p>
                <p className="text-sm">Generaciones con importe: {fmt(costs.value.reportedGenerations)} · Pendientes: {fmt(costs.value.pendingGenerations)} · Descartadas: {fmt(costs.value.droppedObservations)}.</p>
                <p className="text-sm">No equivale a factura conciliada. Groq y STUDIO requieren conciliación adicional.</p>
                {costs.value.rows.length > 0 && <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead><tr><th scope="col">Usuario (ID)</th><th scope="col">USD reportados</th><th scope="col">Generaciones</th></tr></thead>
                    <tbody>{costs.value.rows.slice(0,25).map(row => <tr key={row.user}><td className="font-mono text-xs">{row.user}</td><td>{(row.reportedMicroUsd / 1000000).toFixed(6)}</td><td>{fmt(row.generations)}</td></tr>)}</tbody>
                  </table>
                </div>}
              </>
            )}
          </div>
        )}
        {data && (
          <div className="flex flex-col gap-5">
            <div>
              <h3 className="font-medium">Seguridad · ventana de 60 segundos</h3>
              {data.guard.state !== 'ok' ? <p>{messages[data.guard.state]}</p> : (
                <>
                  <p className="text-xs">Inicio UTC: {data.guard.value.windowStart}</p>
                  <dl className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {Object.entries(data.guard.value.counts).map(([key, value]) => (
                      <div key={key}><dt className="text-sm">{labels[key as keyof typeof labels]}</dt><dd className="font-semibold">{fmt(value)}</dd></div>
                    ))}
                  </dl>
                  <p className="mt-2 text-sm">Alertas por umbral: {data.guard.value.alerts.length}</p>
                  {data.guard.value.alerts.map((alert) => (
                    <p key={alert.type} className="text-sm">{labels[alert.type]}: {fmt(alert.count)} / umbral {fmt(alert.threshold)}</p>
                  ))}
                </>
              )}
            </div>
            <div>
              <h3 className="font-medium">FINANCE · consumo observado</h3>
              {data.usage.state !== 'ok' ? <p>{messages[data.usage.state]}</p> : (
                <>
                  <p className="text-sm">Día UTC: {data.usage.value.dayUtc}. Usuarios observados: {fmt(data.usage.value.rows.length)} (no equivale a usuarios activos totales).</p>
                  <p className="text-sm">Entradas faltantes: {fmt(data.usage.value.missingEntries)} · Observaciones descartadas: {fmt(data.usage.value.droppedObservations)}.</p>
                  <p className="my-2 text-sm">Costo real, ingresos y rentabilidad: no disponibles. No se calculan a partir de tokens sin tarifa y conciliación.</p>
                  {data.usage.value.providerUsage && data.usage.value.providerUsage.length > 0 && (
                    <div className="my-3 overflow-x-auto">
                      <h4 className="text-sm font-medium">Tokens por proveedor y modelo (parcial)</h4>
                      <table className="w-full text-left text-sm">
                        <thead><tr><th scope="col">Proveedor / modelo</th><th scope="col">Entrada</th><th scope="col">Salida</th></tr></thead>
                        <tbody>{data.usage.value.providerUsage.map((row) => (
                          <tr key={JSON.stringify([row.provider,row.model])}><td>{row.provider} / {row.model}</td><td>{fmt(row.reportedInputTokens)}</td><td>{fmt(row.reportedOutputTokens)}</td></tr>
                        ))}</tbody>
                      </table>
                    </div>
                  )}
                  {data.usage.value.rows.length === 0 ? <p>No se observaron consumos en este proceso.</p> : (
                    <div className="overflow-x-auto">
                      <p className="text-xs">Primeros 25 usuarios por tokens de entrada reportados.</p>
                      <table className="w-full text-left text-sm">
                        <thead><tr><th scope="col">Usuario (ID)</th><th scope="col">Entrada</th><th scope="col">Salida</th><th scope="col">Observaciones</th></tr></thead>
                        <tbody>{data.usage.value.rows.slice(0, 25).map((row) => (
                          <tr key={row.user}><td className="py-1 pr-3 font-mono text-xs">{row.user}</td><td>{fmt(row.reportedInputTokens)}</td><td>{fmt(row.reportedOutputTokens)}</td><td>{fmt(row.observations)}</td></tr>
                        ))}</tbody>
                      </table>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
