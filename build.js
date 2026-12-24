// Reads the fonts repo (source of truth) and publishes only families flagged "cdn": true.
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import opentype from 'opentype.js'
import wawoff2 from 'wawoff2'

const REPO = path.resolve(process.env.FONTS_REPO || '../fonts')
const read = f => JSON.parse(fs.readFileSync(path.join(REPO, f), 'utf8'))
const fonts = read('fonts.json'), meta = read('fontMetadata.json')
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)])
const WEIGHTS = { thin: 100, extralight: 200, light: 300, regular: 400, medium: 500, semibold: 600, bold: 700, extrabold: 800, black: 900 }

fs.rmSync('public', { recursive: true, force: true })
const registry = []
fs.mkdirSync('public/img', { recursive: true })
fs.copyFileSync('social.png', 'public/img/social.png') // 1200x630 link-preview card
for (const f of ['app-icon-light.png', 'app-icon-dark.png', 'favicon-32x32.png']) fs.copyFileSync(path.join(REPO, 'static/img', f), path.join('public/img', f))
for (const [key, m] of Object.entries(meta)) {
  if (m.cdn !== true) continue
  if (!fonts[key]) throw new Error(`${key}: flagged cdn but not in fonts.json`)
  const dir = [key, key.replace(/-/g, '_'), key.replace(/-/g, ' ')].map(x => path.join(REPO, 'static/Fonts', x)).find(fs.existsSync)
  if (!dir) throw new Error(`${key}: font folder not found`)
  const all = walk(dir).filter(f => fs.statSync(f).size), ttf = all.filter(f => /\.ttf$/i.test(f))
  const sources = ttf.length ? ttf : all.filter(f => /\.otf$/i.test(f))
  const variable = sources.filter(f => /variable/i.test(path.basename(f)))
  // shortcut: upright, non-UI faces only; add italics here and in src/css.js when someone asks for them
  const upright = sources.filter(f => !/italic|UI-/i.test(path.basename(f)))
  const picked = variable.length ? variable : [...new Map(upright.map(f => [path.basename(f), f])).values()] // same file kept twice in a folder
  if (!picked.length) throw new Error(`${key}: no .ttf or .otf file`)
  const name = m.cdnName || fonts[key].family
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-')
  const faces = []
  for (const file of picked) {
    const raw = fs.readFileSync(file)
    const font = opentype.parse(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length))
    const axis = font.tables.fvar?.axes.find(a => a.tag === 'wght')
    const named = WEIGHTS[path.basename(file, path.extname(file)).split('-').pop().toLowerCase()]
    const min = axis ? axis.minValue : named || 400, max = axis ? axis.maxValue : min
    const woff2 = Buffer.from(await wawoff2.compress(raw)) // lossless, no subsetting
    const hash = crypto.createHash('sha256').update(woff2).digest('hex').slice(0, 10)
    const href = `/f/${slug}/${slug}-${min}${max !== min ? '-' + max : ''}.${hash}.woff2`
    fs.mkdirSync(path.join('public', path.dirname(href)), { recursive: true })
    fs.writeFileSync(path.join('public', href), woff2)
    faces.push({ min, max, style: 'normal', path: href })
  }
  if (new Set(faces.map(f => `${f.min}-${f.max}-${f.style}`)).size !== faces.length) throw new Error(`${key}: two files claim the same weight`)
  faces.sort((a, b) => a.min - b.min)
  registry.push({ name, faces, license: m.license, author: m.author, source: m.source })
}
if (!registry.length) throw new Error('No font is flagged "cdn": true')
registry.sort((a, b) => a.name.localeCompare(b.name))
fs.writeFileSync('src/registry.json', JSON.stringify(registry, null, 2))
fs.writeFileSync('public/registry.json', JSON.stringify(registry, null, 2))
fs.writeFileSync('public/_headers', `/f/*
  Access-Control-Allow-Origin: *
  Cache-Control: public, max-age=31536000, immutable

/registry.json
  Access-Control-Allow-Origin: *
`)

