# Vendored open source assets

All third-party code/assets are self-hosted (no CDN) and open source.

| File | Source | Version | License |
| --- | --- | --- | --- |
| `js/vendor/motion.js` | [motion](https://motion.dev): `animate` from `motion/mini` + `inView`, `stagger`, `spring`, bundled with esbuild (IIFE, global `Motion`) | 15.0.3 | MIT (`motion.LICENSE.md`) |
| `fonts/space-grotesk-latin-wght.woff2` | `@fontsource-variable/space-grotesk` | latest | SIL OFL 1.1 (`fonts/SpaceGrotesk-OFL.txt`) |
| `fonts/press-start-2p-latin.woff2` | `@fontsource/press-start-2p` | latest | SIL OFL 1.1 (`fonts/PressStart2P-OFL.txt`) |
| Inline SVG sprite in `index.html` | [Lucide](https://lucide.dev) (arrow), [Simple Icons](https://simpleicons.org) (GitHub, Instagram), [Font Awesome Free](https://fontawesome.com) (`linkedin-in`, `medium`) | lucide-static 1.96.0, simple-icons 16.41.0, FA 7.3.1 | ISC, CC0 1.0, CC BY 4.0 |

Rebuild the Motion bundle (outside the repo, using mise's node/pnpm):

```sh
pnpm add -D motion esbuild
echo 'export { animate } from "motion/mini"; export { inView, stagger, spring } from "motion";' > entry.js
pnpm exec esbuild entry.js --bundle --minify --format=iife --global-name=Motion --target=es2019 --outfile=motion.js
```

After changing CSS/JS, bump the `?v=N` query in `index.html` (they are cached for 1 year via `.htaccess`).

## PixiJS (footer crab)

`js/vendor/pixi/` is PixiJS 8.24.0 (MIT, `js/vendor/pixi/LICENSE`), bundled as ESM with code splitting:

```sh
pnpm add -D pixi.js esbuild
echo 'export { Application, Graphics, Container } from "pixi.js";' > pixi-entry.js
pnpm exec esbuild pixi-entry.js --bundle --format=esm --splitting --minify --target=es2020 --entry-names=pixi --outdir=js/vendor/pixi
```

It is only downloaded when the footer scrolls near the viewport (see `js/main.js` → `js/crab.js`).
