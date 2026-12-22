# Sanchaya Font CDN — cdnfonts.sanchaya.net

Serves only the families flagged `"cdn": true` (public name in `"cdnName"`) in `../fonts/fontMetadata.json`.
Check each font's licence before flagging it. Point `FONTS_REPO` elsewhere if the fonts repo is not a sibling folder.

    npm install
    npm run build && npm test
    npm run dev                 # local preview
    npx wrangler login          # once
    npm run deploy              # publishes to Cloudflare Workers and creates the cdnfonts DNS record

Usage: `<link href="https://cdnfonts.sanchaya.net/css2?family=Karnata+GTN:wght@400..900" rel="stylesheet">`

## Licence

Code: AGPL-3.0 (see `LICENSE`). Each font keeps its own licence, shown on the preview page.
