import assert from 'node:assert'
import fs from 'node:fs'
import { css2 } from './src/css.js'

const registry = JSON.parse(fs.readFileSync('src/registry.json'))
const get = q => css2(new URL('https://cdn.test/css2?' + q), registry)

const gtn = get('family=Karnata+GTN:wght@400..900')
assert.equal(gtn.status, 200)
assert.match(gtn.body, /font-weight: 400 900;/)
assert.match(get('family=Karnata+GTN:wght@700&family=Karnata+F+Kittel').body, /Karnata F Kittel/)
assert.equal(get('family=Tunga').status, 400, 'unapproved fonts are never served')
assert.equal(get('family=Karnata+F+Kittel:wght@900').status, 400)
assert.equal(get('family=Karnata+GTN:ital@1').status, 400)
assert.equal(get('').status, 400)
for (const f of registry) for (const face of f.faces) assert.equal(fs.readFileSync('public' + face.path).subarray(0, 4).toString(), 'wOF2')
console.log('ok')
