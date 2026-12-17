# IT Task System — Web app

Next.js 16 (App Router) with React 19 and Tailwind CSS 4.

```bash
cp .env.example .env.local   # API_URL: where the API listens (default http://localhost:5002)
npm install
npm run dev                  # http://localhost:3000
npm run lint
npm run build && npm start   # production
```

`API_URL` is read by `next.config.ts` when the server starts (and at build time for `npm start`), so
change it before building.

## How it is put together

```
src/
  app/
    (auth)/       login, forgot-password, reset-password, change-password
    (app)/        dashboard, tasks, tickets, reports, employees, users, profile,
                  notifications, activity, settings — all behind the signed-in shell
  components/
    ui/           buttons, fields, dialog, toast, pagination
    shell/        sidebar, top bar, notifications bell, access guards
    work/         task/ticket list, form, detail drawer, employee profile
    charts/       donut and stacked bars
  lib/
    api.ts        fetch wrapper: error envelope, silent session refresh, downloads
    auth.tsx      current user, sign-in/out, permissions
    i18n/         English and Arabic dictionaries
    theme.tsx     light / dark
```

- **API access**: the browser calls `/api/*` on this server, which rewrites to `API_URL`. Cookies are
  therefore same-origin and HttpOnly; nothing about the session is kept in `localStorage` except a flag
  saying one existed.
- **Permissions in the UI are for presentation only.** Hiding a menu entry is not a security control;
  the API checks every request.
- **Languages**: add keys to `src/lib/i18n/en.ts` and `ar.ts` together. The dictionary type makes a
  missing Arabic key a compile error. Layout uses logical properties (`ms-`, `pe-`, `start-`), so RTL
  needs no separate styles.
- **Colours** are semantic tokens defined once in `src/app/globals.css` for light and dark.
- **State survives navigation.** With `cacheComponents` on, the router keeps a page's React state when
  you leave it. Forms therefore clear themselves after a successful submit (see the sign-in page).

This project uses a newer Next.js than most documentation describes; the matching docs ship in
`node_modules/next/dist/docs/` (see `AGENTS.md`).
