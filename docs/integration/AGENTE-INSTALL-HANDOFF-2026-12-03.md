# Mini auditoría y campaña de instalación — agntia-ventas
Fecha: 2026-12-03. Auditoría estática, sin tests ejecutados. No modifica agente.

## Evidencia de código
monorepo pnpm Node22, raíz private:true, scripts recursivos; README afirma documentation_only pero package muestra estructura de desarrollo. Fuente: README y package.json de main (si existe). No se ha certificado ejecución.

## Diagnóstico
El objetivo inmediato es que el módulo sea instalable/registrable, no completar toda la vertical. Mantener capacidades no verificadas deshabilitadas. Revisar SHAs y contratos del host antes de modificar archivos.

## Campaña propia por oleadas y patchsets
- P0 AUDIT: inventariar main, ramas exclusivas, manifests, exports, dependencias, scripts, endpoints, CI y compatibilidad del padre solo lectura. Entregar matriz con archivos y hunks concretos.
- PS1 inspeccionar packages y ramas de fábrica
- PS2 manifest y SDK en paquete independiente
- PS3 bridge comercial
- PS4 smoke sin CRM real.
- P5 CERT: typecheck, build, tests, instalación en proyecto consumidor temporal, healthcheck, aislamiento de tenant, rollback y GO/NO_GO. No usar tokens reales ni publicar/desplegar.

## Matriz de conectores a completar
Por cada SOP/capacidad: Composio si ofrece integración adecuada; MCP si aporta contrato estable; API directa cuando sea necesaria. Registrar proveedor, herramienta, OAuth scopes, cuenta manual, secretos, prueba dry-run y habilitación. No asumir disponibilidad.

## Prompt Codex
Trabaja solo en agntia-ventas. Audita código actual y ramas antes de crear archivos, evitando duplicados. Diseña hunks/patchsets P0-P5 y ejecuta cambios seguros en este repo; usa agente solo como referencia de lectura, nunca lo edites. Documenta paquete o servicio consumible, contrato de instalación idempotente, manifiesto de capacidades y pruebas. No habilites acciones externas ni declares GO sin evidencia. Si hay incompatibilidad con el host, registra bloqueo y contrato solicitado.
