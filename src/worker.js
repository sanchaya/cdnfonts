// Only requests that match no static file reach the Worker.
import registry from './registry.json'
import { css2 } from './css.js'

export default {
  fetch(request) {
    const url = new URL(request.url)
    if (url.pathname !== '/css2') return new Response('Not found', { status: 404 })
    const { status, body } = css2(url, registry)
    return new Response(body, { status, headers: {
      'Content-Type': status === 200 ? 'text/css; charset=utf-8' : 'text/plain; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': status === 200 ? 'public, max-age=86400' : 'no-store',
    } })
  },
}
