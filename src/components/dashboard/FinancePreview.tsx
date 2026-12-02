import { useState } from 'react';

export function FinancePreview() {
  const [sales, setSales] = useState('');
  const [expenses, setExpenses] = useState('');
  const [fees, setFees] = useState('');
  const inputs = [
    { label: 'Facturación mensual (COP)', value: sales, set: setSales },
    { label: 'Gastos operativos (COP)', value: expenses, set: setExpenses },
    { label: 'Comisiones e impuestos indirectos (COP)', value: fees, set: setFees },
  ];
  const amounts = inputs.map(({ value }) => Number(value));
  const valid = inputs.every(({ value }) => value.trim() !== '') &&
    amounts.every((value) => Number.isFinite(value) && value >= 0 && value <= Number.MAX_SAFE_INTEGER);
  const net = amounts[0] - amounts[1] - amounts[2];
  return (
    <section aria-label="Simulador financiero" className="rounded-lg border border-(--cui-color-stroke-default) bg-(--cui-color-background-panel) p-4 sm:p-5">
      <h2 className="mb-2 font-semibold">HIGHLANDER · Simulador financiero</h2>
      <p className="mb-4 text-sm text-(--cui-color-text-muted)">Estimación manual. No son ingresos reales ni datos de clientes. Los datos no se guardan.</p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {inputs.map(({ label, value, set }) => (
          <label key={label} className="flex min-w-0 flex-col gap-1 text-sm">
            {label}
            <input type="number" min="0" step="1" inputMode="numeric" value={value} onChange={(event) => set(event.target.value)} className="w-full rounded-md border border-(--cui-color-stroke-default) bg-(--cui-color-background-default) p-2" />
          </label>
        ))}
      </div>
      <p aria-live="polite" className="mt-4 font-semibold">{valid ? 'Resultado operativo estimado: ' + net.toLocaleString('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }) : 'Introduce los tres importes para calcular.'}</p>
      <p className="mt-4 text-sm text-(--cui-color-text-muted)">Pendiente de integración: suscripciones, pagos, costes de API medidos, límites de consumo, referidos y publicidad.</p>
    </section>
  );
}
