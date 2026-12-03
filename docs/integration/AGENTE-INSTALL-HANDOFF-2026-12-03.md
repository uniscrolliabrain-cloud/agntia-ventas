# Preparación de instalación en agente — agntia-ventas

Fecha: 2026-12-03. Documento de handoff; no certifica instalación ni modifica el repositorio padre.

## Evidencia inicial
DOCUMENTATION_ONLY en main; 42 campañas no iniciadas. Fuente inicial: README.md de main. Verificar código, ramas y pruebas antes de afirmar compatibilidad.

## Brecha principal
Crear SDK, API y adaptadores CRM.

## Contrato objetivo sin tocar agente
Preparar en ESTE repositorio: (1) manifest versionado de dominio/capacidades/SOPs con estados DECLARED, INSTALLED, CONNECTED, VERIFIED, ENABLED; (2) SDK o adaptador HTTP/Hono instalable y exportaciones tipadas; (3) adaptador host que use las interfaces existentes del padre, sin duplicar kernel, identidad, aprobaciones ni runtime; (4) healthcheck, dry-run, tests de contrato, instalación limpia y desinstalación; (5) mapa de proveedores Composio/MCP/APIs directas, scopes, cuentas y secretos, sin guardar credenciales; (6) guía reproducible de consumo desde agente y compatibilidad de versiones.

## Encargo a Codex (solo este repositorio)
1. Inspecciona main y ramas con código exclusivo, package manifests, SDK, API, CI y documentación; identifica commit SHA.
2. Consulta el contrato público del padre agente en modo SOLO LECTURA. No escribas ni crees PRs en agente.
3. Produce matriz de capacidades: implementada, probada, conectada, bloqueada; separa simulaciones de efectos reales.
4. Diseña oleadas y patchsets: P0 inventario y compatibilidad; P1 manifiesto y exports; P2 adaptador/instalador idempotente; P3 conectores por proveedor; P4 pruebas y evidencia. Enumera archivos y hunks antes de modificar código.
5. Implementa únicamente lo seguro en este repo, con pruebas, sin credenciales, sin despliegue y sin activar efectos reales. Si el padre requiere cambios, documenta un requisito de interfaz; NO lo modifiques.
6. Entrega comandos exactos de instalación, prueba y rollback, más GO/NO_GO con bloqueos reales.

**Regla:** instalar un módulo no habilita automáticamente sus capacidades. Fail-closed, tenant isolation, permisos y auditoría pertenecen al host.
