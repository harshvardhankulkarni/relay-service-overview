import { summarize, deterioration } from './usage.mjs'

const $ = selector => document.querySelector(selector)
const paths = {
  info:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M12 11v5 M12 7v.5',
  download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  layers:'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
  calendar:'M3 5h18v16H3zM3 10h18M8 3v4m8-4v4',
  down:'M6 9l6 6 6-6', search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6',
  requests:'M2 12h5l3-9 4 18 3-9h5',
  rate:'M12 3 1.5 21h21zM12 10v4m0 3v.3',
  cost:'M12 2v20m5-16H9a3 3 0 0 0 0 6h6a3 3 0 0 1 0 6H6',
  arrow:'M4 12h16m-6-6 6 6-6 6',
  box:'M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10'
}
const icon = name => `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${paths[name]}"/></svg>`
document.querySelectorAll('i').forEach(i => i.innerHTML = icon(i.dataset.icon))

const metrics = {
  requests:['Requests','#3266f5'],
  rate:['Error rate','#e35446'],
  cost:['Cost','#059e82']
}
const number = n => n.toLocaleString('en-US')
const short = n => n.toLocaleString('en-US',{notation:'compact',maximumFractionDigits:2})
const date = d => new Date(d+'T00:00Z').toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'UTC'})
const percent = n => n.toFixed(2)+'%'
function format(key,n,compact=false) {
  if (n == null) return '—'
  if (key === 'rate') return percent(n)
  if (key === 'requests') return compact ? short(n) : number(n)
  return '$'+(compact ? short(n) : n.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}))
}

let rows, dates, selected, days, daily, metric = 'requests'
const service = $('#service'), start = $('#start'), end = $('#end')
let from, to

// Keep missing days as gaps. Each chart scales to its own data.
function chart(values, color, id, large=false) {
  const w = large ? $('#plot').clientWidth : 120
  const h = large ? $('#plot').clientHeight : 48
  const left = large ? 55 : 2, right = w - (large ? 24 : 2)
  const bottom = h - (large ? 32 : 2)
  const valid = values.filter(v => v != null)
  if (!valid.length) return large ? 'No reported values for this selection.' : '—'
  const max = Math.max(...valid), min = large ? 0 : Math.min(...valid)*.96
  const step = large ? Math.ceil(max / 4 * (metric==='rate'?100:1))/(metric==='rate'?100:1) || 1 : 0
  const top = large ? step * 4 : max
  const x = i => values.length===1 ? (left+right)/2 : left+i*(right-left)/(values.length-1)
  const y = v => bottom - (bottom-10)*(v-min)/(top-min || 1)
  let svg = `<svg class="${large?'trend':'spark'}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true">
    <defs><linearGradient id="${id}" x2="0" y2="1"><stop stop-color="${color}" stop-opacity=".23"/><stop offset="1" stop-color="${color}" stop-opacity=".015"/></linearGradient></defs>`
  if (large) {
    for (let i=0;i<=4;i++) {
      const v = step*i
      svg += `<text x="${left-11}" y="${y(v)+4}" text-anchor="end">${format(metric,v,true)}</text>
        <path d="M${left} ${y(v)}H${right}" stroke="#dde4ed" stroke-dasharray="4 4"/>`
    }
    const ticks = Math.min(days.length,Math.max(2,Math.floor((right-left)/78)+1))
    for(let t=0;t<ticks;t++) {
      const i = Math.round(t*(days.length-1)/(ticks-1 || 1))
      svg += `<text x="${x(i)}" y="${h-6}" text-anchor="middle">${date(days[i])}</text>`
    }
  }
  let line = '', first
  values.forEach((v,i) => {
    if(v == null) return
    if(!line) first = i
    line += (line?' L':'M') + x(i)+' '+y(v)
    if(values[i+1] == null) {
      svg += `<path fill="url(#${id})" d="${line} V${bottom} H${x(first)} Z"/>
        <path d="${line}" stroke="${color}" stroke-width="${large?2.8:2}" fill="none" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>`
      if(large || first===i) svg += `<circle cx="${x(i)}" cy="${y(v)}" r="${large?4:2}" fill="${color}"/>`
      line = ''
    }
  })
  return svg+'</svg>'
}

function draw() {
  $('#switch').innerHTML = Object.entries(metrics).map(([k,[label]]) =>
    `<button data-key="${k}" aria-pressed="${k===metric}">${label}</button>`).join('')
  $('#plot').innerHTML = chart(daily.map(d=>d[metric]),metrics[metric][1],'main',true)
  $('#plot').setAttribute('aria-label',metrics[metric][0]+'. Use arrow keys for daily values.')
}

function breakdown() {
  const names = [...new Set(selected.map(r=>r.service))]
    .filter(s=>s.includes($('#query').value.toLowerCase().trim()))
  $('#count').textContent = names.length
  const groups = names.map(name=>{
    const sample = selected.filter(r=>r.service===name)
    return {name,sample,...summarize(sample)}
  }).sort((a,b)=>b.rate-a.rate)
  $('tbody').innerHTML = groups.map(({name,sample,requests,errors,rate,cost,prices},i)=>{
    const latency = sample.find(r=>r.date===to)?.p95_ms
    const trend = days.map(day=>summarize(sample.filter(r=>r.date===day)).rate)
    const warn = deterioration(sample,days)
    return `<tr><td><button data-service="${name}"><i>${icon(name==='search'?'search':'box')}</i>${name}</button></td>
      <td>${number(requests)}</td><td>${number(errors)}</td><td>${percent(rate)}</td>
      <td>${latency==null?'—':number(latency)+' ms'}</td><td>${format('cost',cost)}${prices<sample.length?'*':''}</td>
      <td>${chart(trend,warn?'#e35446':'#426af0','row'+i)}</td></tr>`
  }).join('') || '<tr><td colspan="7">No matching services</td></tr>'
}

