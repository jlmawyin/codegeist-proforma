# Codegeist 2026 · Proforma inteligente en Forge

App Forge para **Codegeist 2026** (Atlassian, Devpost): la «proforma inteligente» de Jorge rehecha como **dos agentes Rovo sobre la misma oferta**.

## Idioma
- Con Jorge se habla en **español**.
- Todo lo que ven los jueces va en **inglés**: app, manifest, textos de los agentes, páginas de Confluence, video, descripción de Devpost, README público.

## Reglas que no se rompen
1. **El agente nunca pone precios.** Solo el vendedor los da. Como mucho propone uno de una proforma ya aprobada y pide confirmación.
2. **Todos los totales los calcula el motor determinista** (`app/src/engine/quote.js`), nunca la IA. La referencia es la lógica de `quote.mjs` de la plantilla de proforma de Jorge (fuera de este repositorio): esa plantilla **solo se lee, nunca se modifica**.
3. **La app decide qué falta; el agente solo pregunta.** La lista de datos obligatorios es determinista (`app/src/engine/checklist.js`). El agente pregunta de tres en tres y no puede cerrar mientras falte un dato.
4. Un **validador** comprueba que cada cifra del texto coincida con el motor. Una **auditoría** antes de enviar revisa fechas viejas, condiciones repetidas y nombres internos filtrados.
5. El conocimiento del vendedor experto **solo crece con lo que el vendedor aprueba**.
6. **Demo solo con datos inventados** (empresa de eventos ficticia, boda para 100 invitados). Nunca datos de clientes reales; nunca mezclar datos de clientes.
7. **No usar LLM de Forge** (se cobran al desarrollador). La IA es Rovo.

## Seguridad y aprobaciones
- No leer archivos `.env` ni escribir tokens o contraseñas. **Jorge hace `forge login` él mismo.**
- `forge site provision` solo con confirmación explícita de Jorge (un solo sitio de prueba activo, 90 días).
- Formularios, publicaciones, envío al Marketplace y envío en Devpost: **Jorge los hace o los aprueba por escrito**.
- Remoto: GitHub **público** `jlmawyin/codegeist-proforma` (Jorge lo decidió el 21-dic). Los commits usan el correo noreply de GitHub; no subir rutas locales, datos personales ni notas de otros proyectos.
- No tocar carpetas fuera de este repositorio.

## Estructura
- `app/`: la app Forge (manifest, funciones, prompts de los agentes, motor).
- `app/src/engine/`: motor puro sin dependencias de Forge (cálculo, lista obligatoria, validador, auditoría). Se prueba con `node --test`.
- `app/src/actions/`: funciones de las acciones Rovo (envuelven el motor y el almacenamiento).
- `app/prompts/`: instrucciones de los agentes.
- `docs/`: notas de verificación (qué se comprobó, dónde y cuándo).

## Comandos
- Pruebas del motor: `cd app && npm test`
- Lint del manifest: `cd app && forge lint`
- Desplegar a desarrollo: `cd app && forge deploy -e development`
- Instalar en el sitio de prueba: `cd app && forge install -e development` (Jorge elige el sitio)
- Ver registros: `cd app && forge logs -e development`

## Calendario
- Corte **domingo 13-dic**: el armador pide los datos que faltan de la boda y guarda al menos un rubro con precio calculado por la app; revisar si el sitio ofrece agente Rovo en el centro de ayuda.
- 14–16 dic núcleo del armador · 17 enlace de instalación y vendedor experto · 18 circuito, MCP y Marketplace · 19–20 video · 21 envío.
- Límite interno: **22-dic 10:00 ECT**. Oficial: 22-dic 15:00 ECT.

## Datos de Forge verificados (10-dic-2026, developer.atlassian.com)
- `rovo:agent`: `key`, `name` (≤30 car.), `prompt` (texto o `resource:clave;ruta`), `conversationStarters`, `actions`, `followUpPrompt`, `icon`. Aparece en el chat de Rovo de Jira y Confluence, en la barra de IA del editor y en automatizaciones. La página no menciona JSM ni centro de ayuda.
- `action`: `key`, `name`, `function`, `actionVerb` (GET/CREATE/UPDATE/DELETE/TRIGGER), `description`, `inputs` (string/integer/number/boolean). La función recibe `(payload, context)`; las entradas van en la raíz del payload y `context` trae `cloudId`, `accountId` y el contexto de Jira o Confluence. Las entradas las extrae el LLM: no se usan para autorizar. Límite de 5 MB.
- `rovo:mcp` (Preview): uno por app, `name` ≤30 car., `tools` = claves de acciones (≤50, clave <64 car.). Desde el **5-ene-2027** exige `app.rovo` con `tag` (≤8), `description` (≤100) y `keywords` (suma ≤50 car.).
