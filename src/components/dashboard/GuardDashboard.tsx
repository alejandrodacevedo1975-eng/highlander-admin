import { useState } from 'react';
import { highlanderGuardFn } from '@/server/highlanderGuard';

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
  const [data, setData] = useState<Awaited<ReturnType<typeof highlanderGuardFn>> | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  async function refresh() {
    setBusy(true);
    setFailed(false);
    setData(null);
    try {
      setData(await highlanderGuardFn());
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
      <button type="button" disabled={busy} onClick={() => void refresh()} className="rounded-md border border-(--cui-color-stroke-default) px-3 py-2 text-sm">
        {busy ? 'Consultando…' : 'Consultar monitores'}
      </button>
      <div aria-live="polite" className="mt-4">
        {failed && <p>No se pudo consultar. Comprueba tu sesión.</p>}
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
