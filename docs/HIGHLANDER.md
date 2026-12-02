# HIGHLANDER ADMIN — fase 1

Panel independiente; no altera el repositorio ni la base de datos de HIGHLANDER AI. Fork de LibreChat Admin Panel: se conserva su licencia y la autenticación original.

## Qué incluye
- Marca HIGHLANDER y diseño adaptable.
- Directorio paginado de usuarios en solo lectura; el backend exige ACCESS_ADMIN y READ_USERS.
- Simulador manual de ingresos/gastos, sin persistencia ni datos financieros reales.
- Configuración, roles, grupos y permisos originales, sujetos a compatibilidad del backend.

El servidor HIGHLANDER usa LibreChat v0.8.6-rc1. Las rutas de usuarios permiten GET y búsqueda; creación y eliminación administrativas no están habilitadas. No se cambia esa protección. La compatibilidad de todas las otras funciones debe probarse con la instancia real.

## Compilación
El workflow Build HIGHLANDER ADMIN instala con el lockfile, compila, verifica TypeScript y ejecuta Vitest. Publica dist y SHA como artefacto (no incluye dependencias runtime ni secretos). El fork puede requerir habilitar GitHub Actions desde la pestaña Actions.

## Prueba local (solo después de CI)
Requiere Bun compatible y dependencias instaladas. No compilar en el teléfono si no hay memoria disponible. Copiar .env.example a .env; generar SESSION_SECRET aleatorio de al menos 32 caracteres de manera local. Configurar API_SERVER_URL y VITE_API_BASE_URL al backend existente (http://127.0.0.1:3080 si ambos están en el mismo entorno), PORT=3000 y SESSION_COOKIE_SECURE=false solo para prueba HTTP local. El servidor original puede escuchar en todas las interfaces; mantenerlo aislado, no publicar el puerto ni abrir un túnel. En producción usar HTTPS y cookie Secure.

Comprobar /health, login de administrador, rechazo de usuario ordinario, directorio y permisos. No introducir credenciales en GitHub. No conectar a producción sin estas pruebas.

## Fases siguientes
Suscripciones, asignación de planes, facturación e idempotencia de webhooks, contabilidad por proveedor, presupuestos atómicos aplicados por el backend antes de cada consumo, auditoría, publicidad y referidos. No simular estas prestaciones como operativas. No publicar proyecciones privadas de inversores en este repositorio.
