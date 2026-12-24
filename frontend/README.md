# Frontend

React + TypeScript + Vite storefront for the BiB E-commerce demo. The UI, routes, and product catalog are in Spanish. See the [root README](../README.md) for full project documentation, API details, and deployment instructions.

## Local development

```bash
npm install
npm run dev
```

The app runs at `http://localhost:5173` and calls `http://localhost:3000/api` by default. To use another API URL, create `.env`:

```env
VITE_API_URL=http://localhost:3000/api
```

`VITE_API_URL` must include `/api`, without a trailing slash. Vite embeds it at build time.

## Scripts

| Script | Description |
|---|---|
| `npm run dev` | Start the Vite dev server. |
| `npm run build` | Type-check with `tsc -b` and build for production into `dist/`. |
| `npm run preview` | Preview the production build. |
| `npm run lint` | Run ESLint. |

## Deployment (Vercel)

- Root Directory: `frontend`
- Framework Preset: Vite
- Build Command: `npm run build`
- Output Directory: `dist`
- Environment variable: `VITE_API_URL=https://your-backend.onrender.com/api`

`vercel.json` configures SPA rewrites so refreshing client-side routes such as `/productos`, `/carrito`, or `/producto/:slug` serves `index.html` instead of returning 404.
