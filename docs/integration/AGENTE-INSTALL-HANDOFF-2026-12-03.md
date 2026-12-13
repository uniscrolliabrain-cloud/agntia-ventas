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

## Macroturno de código · 2026-12-03

- Base inspeccionada: `5e6307cca2bb6f1bf458fa2bcee4c67178e9a9dc`.
- Paquete declarativo: `@agntia-install/agntia-ventas`, en `integration/agente-module`. Expone el manifiesto y calcula huellas de artefactos previamente construidos. El host conserva registro, identidad, permisos, auditoría y ejecución.
- Fuentes reutilizadas: `packages/sales/src/index.ts`, `packages/sales/src/bridge.ts`.
- Estado: DECLARED. Pendientes las pruebas en consumidor aislado, la certificación y la decisión GO/NO_GO.
- Pendiente de integración: certificar los tarballs compilados y las declaraciones en el consumidor. El registro y la autorización del bridge requieren wiring en el host.

### Conectores y acciones manuales

- **CRM comercial**. Proveedor, cuenta, scopes, permisos, secretos y prueba controlada se deben fijar con el operador tras elegir el adaptador. Estado DECLARED. Sin credenciales configuradas.

### Empaquetado y rollback

Construir el paquete declarativo con `npm pack ./integration/agente-module --ignore-scripts`. En el macroturno de verificación, instalar el tarball en un consumidor temporal e importar `@agntia-install/agntia-ventas`. Para revertir el ensayo, quitar la dependencia y restaurar el lockfile desde el punto de partida del consumidor. Los artefactos de servicio usan sus mecanismos nativos. La huella SHA-256 identifica bytes y requiere cotejo con procedencia fiable antes de instalar.

Para el conjunto de servicio, con las dependencias de desarrollo del workspace ya disponibles, usar `node integration/agente-module/pack-service.mjs <directorio-de-salida-nuevo>`. El script compila ESM/tipos en staging, resuelve referencias de workspace a las versiones del conjunto y empaqueta los tarballs sin scripts de ciclo de vida. Instalar el conjunto completo en el consumidor temporal. Conservar su lockfile para repetir el ensayo.

## Macroturno de verificación · 2026-12-03

- **GO condicionado.** Typecheck y suites pnpm recursivas pasaron. Se ajustó el empaquetador para resolver TypeScript y tipos desde el workspace y conservar tipos de dependencias en staging. Los tres tarballs se instalaron y sales se importó en consumidor temporal.
- Base de campaña en GitHub: `424593b9240cc458d269a5aa6294867c6870b7d3`.
- Evidencia común: Empaquetado npm del módulo declarativo, instalación offline en un consumidor temporal, importación ESM, estados deshabilitados, huellas reproducibles con ficheros sintéticos, rechazo de entradas inválidas y retirada del paquete comprobados.
- Pendiente: Verificar proyección de eventos, autorización y reconciliación con el padre. Mantener el CRM deshabilitado.
- La calificación corresponde al alcance indicado. La integración con el registro y las autorizaciones de agente queda pendiente. Sin cambios de estado en el host, conectores reales ni despliegue.
