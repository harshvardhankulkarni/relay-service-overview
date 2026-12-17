import { readFileSync } from 'node:fs'
import { clean } from '../usage.mjs'

const raw = readFileSync(new URL('../service-usage.json', import.meta.url), 'utf8')
export const payload = JSON.stringify(clean(JSON.parse(raw)))

export default function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).end()
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.end(payload)
}
