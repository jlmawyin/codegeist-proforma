# Verificaciones (qué se comprobó, dónde y cuándo)

## 10-dic-2026 · developer.atlassian.com
- `rovo:agent` (actualizada 2-oct-2026): `name` ≤30, `description` ≤255, starters ≤85 car. (esquema local de Forge CLI 14.2). Superficies: chat de Rovo en Jira y Confluence, barra de IA del editor, automatizaciones. **No menciona JSM ni centro de ayuda.**
- `action` (3-ago-2026): ≤10 entradas por acción (esquema), descripción ≤255, tipos string/integer/number/boolean. `(payload, context)`; `context.accountId`. Las entradas las extrae el LLM: no autorizar con ellas. Las automatizaciones no invocan CREATE/UPDATE/DELETE/TRIGGER.
- `rovo:mcp` (24-nov-2026): Preview, uno por app, `name` ≤30, `tools` ≤50. Desde 5-ene-2027 exige `app.rovo` (`tag` ≤8, `description` ≤100, `keywords` suma ≤50). **Forge CLI 14.2 no tiene `app.rovo` en su esquema**: hace falta CLI 16.x, que exige Node ≥24.22.1 (hay 24.15.0).
- No se encontró en la doc el fallo de herramientas MCP con apps Jira+Confluence. Pendiente de comprobar en el sitio.
- KVS `@forge/kvs` (25-nov-2026): valor ≤240 KiB, clave ≤500, `storage:app`.
- **App compatibility (30-oct-2026): las apps multi-producto (Jira + Confluence) solo se pueden listar en Marketplace como de pago; no se admiten listados gratuitos.** Una app de un solo producto sí puede ser gratuita.
- No verificado aún: alcances exactos de Confluence v2 (crear página) y JSM (comentario interno). La página de referencia no devolvió esas secciones.
- Devpost (codegeist2026.devpost.com) devuelve 403 a lecturas automáticas: las reglas se verificaron en la sesión de origen.

## 13-dic-2026 · despliegue
- Developer Space `jlmawyin` creado (id c52113b4-e969-47ee-a2de-66df1d0f6037). No admite apps «personales»: la app se registró en el espacio.
- App «Quote Agents» registrada (`ari:cloud:ecosystem::app/ed953895-71c2-40af-9d74-53992f96a9f3`), desplegada en development (versión 2.0.0, elegible para Runs on Atlassian) e instalada en Confluence de `one-atlas-gzli.atlassian.net` (sitio de prueba activo, vence 2027-03-13).
- `forge site provision` tardó más que la espera del CLI; volver a ejecutarlo solo muestra el sitio existente.

## 21-dic-2026 — prueba en vivo completa (sitio one-atlas-gzli, entorno development)
- Quote Builder en Rovo chat (Confluence): Q-1001 boda 100 invitados. Preguntó de 3 en 3; cada guardado pidió "Please review / Confirm".
- Cifras de la app en vivo = pruebas locales: subtotal $6,400, impuesto 8 % $512, total $6,912, depósito $2,073.60, 2 cuotas de $2,419.20, DJ $5,130 (ahorro $1,782).
- publish-quote creó la página en el espacio MAR (id 4882435) con estado "Awaiting seller approval"; approve-quote la pasó a "Approved by seller".
- Expert Seller: dio ahorro $1,782 y totales correctos; la pregunta del vino fue a ask-seller (BQ-1001-1).
- Circuito de conocimiento: Quote Builder listó BQ-1001-1, el vendedor respondió con addToOffer=true y la FAQ apareció en la página aprobada.
- Rovo respondió en español por el idioma de la cuenta: para el video, poner el perfil en inglés.
- No comprobado en vivo: si Expert Seller llama de verdad a verify-answer (acción GET, sin tarjeta de confirmación y sin logs).
- JSM: el ajuste "Agente Rovo" del centro de ayuda muestra "No agents found"; solo admite agentes creados en Studio y solo para clientes con cuenta Atlassian. Plan B (Expert Seller en Rovo chat) es el principal.
- Producción: desplegado 21-dic (v2.0.0 en production). Distribución: "Not sharing"; para el enlace hay que editar los controles de distribución (formulario de Jorge).
- Forge CLI 16.1 se instala pero no arranca con Node 24.15 (pide ^24.22.1); se volvió a 14.2.
- 21-dic: distribución en «Sharing with anyone» con producto Confluence. Se usaron empresa somospanas.com, soporte hola@somospanas.com, la privacidad y los términos en GitHub, y la casilla «sí guarda datos personales» (por los ID de cuenta de Atlassian). Jorge lo autorizó por escrito. El enlace de instalación se generó y está en docs/INSTALL.md.