const HOST = 'https://cdnfonts.sanchaya.net'
const query = f => {
  const { min } = f.faces[0], { max } = f.faces.at(-1)
  return f.name.replace(/ /g, '+') + (min !== max ? `:wght@${min}..${max}` : '')
}
const cards = registry.map((f, i) => {
  const min = f.faces[0].min, max = f.faces.at(-1).max
  const snippet = `<link href="${HOST}/css2?family=${query(f)}&display=swap" rel="stylesheet">\n\nfont-family: "${f.name}", sans-serif;`
  return `<section><h2>${esc(f.name)}</h2><p class="meta">${esc(f.author)} · ${esc(f.license)}${f.source?.startsWith('http') ? ` · <a href="${esc(f.source)}">Source</a>` : ''}</p>
<p class="sample" lang="kn" style="font-family:'${esc(f.name)}'">ಕನ್ನಡ ನಾಡು ನುಡಿ ಸಂಸ್ಕೃತಿ</p>
${min !== max ? `<label>Weight <input type="range" min="${min}" max="${max}" value="${min}" data-i="${i}"></label>` : ''}
<pre><code>${esc(snippet)}</code></pre><button type="button">Copy</button></section>`
}).join('\n')
fs.writeFileSync('public/index.html', `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Sanchaya Kannada Font CDN — free web fonts</title>
<link rel="canonical" href="${HOST}/">
<meta property="og:type" content="website"><meta property="og:site_name" content="ಫಾಂಟ್ಸ್ ಸಂಚಯ">
<meta property="og:title" content="Sanchaya Kannada Font CDN — free web fonts">
<meta property="og:description" content="Use Sanchaya's open-source Kannada fonts on your website with one CSS link.">
<meta property="og:url" content="${HOST}/">
<meta property="og:image" content="${HOST}/img/social.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="Sanchaya Kannada Font CDN">
<meta name="twitter:card" content="summary_large_image">
<meta name="description" content="Use Sanchaya's open-source Kannada fonts on your website with one CSS link.">
<link href="/css2?${registry.map(f => 'family=' + query(f)).join('&amp;')}" rel="stylesheet">
<link rel="icon" type="image/png" href="/img/favicon-32x32.png">
<style>
/* Same tokens and shapes as fonts.sanchaya.net (static/css/main.css, home.css) */
:root{color-scheme:light dark;--bg:#fff;--text:#1a1a2e;--span:#4a4a68;--accent:#4361ee;--border:#e0e0e0;--chip:#c8d0ff;--soft:#f8f9fa;--shadow:0 4px 20px rgba(0,0,0,.08);--shadow-hover:0 8px 30px rgba(67,97,238,.15);--grad:linear-gradient(135deg,#4361ee 0%,#3f37c9 100%)}
@media (prefers-color-scheme:dark){:root{--bg:#121212;--text:#e8e8e8;--span:rgba(255,255,255,.7);--accent:#7b8cff;--border:#3a3a4a;--chip:#3a4a7a;--soft:#1e1e2e;--shadow:0 4px 20px rgba(0,0,0,.3);--shadow-hover:0 8px 30px rgba(123,140,255,.2)}}
*{box-sizing:border-box;margin:0;padding:0}
body{background:var(--bg);color:var(--text);font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Oxygen,Ubuntu,sans-serif;line-height:1.5}
a{color:var(--accent);text-decoration:none}a:hover{text-decoration:underline}
nav{position:sticky;top:0;z-index:1;background:var(--bg);border-bottom:1px solid var(--border);min-height:80px;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:8px}
nav img{height:48px}.dark-logo{display:none}@media (prefers-color-scheme:dark){.light-logo{display:none}.dark-logo{display:block}}
nav span{font-size:14px;font-weight:500;margin-top:6px;text-align:center}
main{max-width:1140px;margin:0 auto;padding:18px 15px 32px}
.hero{text-align:center;margin-bottom:20px}.hero h1{font-size:1.5rem;font-weight:600}.hero p{color:var(--span)}
.toolbar{display:flex;align-items:center;border:1px solid var(--border);border-radius:16px;box-shadow:var(--shadow);padding:6px 16px;margin-bottom:24px}
.toolbar input{flex:1;border:0;background:none;color:inherit;font:inherit;font-size:16px;padding:8px 0}
.toolbar:focus-within{border-color:var(--accent)}.toolbar input:focus{outline:none}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(320px,100%),1fr));gap:16px}
section{display:flex;flex-direction:column;gap:10px;border:1px solid var(--border);border-radius:12px;padding:18px;box-shadow:var(--shadow);transition:box-shadow .2s,transform .2s}
section:hover{box-shadow:var(--shadow-hover);transform:translateY(-2px)}
@media (prefers-reduced-motion:reduce){section,section:hover{transition:none;transform:none}}
h2{font-size:1.15rem;font-weight:500}.meta{font-size:13px;color:var(--span)}
.sample{font-size:2rem;line-height:1.6;overflow-wrap:anywhere}
label{display:flex;align-items:center;gap:10px;font-size:14px;color:var(--span)}input[type=range]{flex:1;accent-color:var(--accent)}
pre{margin-top:auto;white-space:pre-wrap;word-break:break-all;background:var(--soft);border:1px solid var(--chip);border-radius:8px;padding:12px;font-size:12px}
button{align-self:flex-start;font:inherit;font-size:14px;font-weight:500;color:#fff;background:var(--grad);border:0;border-radius:24px;padding:8px 20px;cursor:pointer}
:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
footer{border-top:1px solid var(--border);text-align:center;padding:20px 15px;font-size:14px;color:var(--span)}
</style></head>
<body><nav aria-label="Sanchaya"><a href="https://fonts.sanchaya.net"><img class="light-logo" src="/img/app-icon-light.png" alt="ಫಾಂಟ್ಸ್ ಸಂಚಯ"><img class="dark-logo" src="/img/app-icon-dark.png" alt="ಫಾಂಟ್ಸ್ ಸಂಚಯ"></a><span lang="kn">ಫಾಂಟ್ಸ್ ಸಂಚಯ - ಕನ್ನಡದ ಫಾಂಟುಗಳಿಗೊಂದು ಸಂಚಯ</span></nav>
<main><div class="hero"><h1>Sanchaya Kannada Font CDN</h1>
<p>Add one link to your page and use the font in CSS. Fonts come from <a href="https://fonts.sanchaya.net">fonts.sanchaya.net</a> and keep their own licences.</p></div>
<div class="toolbar"><input type="text" id="t" aria-label="Preview text" placeholder="Type something… ನಿಮ್ಮ ಪಠ್ಯವನ್ನು ಇಲ್ಲಿ ಬರೆಯಿರಿ"></div>
<div class="grid">
${cards}
</div></main><footer><a href="https://fonts.sanchaya.net">Kannada Fonts</a> · <a href="https://sanchaya.org">Sanchaya</a> · <a href="https://sanchifoundation.org">Sanchi Foundation</a> · <a href="https://converter.sanchaya.net">Nudi → Unicode Converter</a> · <a href="https://kittel.sanchaya.net">Kittel</a> · <a href="https://ocr.sanchaya.net">Kannada OCR</a></footer><script>
const samples=[...document.querySelectorAll('.sample')],original=samples[0].textContent
document.getElementById('t').oninput=e=>samples.forEach(s=>s.textContent=e.target.value||original)
document.querySelectorAll('input[type=range]').forEach(r=>r.oninput=()=>r.closest('section').querySelector('.sample').style.fontWeight=r.value)
document.querySelectorAll('section button').forEach(b=>b.onclick=()=>navigator.clipboard.writeText(b.previousElementSibling.textContent).then(()=>b.textContent='Copied'))
</script></body></html>`)
console.log(`published ${registry.length} families, ${registry.reduce((n, f) => n + f.faces.length, 0)} files`)