function render() {
  days = dates.filter(d=>d>=from && d<=to)
  selected = rows.filter(r=>days.includes(r.date) && (!service.value || r.service===service.value))
  daily = days.map(day=>summarize(selected.filter(r=>r.date===day)))
  const summary = summarize(selected)
  const expected = days.length*(service.value?1:service.options.length-1)
  $('#range span').textContent = date(from)+' – '+date(to)+', '+to.slice(0,4)
  const details = {
    requests: short((summary.requests || 0)/daily.filter(d=>d.requests!=null).length || 0)+' / reported day',
    rate: number(summary.errors)+' errors',
    cost: summary.prices<expected ? 'Partial · '+summary.prices+'/'+expected+' records' : 'USD · '+days.length+' days'
  }
  $('#cards').innerHTML = Object.entries(metrics).map(([key,[title,color]])=>
    `<article><div class="title"><i style="color:${color}">${icon(key)}</i>${key==='rate'?'': 'Total '}${key==='rate'?title:title.toLowerCase()}</div>
    <div class="value" title="${format(key,summary[key])}">${format(key,summary[key],true)}</div>
    <div class="detail">${selected.length?details[key]:'No records'}</div>
    ${chart(daily.map(d=>d[key]),color,key)}</article>`).join('')
  const alert = $('#alert'), change = deterioration(selected,days)
  alert.hidden = !change
  if(change) {
    const {service:name,before,after,days:n} = change
    alert.innerHTML = `<i>${icon('rate')}</i><span><b>${name}</b> error rate rose from <b>${percent(before)}</b> to <b>${percent(after)}</b> in the last ${n} ${n===1?'day':'days'} vs. the previous ${n}.</span>
      ${service.value?'':'<button data-service="'+name+'">View service '+icon('arrow')+'</button>'}`
  }
  $('#coverage').textContent = selected.length+' of '+expected+' service-days reported. Latest p95 uses '+date(to)+'.'+
    (summary.prices<selected.length?' * Cost excludes unverified values.':'')
  $('#export').disabled = !selected.length
  draw()
  breakdown()
}

function filter(name) {
  service.value = name
  $('#query').value = ''
  if(name) metric = 'rate'
  render()
}
service.onchange = ()=>filter(service.value)
$('#query').oninput = breakdown
$('#dashboard').onclick = event=>{
  const button = event.target.closest('button')
  if(button?.dataset.service) {
    filter(button.dataset.service)
    window.scrollTo(0,0)
  }
  if(button?.dataset.key) {
    metric = button.dataset.key
    draw()
    $('#switch [aria-pressed=true]').focus({preventScroll:true})
  }
}
const plot = $('#plot')
let cursor = 0
function inspect(i) {
  cursor = Math.min(days.length-1,Math.max(0,i))
  const tip = plot.querySelector('output') || document.createElement('output')
  tip.textContent = date(days[cursor])+' · '+format(metric,daily[cursor][metric])
  plot.append(tip)
  const x = 55 + (plot.clientWidth-79)*cursor/(days.length-1 || 1)
  tip.style.left = Math.max(0,Math.min(plot.clientWidth-tip.offsetWidth,x-tip.offsetWidth/2))+'px'
}
plot.onpointermove = e=>inspect(Math.round((e.clientX-plot.getBoundingClientRect().left-55)*(days.length-1)/(plot.clientWidth-79)))
plot.onkeydown = e=>{
  if(['ArrowLeft','ArrowRight'].includes(e.key)) {
    e.preventDefault()
    inspect(cursor+(e.key==='ArrowLeft'?-1:1))
  }
}
plot.onfocus = ()=>inspect(0)
plot.onpointerleave = plot.onblur = ()=>plot.querySelector('output')?.remove()
$('#quality').onclick = ()=>$('#notes').showModal()
$('#range').onclick = ()=>{
  start.value = from
  end.value = to
  end.min = from
  $('#dates').showModal()
}
start.onchange = ()=>end.min=start.value
$('#cancel').onclick = ()=>$('#dates').close()
$('#period').onclick = e=>{
  if(e.target.dataset.days) {
    start.value = dates.slice(-Number(e.target.dataset.days))[0]
    end.min = start.value
    end.value = dates.at(-1)
    $('#period').requestSubmit()
  }
}
$('#period').onsubmit = e=>{
  e.preventDefault()
  from = start.value
  to = end.value
  $('#dates').close()
  render()
}
$('#export').onclick = ()=>{
  const keys = Object.keys(selected[0])
  const csv = [keys.join(','),...selected.map(r=>keys.map(k=>r[k]).join(','))].join('\r\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([csv],{type:'text/csv'}))
  a.download = 'usage-'+from+'-'+to+'.csv'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}

try {
  const response = await fetch('/api/usage')
  if(!response.ok) throw Error('API unavailable')
  const data = await response.json()
  rows = data.rows
  for(const note of data.notes) {
    const li = document.createElement('li')
    li.textContent = note
    $('#notes ul').append(li)
  }
  dates = [...new Set(rows.map(r=>r.date))]
  from = start.min = dates[0]
  to = start.max = end.max = dates.at(-1)
  for(const name of [...new Set(rows.map(r=>r.service))].sort()) service.add(new Option(name,name))
  $('#dashboard').hidden = false
  render()
  $('#status').hidden = true
  new ResizeObserver(draw).observe(plot)
} catch(error) {
  console.error(error)
  $('#dashboard').hidden = true
  $('#status').textContent = 'Could not load usage. Refresh to try again.'
  document.querySelectorAll('button,select').forEach(el=>el.disabled=true)
}
