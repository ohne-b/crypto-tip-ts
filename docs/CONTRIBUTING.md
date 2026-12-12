# Contributing

Use Node.js 24 and the pnpm version pinned in `package.json`.
With Corepack, `corepack pnpm` works anywhere the commands below use `pnpm`.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

## Checks

```sh
pnpm check
pnpm test
pnpm exec playwright install chromium --only-shell
pnpm test:e2e
```

`pnpm test` rebuilds the production files before running Vitest and the
layout matrices. Browser tests exercise that build under a subdirectory and
open the standalone editor offline. Use synthetic wallet data. Run
`pnpm screenshot` after a build to refresh the README image.

The SHA-256 fixtures in `test/gallery-hashes.json` cover each template's
stacked SVG. Review changes to the artwork before updating those fixtures.

For QR decoding checks, make `sharp` and `@napi-rs/canvas` available to Node
and install Pillow and zxing-cpp in an isolated Python environment. Set
`PYTHON` to that interpreter if it isn't `python3`.

```sh
node test/gallery-scan.cjs
node test/gallery-scan.cjs --transparent
node test/alignment-scan.cjs --both
node test/transparency.cjs
node test/scan.cjs | python3 test/scan.py
```

## Source

- `src/editor/` owns draft history, local persistence and the Svelte controls.
- `src/renderer/` validates input and draws the same SVG scene for previews and exports.
- `src/widget/` adds native controls in shadow DOM. Keep legacy embeds working.
- `src/export/` creates files, snippets and links. Keep destination data out of reusable scripts.
- `src/data/` contains the catalog, templates and font outlines. Vendor notices are in `src/vendor/`.

## Publish

`pnpm build` writes the static site to `dist/`. Open `dist/offline.html`
directly for a local editor, or use `pnpm preview` to test the hosted build.

For GitHub Pages, choose **GitHub Actions** as the Pages source. To publish,
run **Check and publish** manually on `main`. Pushes and pull requests only run checks. On other
hosts, upload the contents of `dist/` together. Keep the same origin to
retain browser drafts.
