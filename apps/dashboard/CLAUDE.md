# dashboard

React 19 + Vite SPA where customers manage their bots. Auth-gated; there is currently no public marketing page.

Read the root `CLAUDE.md` first.

## Stack and conventions

- **TanStack Query owns all server state.** Data fetching, caching, and invalidation go through hooks in `hooks/`. Do not `useState` server data or call `api` directly from a component.
- **Zustand owns client state only** (`stores/auth.store.ts`) — the auth token and current user. Nothing that belongs to the server.
- **All HTTP goes through `lib/api.ts`.** The axios instance attaches the bearer token and redirects to `/login` on a 401. Bypassing it means an unauthenticated request that fails confusingly.
- **TailwindCSS v4** via the Vite plugin. There is no `tailwind.config.js`; theme tokens are in the CSS. Use the `panel`, `field`, `link` and `icon-button` classes and the `surface-*` / `primary-*` tokens in `index.css` rather than introducing new colors. `signal` (marigold) means one thing only: content that came from, or is being read from, the customer's sources. Never use it as a general accent.
- Mutations report outcomes with `react-hot-toast`.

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

- The dev server proxies `/api` and `/widget` to `localhost:4000` (`vite.config.ts`). The server must be running.
- `oxlint` is the linter (`.oxlintrc.json`).
- `useDocuments` already polls every 3s while any document is `pending`/`processing`, and stops once none are. Don't add a second polling mechanism.
- Mutations that change counts (uploading or deleting a document, creating or deleting a bot) should invalidate `['stats']` too, or the dashboard tiles go stale.
