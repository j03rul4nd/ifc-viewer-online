// The checker of /iso-19650-file-name-checker/ (scripts/seo/generate-organic-pages.ts).
// Its texts come from data-t on the box, so one file serves every language.
// check() has no DOM in it: organic-pages.test.ts runs it.
(function (root) {
  // Recommended lengths of the 2018 annex; the 2021 revision removed them.
  var LEN = [[2, 6], [3, 6], [1, 2], [2, 2], [2, 2], [1, 2], [4, 6]]
  var STATUS = /^(S[0-7]|[AB]\d{1,2}|CR|[PC]\d{2}(\.\d{1,2})?)$/i
  var fill = function (s, o) { return s.replace(/\{(\w+)\}/g, function (_, k) { return o[k] }) }

  function check(raw, edition, t, fields) {
    var name = raw.trim().replace(/\.[A-Za-z][A-Za-z0-9]{1,4}$/, ''), out = []
    if (/\s/.test(name)) out.push(t.space)
    var parts = name.split('-')
    var extra = []
    while (parts.length > 7 && STATUS.test(parts[parts.length - 1].trim())) extra.unshift(parts.pop())
    if (extra.length) out.push(fill(t.status, { v: extra.join('-') }))
    if (parts.length !== 7) { out.push(fill(t.count, { n: parts.length })); return out }
    if (/[a-z]/.test(parts.join(''))) out.push(t.lower)
    parts.forEach(function (v, i) {
      var o = { v: v, f: fields[i] }
      if (!v) { out.push(fill(t.empty, o)); return }
      if (/\s/.test(v)) return
      if (!/^[A-Za-z0-9]+$/.test(v)) { out.push(fill(t.chars, o)); return }
      if (i === 6 && !/^\d+$/.test(v)) { out.push(fill(t.num, o)); return }
      if (edition === '2021') { if ((i === 4 || i === 5) && !/^[A-Za-z]$/.test(v)) out.push(fill(t.len1, o)); return }
      var a = LEN[i][0], b = LEN[i][1]
      if (v.length < a || v.length > b) { o.want = a === b ? String(a) : a + '–' + b; out.push(fill(t.len, o)) }
    })
    return out
  }
  if (typeof module !== 'undefined' && module.exports) { module.exports = { check: check }; return }

  var box = document.getElementById('isoTool')
  if (!box) return
  var d = JSON.parse(box.getAttribute('data-t')), $ = function (id) { return document.getElementById(id) }
  var edition = function () { return box.querySelector('input[name=isoEd]:checked').value }
  var fields = function () { return edition() === '2021' ? d.f21 : d.f18 }
  var boxes = [].slice.call(document.querySelectorAll('input[data-f]'))

  function run() {
    var names = $('isoIn').value.split(/\r?\n/).map(function (s) { return s.trim() }).filter(Boolean), seen = {}, bad = 0
    var list = $('isoList'); list.textContent = ''
    names.forEach(function (n, i) {
      var why = check(n, edition(), d.t, fields()), key = n.toUpperCase()
      if (seen[key]) why.push(d.t.dup)
      seen[key] = true
      if (why.length) bad++
      if (i >= 300) return
      var li = document.createElement('li'), code = document.createElement('code'), p = document.createElement('span')
      li.className = why.length ? 'bad' : 'ok'; code.textContent = n; p.textContent = why.length ? why.join(' ') : d.t.ok
      li.appendChild(code); li.appendChild(p); list.appendChild(li)
    })
    $('isoSum').textContent = !names.length ? '' : fill(bad ? d.t.summaryBad : d.t.summaryOk, { n: names.length, bad: bad })
  }
  function build() {
    var f = fields()
    boxes.forEach(function (b, i) { b.parentNode.firstChild.textContent = f[i] })
    var v = boxes.map(function (b) { return b.value.trim().toUpperCase() }), full = v.every(Boolean), name = v.join('-')
    var why = full ? check(name, edition(), d.t, f) : []
    $('isoOut').value = full ? name : ''; $('isoCopy').disabled = !full || why.length > 0
    $('isoWhy').textContent = why.join(' ')
  }
  $('isoIn').addEventListener('input', run)
  boxes.forEach(function (b) { b.addEventListener('input', build) })
  ;[].forEach.call(box.querySelectorAll('input[name=isoEd]'), function (r) { r.addEventListener('change', function () {
    boxes[4].value = edition() === '2021' ? 'M' : 'M3'; run(); build()
  }) })
  $('isoCopy').addEventListener('click', function () {
    var b = $('isoCopy')
    navigator.clipboard.writeText($('isoOut').value).then(function () { b.textContent = d.copied; setTimeout(function () { b.textContent = d.copy }, 1600) }, function () { $('isoOut').select() })
  })
  run(); build()
})(this)
