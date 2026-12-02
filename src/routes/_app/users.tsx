import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { createFileRoute } from '@tanstack/react-router';
import { useCapabilities } from '@/hooks';
import { SystemCapabilities } from '@/constants';
import { AccessDenied } from '@/components/shared';
import { highlanderUsersFn } from '@/server/highlanderUsers';

export const Route = createFileRoute('/_app/users')({
  component: UsersRoute,
});

function UsersRoute() {
  const { hasCapability } = useCapabilities();
  if (!hasCapability(SystemCapabilities.READ_USERS)) return <AccessDenied />;
  return <UserDirectory />;
}

function UserDirectory() {
  const { user, tenantId } = Route.useRouteContext();
  const [offset, setOffset] = useState(0);
  const query = useQuery({
    queryKey: ['highlander-users', user.id, tenantId, offset],
    queryFn: () => highlanderUsersFn({ data: { offset } }),
    staleTime: 0,
    gcTime: 0,
    retry: false,
  });
  const button = 'rounded-md border border-(--cui-color-stroke-default) px-3 py-2 disabled:opacity-40';
  return (
    <section className="flex flex-col gap-4 p-4 sm:p-6" aria-label="Usuarios registrados">
      <h2 className="text-xl font-semibold">Usuarios registrados</h2>
      <p className="text-sm text-(--cui-color-text-muted)">Consulta de solo lectura. No modifica cuentas.</p>
      {query.isPending && <p role="status">Cargando usuarios…</p>}
      {query.isError && (
        <div role="alert" className="flex flex-col gap-2">
          <p>No se pudo consultar el directorio. Comprueba la conexión y los permisos.</p>
          <button type="button" className={button} onClick={() => void query.refetch()}>Reintentar</button>
        </div>
      )}
      {!query.isError && query.data && (
        <>
          <p className="text-sm">Total registrado: {query.data.total}</p>
          <div className="overflow-x-auto rounded-lg border border-(--cui-color-stroke-default)">
            <table className="w-full text-left text-sm">
              <thead><tr><th scope="col" className="p-3">Nombre</th><th scope="col" className="p-3">Correo</th><th scope="col" className="p-3">Rol</th></tr></thead>
              <tbody>
                {query.data.users.map((u) => (
                  <tr key={u.id} className="border-t border-(--cui-color-stroke-default)">
                    <td className="p-3">{u.name || '—'}</td><td className="p-3 break-all">{u.email || '—'}</td><td className="p-3">{u.role}</td>
                  </tr>
                ))}
                {query.data.users.length === 0 && <tr><td colSpan={3} className="p-3">No hay usuarios en esta página.</td></tr>}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={button} disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - 25))}>Anterior</button>
            <button type="button" className={button} disabled={offset + query.data.limit >= query.data.total} onClick={() => setOffset(offset + 25)}>Siguiente</button>
            <button type="button" className={button} onClick={() => void query.refetch()}>Actualizar</button>
          </div>
        </>
      )}
    </section>
  );
}
