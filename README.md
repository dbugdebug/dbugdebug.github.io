# Aster Personal Site

A portable, static-first personal website built with Astro and Markdown.

111

## Stack

- Astro static output
- TypeScript and Astro diagnostics (`astro check`)
- Markdown content collections
- Pagefind local search index
- RSS feed and sitemap
- Giscus comments (optional)
- Cloudflare Web Analytics (optional)
- GitHub Actions + Wrangler deployment to Cloudflare Pages

The content and generated site do not depend on Cloudflare. `dist/` is ordinary static output and can be hosted by any static file server.

## Requirements

- Node.js 22
- npm 10+

## Local development

```bash
npm install
npm run dev
```

Open http://localhost:4321.

Run checks and build:

```bash
npm run check
npm run build
npm run preview
```

`npm run build` generates `dist/` and builds the Pagefind search index under `dist/pagefind/`.

## Write a post

```bash
npm run new-post -- my-first-post zh
```

Edit the generated Markdown file in `src/content/blog/zh/`. Set `draft: false` when ready to publish.

English articles go in `src/content/blog/en/` and must use `lang: en`.

Supported frontmatter:

```yaml
---
title: "Article title"
description: "A short summary"
pubDate: 2026-12-12
updatedDate: 2026-12-13
lang: zh
tags: [Astro, Engineering]
draft: false
comments: true
---
```

Use ordinary Markdown for portability. Keep images next to the article, not in `public/`:

```text
src/content/blog/zh/my-first-post.md
src/content/blog/zh/my-first-post/example.webp
```

Reference them with a path relative to the Markdown file, e.g. `![screenshot](./my-first-post/example.webp)`. `npm run new-post` creates the matching `<slug>/` directory. Images shared by several posts can live in `src/assets/` and be referenced with a relative path such as `../../../assets/example.webp`. At build time Astro copies and optimises these images into `_astro/`; the originals stay in the repository as source.

## Search

Pagefind indexes the built static HTML during `npm run build`. The search UI loads `/pagefind/pagefind.js` on demand.

## RSS and sitemap

- RSS: `/rss.xml`
- Sitemap: `/sitemap-index.xml`

Set the canonical site URL in `astro.config.mjs` and `src/data/site.ts` before production.

## Giscus comments (optional)

1. Make the GitHub repository public.
2. Enable Discussions in repository settings.
3. Install the Giscus GitHub App on that repository.
4. Configure the repository and category at https://giscus.app.
5. Add the four values as GitHub Actions repository variables:
   - `PUBLIC_GISCUS_REPO`
   - `PUBLIC_GISCUS_REPO_ID`
   - `PUBLIC_GISCUS_CATEGORY`
   - `PUBLIC_GISCUS_CATEGORY_ID`

If these values are absent, the comments section is not rendered.

## Cloudflare Web Analytics (optional)

Create a Web Analytics token in Cloudflare and add it as repository variable `PUBLIC_CF_BEACON_TOKEN`. This is a public site token, not an API secret.

## Cloudflare Pages deployment

Create a **Direct Upload** Pages project. Do not connect the repository through Cloudflare Git integration, because GitHub Actions owns the build and deployment.

GitHub repository configuration:

Secrets:
- `CLOUDFLARE_API_TOKEN`
- `CLOUDFLARE_ACCOUNT_ID`

Variables:
- `CLOUDFLARE_PAGES_PROJECT` (exact Pages project name)
- Optional public variables listed above

Create a Cloudflare API token with Account > Cloudflare Pages > Edit permission.

Push to `main`. GitHub Actions will:
1. Install dependencies with `npm ci`
2. Run `astro check`
3. Build static output and Pagefind index
4. Deploy `dist/` with Wrangler

Commit `package-lock.json` after the first `npm install`; CI uses `npm ci` and requires the lockfile.

## Portability

- Content: Markdown + YAML frontmatter
- Images: local files under `public/`
- Output: static HTML, CSS, JS and search index in `dist/`
- Hosting: any static host can serve `dist/`

To move away from Cloudflare, replace only the deploy step in `.github/workflows/deploy.yml`. Keep the build step unchanged.

## Before launch

- Replace `https://example.com` in `astro.config.mjs` and `src/data/site.ts`.
- Update profile text and project links in `src/data/site.ts`.
- Add a real avatar / social preview if desired.
- Configure Giscus and analytics.
- Review all links and test the mobile layout.
