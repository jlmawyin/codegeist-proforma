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
