# Roadmap empresarial (frontend + backend)

## Mejoras ya implementadas en este repositorio

- Gobierno de datos local:
  - Exportar respaldo JSON.
  - Importar respaldo JSON con saneamiento.
  - Restablecer datos con confirmación.
- Trazabilidad:
  - Auditoría local de eventos críticos (creación/borrado de registros, cambios clave, import/export/reset).
- Endurecimiento de integridad:
  - Sanitización numérica no negativa en mutaciones de estado.
  - Carga robusta desde localStorage.
- Seguridad operativa UX:
  - Confirmaciones explícitas para acciones destructivas.

## Pendientes para nivel corporativo (requieren backend/infra)

1. Autenticación y autorización (RBAC)
   - SSO/OAuth2
   - Roles por sede (owner, gerente, supervisor, operador)

2. Persistencia central multiusuario
   - API backend versionada
   - Base de datos relacional (PostgreSQL)
   - Soporte multi-sede / multi-tenant

3. Auditoría inmutable y cumplimiento
   - Registro de cambios en servidor
   - Historial con actor, IP, motivo y diff
   - Políticas de retención y borrado

4. Seguridad y hardening
   - Gestión de secretos
   - Rate limit, CSRF, secure session cookies
   - Cifrado en tránsito y en reposo

5. Observabilidad y operación
   - Métricas, logs estructurados, trazas
   - Alertas de salud y errores
   - Backups automáticos con prueba de restore

6. Calidad y despliegue
   - Testing E2E + integración
   - CI/CD con quality gates
   - Rollback y despliegue progresivo

## Siguiente fase recomendada

- Construir backend en Node.js/TypeScript (Fastify o NestJS) + PostgreSQL + Prisma.
- Migrar de localStorage a API gradualmente manteniendo el frontend actual.
- Activar autenticación y roles como primer hito de producción real.
