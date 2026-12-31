# MarketFlow UI redesign

## Visual direction

MarketFlow now uses a distinctive editorial retail palette: Midnight Ink (`#202536`), Electric Cobalt (`#4659DA`), Persimmon Coral (`#E9795B`), Citrus Lime (`#D8E76B`) and Warm Paper (`#F4F1E8`). The interface uses DM Sans for operational text, Space Grotesk for display headings and IBM Plex Mono for technical identifiers when the hosted fonts are available, with local system fallbacks.

## Updated areas

- Premium midnight sidebar with a custom MarketFlow monogram and clearer active navigation.
- Warm-paper application canvas and refined top navigation.
- Distinct dashboard metrics, card surfaces, tables and data visual hierarchy.
- Updated product catalogue, operations, POS, forms, reports and help-centre styling.
- Persistent light/dark theme toggle in the authenticated top bar.
- Responsive refinements for desktop, tablet and mobile widths.

## Run locally

Use Node.js 24.12.0 or newer (the included `.nvmrc` selects 24.18.0). From `MarketFlow-Supermarket-ERP`:

```bash
npm ci
npm run dev
```

Use `.env.example` and `.env.local.example` as templates. Put real environment values in local, untracked environment files; never commit database passwords or Firebase Admin credentials. The redesign does not change the Spring Boot API contracts or Neon database schema.

## Verification

The frontend TypeScript check passed with the available TypeScript compiler, and all project CSS files were parsed successfully. A production Vite build could not be completed in the Linux editing environment because the uploaded `node_modules` folder contained Windows-only native packages and the runtime here is Node 22.16.0, while the project dependencies require Node 24.12.0 or newer. Reinstall dependencies on the target machine using `npm ci` before running `npm run build`.
