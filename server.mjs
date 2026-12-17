import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { payload } from './api/usage.mjs'

const read = name => readFileSync(new URL(name, import.meta.url), 'utf8')
const routes = new Map([
  ['/', ['text/html', read('index.html')]],
  ['/style.css', ['text/css', read('style.css')]],
  ['/app.mjs', ['text/javascript', read('app.mjs')]],
  ['/usage.mjs', ['text/javascript', read('usage.mjs')]],
  ['/api/usage', ['application/json', payload]]
])

const port = Number(process.env.PORT || 3000)
createServer((req, res) => {
  const route = routes.get(req.url.split('?')[0])
  if (!route || req.method !== 'GET') {
    res.writeHead(route ? 405 : 404).end()
    return
  }
  res.writeHead(200, { 'Content-Type': route[0] + '; charset=utf-8' })
  res.end(route[1])
}).listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + port))
