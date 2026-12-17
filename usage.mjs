export function clean(input) {
  const rows = [], notes = [], seen = new Map()
  // Prefer canonical lowercase records when conflicting labels exist.
  const priority = r => Number(r.service !== r.service.trim().toLowerCase())
  for (const source of [...input].sort((a,b) => priority(a) - priority(b))) {
    const { date, region } = source
    const service = source.service.trim().toLowerCase()
    if (!/^[a-z0-9-]+$/.test(service)) throw Error('Invalid service name')
    const key = [date, service, region].join('/')
    const note = message => notes.push(date + ' · ' + source.service + ' — ' + message)
    if (seen.has(key)) {
      note(seen.get(key) === JSON.stringify(source) ? 'Skipped identical duplicate.' :
        'Excluded conflicting record. Kept the lowercase entry.')
      continue
    }
    seen.set(key, JSON.stringify(source))
    const row = { ...source, service }
    if (row.cost_usd < 0) {
      note('Excluded negative cost pending verification.')
      row.cost_usd = null
    }
    if (row.p95_ms == null) note('Missing p95. Kept traffic and cost.')
    rows.push(row)
  }
  rows.sort((a,b) => a.date.localeCompare(b.date))
  const keys = new Set(rows.map(r => r.date + '/' + r.service))
  for (const day of new Set(rows.map(r => r.date))) {
    for (const name of new Set(rows.map(r => r.service))) {
      if (!keys.has(day + '/' + name)) notes.push(day + ' · ' + name + ' — No record. Left a gap.')
    }
  }
  return { rows, notes: notes.sort() }
}

export function summarize(rows) {
  let requests = 0, errors = 0, cents = 0, prices = 0
  for (const r of rows) {
    requests += r.requests
    errors += r.errors
    if (r.cost_usd != null) {
      prices++
      cents += Math.round(r.cost_usd * 100)
    }
  }
  return { requests: rows.length ? requests : null, errors,
    rate: requests ? 100 * errors / requests : null,
    cost: prices ? cents / 100 : null, prices }
}

// Compare two adjacent, complete windows of up to a week each.
export function deterioration(rows, dates) {
  const days = Math.min(7, Math.floor(dates.length / 2))
  if (!days) return
  const window = dates.slice(-2 * days)
  const changes = []
  for (const service of new Set(rows.map(r => r.service))) {
    const sample = rows.filter(r => r.service === service && window.includes(r.date))
    if (new Set(sample.map(r => r.date)).size !== window.length) continue
    const before = summarize(sample.filter(r => r.date < window[days])).rate
    const after = summarize(sample.filter(r => r.date >= window[days])).rate
    if (before != null && after != null && after - before >= 0.25)
      changes.push({ service, before, after, days })
  }
  return changes.sort((a,b) => (b.after - b.before) - (a.after - a.before))[0]
}
