# widget

The embeddable chat widget. Builds to one self-contained IIFE that customers load with a single `<script>` tag on their own website.

Read the root `CLAUDE.md` first.

## The constraint that governs everything here

**This code runs on someone else's website, inside a page we do not control.** That makes every dependency and every global a liability. Concretely:

- **Everything bundles in.** React is inlined into the IIFE (`vite.config.ts`, `formats: ['iife']`, `cssCodeSplit: false`). Never add an external CDN dependency, never assume a global the host page might not have, and never add a peer dependency expecting the host to provide it.
- **Never fetch anything except the configured API URL.** No analytics, no font CDN, no external images. Customers inspect what our script talks to, and an unexpected host is a trust problem and a CSP failure.
- **Every CSS class is `cf-` prefixed.** Styles are injected as a string from `embed.tsx`. An unprefixed class name will collide with the host page's stylesheet in one direction or the other. The host's CSS reset can still reach us — set properties explicitly rather than relying on browser defaults.
- **Keep the bundle small.** It loads on every page view of every customer's site. A heavy dependency is a real cost imposed on them.

## Behaviour

- Auto-initializes from `script[data-bot-id]`; also reads `data-api-url`.
- Mounts into `#chatflow-widget-root`, which it creates.
- Session ID persists in `localStorage` under `cf_session_${botId}`.
- Fetches `/api/widget/:botId/config` for theming and falls back to hardcoded defaults if that request fails. **Keep that fallback working** — a config outage should degrade to a plain widget, not a broken page.
- Full-screen at 480px and below. The launcher is hidden while open there, because it covered the send button.

## Look and accessibility

- **The customer picks the brand colour, so never hardcode text on top of it.** Use `readableOn(primaryColor)`, which returns dark or white text. The dashboard preview has a copy; change both together.
- **Keep the input at 16px.** iOS Safari zooms the host page when a smaller input is focused.
- **Keep it usable by keyboard:** opening focuses the input, Escape closes, and focus returns to the launcher.
- Animations must respect `prefers-reduced-motion`.

## Changing the widget

A release restyles the chat on every customer's live site at once. Call out visual changes in the pull request.


The build output must be regenerated for changes to appear: `pnpm --filter @chatflow/widget build`. The server serves the built file from `packages/widget/dist` via `/widget`. A dev-server change alone does nothing for the embed.

Widget config lives on the bot (`IWidgetConfig` in the server's `bot.model.ts`). Adding a themeable property means touching the Mongoose sub-schema, the zod schema, the customization form in the dashboard, and the render here.

## Error handling

Fail quietly and visibly-but-politely. This is a third party's marketing site — an uncaught exception or a raw error string in the panel reflects on them. Quota and rate-limit responses (402, 429) should render as a friendly "temporarily unavailable" message, never as an error code.
