# AGTRENZ UI

React + TypeScript + Vite frontend for the AGTRENZ marketplace, seller dashboard, and admin dashboard.

## Local Development

```bash
npm install
npm run dev
```

## Production Build

```bash
npm run build
```

## Cloudflare Pages Deployment

The repository is configured for direct Git deployment to Cloudflare Pages. Do not use a
GitHub Actions workflow for deployment.

Cloudflare Pages project settings:

| Setting | Value |
|---------|-------|
| Framework preset | Vite |
| Production branch | `main` |
| Build command | `npm ci && npm run build` |
| Build output directory | `dist` |
| Root directory | `/` |

The repository includes `wrangler.jsonc`, `public/_redirects`, and `public/_headers`.
Pushing to `main` automatically starts a Cloudflare Pages deployment after the project is
connected to this GitHub repository.

Configure these variables in **Cloudflare Pages → Settings → Environment variables** for
both Production and Preview:

```env
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
VITE_SITE_URL=https://www.agtrenz.com
VITE_OPENCAGE_API_KEY=your_opencage_api_key
```

The `_redirects` file:

- Redirects `/seller/verify-email/` and `/buyer/verify-email/` to their canonical routes
- Rewrites every application route to `/index.html` for React Router
- Preserves existing static assets and generated product share pages

For the custom domain, attach `agtrenz.com` and `www.agtrenz.com` in the Cloudflare Pages
project, redirect the apex domain to `https://www.agtrenz.com`, and keep
`VITE_SITE_URL=https://www.agtrenz.com`.

## Environment Variables

Use `.env.example` as the local template.

## Supabase Note

Seller/admin login expects Supabase auth plus a backend role resolver RPC named `get_staff_role`.
Admin accounts must be created from the backend/database only, not from frontend signup.
