# dashboard

React 19 + Vite SPA where customers manage their bots. Everything is auth-gated except the landing page (`pages/LandingPage.tsx`) and the sign-in, sign-up and password reset pages.

Read the root `CLAUDE.md` first.

## Stack and conventions

- **TanStack Query owns all server state.** Data fetching, caching, and invalidation go through hooks in `hooks/`. Do not `useState` server data or call `api` directly from a component.
- **Zustand owns client state only** (`stores/auth.store.ts`) — the auth token and current user. Nothing that belongs to the server.
- **All HTTP goes through `lib/api.ts`.** The axios instance attaches the bearer token and redirects to `/login` on a 401. Bypassing it means an unauthenticated request that fails confusingly.
- **TailwindCSS v4** via the Vite plugin. There is no `tailwind.config.js`; theme tokens are in the CSS. See Design below.
- Mutations report outcomes with `react-hot-toast`.

## Design

The audience is small business owners, and the idea behind the look is *answers you can trace to their source*.

- **Use the tokens and shared classes in `index.css`** (`panel`, `field`, `link`, `icon-button`, `surface-*`, `primary-*`) rather than introducing new colors.
- **`signal` (marigold) means one thing only:** content that came from, or is being read from, the customer's sources. Never use it as a general accent. Warnings are `orange-300`, errors `rose-300`.
- **Reuse before building:** `Button` / `buttonClass` (for links styled as buttons), `Input`, `Modal`, `StatusBadge`, `PageLoader`, `BotList`, `AuthLayout`.
- **Use `Modal` for dialogs.** It is a native `<dialog>`, so the browser handles Escape, the focus trap and focus return. Don't add `role="dialog"`, a focus trap or an Escape handler.
- **Prefer rows in one panel to a grid of cards.** No gradient text, glass effects, all-caps labels or emoji as icons.
- **Motion is CSS only and must respect `prefers-reduced-motion`.** `framer-motion` was removed; don't add it back.
- **Fonts are bundled through `@fontsource-variable`.** Don't load them from a font CDN.
- **Accessibility floor:** a label on every input, `aria-label` on icon-only buttons, visible focus, text contrast of at least 4.5:1.
- **Show the real reason when something fails**, such as a document's `errorMessage` in full. The owner needs it to fix the problem. Widget visitors never see it.
- **Say passages were "given to" the bot, not "used".** Retrieval always returns its closest matches, relevant or not.
- Check changed screens at desktop and phone (390px) widths.

## Adding a feature that talks to the API

1. Add the hook in `hooks/` — `useQuery` for reads, `useMutation` + `invalidateQueries` for writes.
2. Add the type in `types/index.ts`, mirroring the server's response shape.
3. Build the component; handle `isLoading` (`PageLoader` / `Spinner`) and the empty state.

Empty states should name the next action ("Create your first bot"), not just report emptiness. They are the main onboarding surface right now.

## Rules

- **The server is the authority on plans, quotas, and entitlements.** Render what the API reports; never gate a paid feature in client code alone. Anyone can edit what runs in their browser.
- **Never display another user's data by ID.** If a view needs a bot, session, or document, fetch it through an authenticated endpoint that scopes by owner — do not build URLs that assume an ID grants access.
- Don't add a charting or component library for one screen. The bundle is small; keep it that way.

## Gotchas

- Install snippets must use the current origin and include `data-api-url`. The landing page once shipped a hardcoded host that did not exist.
- `WidgetPreview` and `readableOn` in `BotDetailPage.tsx` are hand-kept copies of the widget's look. Change them together with `packages/widget/src/embed.tsx`.

- The dev server proxies `/api` and `/widget` to `localhost:4000` (`vite.config.ts`). The server must be running.
- `oxlint` is the linter (`.oxlintrc.json`).
- `useDocuments` already polls every 3s while any document is `pending`/`processing`, and stops once none are. Don't add a second polling mechanism.
- Mutations that change counts (uploading or deleting a document, creating or deleting a bot) should invalidate `['stats']` too, or the dashboard tiles go stale.
