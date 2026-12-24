# AGENTS.md

Public static HTML site for **PACU Reviews**, live at https://pacureviews.com/.
There is no build step. GitHub Pages serves the repo as is, and every push to `master` deploys (`.github/workflows/pages.yml`). Treat every committed file as public.

## Layout

- `index.html`: sales page; offer settings are in the `window.CONFIG` block at the top
- `about.html`: about, what's in the program, terms
- `checkout.html`, `thank-you.html`: purchase flow pages
- `site.webmanifest`: web app manifest and icons
- `assets/css/`: styles
- `assets/js/site.js`: the site script
- `assets/fonts/`: self-hosted fonts and their licenses
- `assets/img/`: optimized images and logos

## Verify

Run this before every commit. It must exit 0, and CI runs the same script on PRs and on pushes to `master`.

```bash
bash scripts/check.sh
```

It needs `bash` and `python3`, plus `node` for the JS syntax check (skipped if absent). It checks local files only, not external links or `#anchor` targets.

## Hard rules

- Never commit question bank content, answer keys, rationales, question-page photos, phone numbers, secrets, or tokens.
- Never merge or deploy without explicit owner approval. Merging to `master` is a deploy.
- Keep PRs small and open them as drafts first.
- If a check finds a broken link or asset, report it. Don't silently change site content to make it pass.
