// Google Fonts "css2" subset: ?family=Name[:wght@400;700|400..900]&family=...&display=swap
export function css2(url, registry) {
  const families = url.searchParams.getAll('family')
  if (!families.length) return { status: 400, body: 'Missing family parameter' }
  const display = url.searchParams.get('display')
  const swap = ['auto', 'block', 'swap', 'fallback', 'optional'].includes(display) ? display : 'swap'
  let out = ''
  for (const spec of families) {
    const [name, axis] = spec.split(':')
    const font = registry.find(f => f.name.toLowerCase() === name.trim().toLowerCase())
    if (!font) return { status: 400, body: 'Unknown font family. See the list at /' }
    let wanted = [[400, 400]]
    if (axis !== undefined) {
      const m = /^wght@(\d+(?:\.\.\d+)?(?:;\d+(?:\.\.\d+)?)*)$/.exec(axis)
      if (!m) return { status: 400, body: 'Only the wght axis is supported, e.g. wght@400;700 or wght@400..900' }
      wanted = m[1].split(';').map(r => { const [a, b = a] = r.split('..').map(Number); return [a, b] })
    }
    const faces = font.faces.filter(f => wanted.some(([a, b]) => f.min <= b && f.max >= a))
    if (!faces.length) return { status: 400, body: `${font.name} has no face for the requested weight` }
    for (const f of faces) out += `@font-face {
  font-family: '${font.name}';
  font-style: ${f.style};
  font-weight: ${f.min === f.max ? f.min : `${f.min} ${f.max}`};
  font-display: ${swap};
  src: url(${url.origin}${f.path}) format('woff2');
}
`
  }
  return { status: 200, body: out }
}
