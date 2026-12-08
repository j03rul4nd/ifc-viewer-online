const $ = (id) => document.getElementById(id);
const pct = (r) => (r == null ? 'n/d' : (r * 100).toFixed(1) + ' %');
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const statusText = (s) =>
  s.status === 'not_configured' ? '<span class="muted">not configured</span>' : `<span class="err">error: ${esc(s.error || '')}</span>`;

function funnel(f) {
  if (f.status !== 'ok') return statusText(f);
  const max = f.steps[0].count || 1, rowH = 30;
  const rows = f.steps.map((s, i) => {
    const bw = Math.max(2, (s.count / max) * 220);
    return `<rect x="110" y="${i * rowH}" width="${bw}" height="20" fill="#3a6f9f"/>` +
      `<text x="0" y="${i * rowH + 14}">${esc(s.label)}</text>` +
      `<text x="${115 + bw}" y="${i * rowH + 14}">${s.count}${i ? ' (' + pct(s.stepRate) + ')' : ''}</text>`;
  }).join('');
  return `<svg width="100%" viewBox="0 0 420 ${f.steps.length * rowH}">${rows}</svg>`;
}

function lines(series, labels, colors) {
  const w = 400, h = 140, n = labels.length;
  if (!n) return '<span class="muted">no data</span>';
  const max = Math.max(1, ...series.flat().filter((v) => v != null));
  const x = (i) => 30 + (n === 1 ? 0 : (i * (w - 40)) / (n - 1));
  const y = (v) => h - 20 - (v / max) * (h - 30);
  const paths = series.map((s, k) =>
    `<polyline fill="none" stroke="${colors[k]}" stroke-width="2" points="${s.map((v, i) => (v == null ? '' : `${x(i)},${y(v)}`)).join(' ')}"/>`).join('');
  return `<svg width="100%" viewBox="0 0 ${w} ${h}">${paths}<text x="30" y="${h - 4}">${esc(labels[0])}</text>` +
    `<text x="${w - 80}" y="${h - 4}">${esc(labels[n - 1])}</text><text x="0" y="12">${Math.round(max)}</text></svg>`;
}

function sources(f) {
  if (f.status !== 'ok') return '';
  const r = f.founderRate;
  const head = r ? `<div><b>Founder card → email:</b> ${r.emails} / ${r.seen} = ${(r.rate * 100).toFixed(1)} %</div>` : '<div class="muted">Founder card not seen yet</div>';
  const rows = (f.emailsBySource || []).map((e) => `<li>${esc(e.source)}: ${e.count}</li>`).join('');
  return head + (rows ? `<div class="muted">Emails by source (30 d)</div><ul>${rows}</ul>` : '');
}

function weekly(f) {
  if (f.status !== 'ok') return '';
  const wk = f.weekly || [], names = f.steps.map((s) => s.label);
  const colors = ['#3a6f9f', '#3a8f5c', '#c99a2e', '#7a5fb0', '#c0473f'];
  const rates = names.slice(1).map((_, j) => j + 1).map((i) => wk.map((w) => (w.counts[i - 1] ? (w.counts[i] / w.counts[i - 1]) * 100 : 0)));
  return lines(rates, wk.map((w) => w.week), colors.slice(1)) +
    `<div class="muted">step conversion %: ${names.slice(1).map((n, i) => `<span style="color:${colors[i + 1]}">${esc(n)}</span>`).join(' · ')}</div>`;
}

function spend(list) {
  return list.map((g) => {
    if (g.status !== 'ok') return `<div class="card"><b>${esc(g.name)}</b><br>${statusText(g)}</div>`;
    if (g.source === 'neon') return `<div class="card"><b>Neon</b><br>${g.computeHours} compute h · ${g.storageMb} MB</div>`;
    return `<div class="card"><b>${esc(g.name)}</b><div>${g.used ?? 'n/d'} / ${g.limit} · ${pct(g.ratio)}</div>` +
      `<div class="bar"><i class="${g.level}" style="width:${Math.min(100, (g.ratio || 0) * 100)}%"></i></div></div>`;
  }).join('');
}

function ready(r) {
  const days = Math.ceil((new Date(r.launch) - Date.now()) / 86400000);
  const items = r.items.map((i) => `<li class="${i.done ? 'done' : ''}">${i.done ? '[x]' : '[ ]'} ${esc(i.label)}</li>`).join('');
  const l = r.leads.status === 'ok'
    ? `<b>${r.leads.waitlist}</b> on waitlist (potential payers) · ${r.leads.leads} leads`
    : 'Waitlist: ' + statusText(r.leads);
  const c = r.clerk.status === 'ok' ? ` · ${r.clerk.users} accounts` : '';
  return `<div>Billing opens ${esc(r.launch)} (${days} days) · ${r.items.filter((i) => i.done).length}/${r.items.length} ready</div>` +
    `<ul>${items}</ul><div>${l}${c}</div><div class="muted">Edit readiness.json to update.</div>`;
}

function host(h, hist, at) {
  if (h.status !== 'ok') return 'Free RAM: n/d (' + statusText(h) + `)<div class="muted">last snapshot ${esc(at)}</div>`;
  const paused = h.workerPaused == null ? 'n/d' : h.workerPaused ? 'paused' : 'running';
  return `<div>Free RAM <b>${h.availableMb} MB</b> of ${h.totalMb} MB · worker: ${paused}</div>` +
    `<div class="muted">last snapshot ${esc(at)}</div>` +
    lines([hist.map((x) => x.ram)], hist.map((x) => x.at.slice(5, 16)), ['#3a8f5c']);
}

fetch('/api/state').then((r) => r.json()).then((s) => {
  $('meta').textContent = `last snapshot ${s.at}${s.fixtures ? ' · FIXTURES' : ''}`;
  $('funnel').innerHTML = funnel(s.funnel);
  $('weekly').innerHTML = sources(s.funnel) + weekly(s.funnel);
  $('spend').innerHTML = spend(s.spend);
  $('ready').innerHTML = ready(s.readiness);
  $('host').innerHTML = host(s.host, s.history, s.at);
});
