# AG10 — Entrega MT04
Código final: 0e400d0971426a4c0663187d9174e6525e9e
Rama: campaign/dogfooding-01/ag10
Repo: uniscrolliabrain-cloud/agntia-ventas
## Evidencia
CI run 49532933830, SHA 3974952787895e6b241c67cc927585537f82100b: instalación y typecheck PASS; sales 181/181 (18 suites); contracts 12/12, domain 14/14, identity 31/31, persistence 39/39; API 42/44. Dos fallos portal.test.ts por expiración de fixture 2026-12-15 10:00Z contra reloj real. MT04 congela únicamente Date en tests de portal, sin alterar validación productiva. Reejecución del SHA final pendiente.
## Inventario y consumo
- prepareSalesBrief / prepareVerifiedSalesBrief: procedural.ts, procedural-evidence.ts; origen f79ddf48 y 573af51b; SDK exportado, evidencia host-resolved. ID nativo de registro y alias no verificados.
- salesPresentation / prepareVerifiedSalesPresentation: mismas rutas y origen; recibos confirmados. ID nativo y alias no verificados.
- calculate / sales.quote.calculate: quote-sdk.ts, capability-package.ts; origen 6e0b3460 y 2ff45d43; factory C8 exportada y declarada, sin activación. Host debe suministrar puerto de autoridad y verificar recurso/actor/mandato, no usar snapshots del modelo.
- Distribución: integration/agente-module/pack-service.mjs, verify-consumer.mjs, CI. Paquetes @agntia-ventas/contracts, domain, sales v0.1.0; artefactos y digest efectivos pendientes de CI verde. No pins ficticios.
## Pasos
pnpm install --frozen-lockfile; pnpm run typecheck; pnpm run test; node integration/agente-module/pack-service.mjs <directorio nuevo>; instalar los tres tarballs en consumidor aislado y ejecutar verify-consumer.mjs según CI. Validar factory contra loader C8 real y conectar puerto autorizado; reconciliar IDs/aliases con AG12. No grants automáticos ni efectos externos.
## Estado
Handoff parcial de aceptación, no certificado ni instalado. Inventario de capacidades del carril indicado, no catálogo exhaustivo del servicio. No merge ni despliegue. Orquestador debe comprobar CI del SHA final, digests y pins, conexión y autoridad real, registro y bundle. 
