// The GlobalId checker of /tools/fix-duplicate-guids/ (scripts/seo/generate-fix-pages.ts).
// Its texts come from data-t on the form, so one file serves every language.
(function () {
  var box = document.getElementById('guidTool')
  if (!box) return
  var t = JSON.parse(box.getAttribute('data-t'))
  var $ = function (id) { return document.getElementById(id) }
  var input = $('guidIn'), summary = $('guidSummary'), list = $('guidList'), out = $('guidOut'), gen = $('guidGen'), copy = $('guidCopy')
  var CHARS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_$'
  // 22 characters hold 132 bits and a GlobalId has 128, so the first one only goes up to 3.
  var VALID = /^[0-3][0-9A-Za-z_$]{21}$/

  function check() {
    var ids = input.value.split(/[\s,;'"]+/).filter(Boolean), seen = new Map(), bad = []
    ids.forEach(function (id) { seen.set(id, (seen.get(id) || 0) + 1) })
    seen.forEach(function (n, id) {
      if (!VALID.test(id)) bad.push([id, t.wrong])
      else if (n > 1) bad.push([id, t.repeated + ' ×' + n])
    })
    list.textContent = ''
    bad.slice(0, 100).forEach(function (row) {
      var li = document.createElement('li'), code = document.createElement('code'), why = document.createElement('span')
      code.textContent = row[0]; why.textContent = row[1]
      li.appendChild(code); li.appendChild(why); list.appendChild(li)
    })
    summary.className = 'guid-summary' + (ids.length ? (bad.length ? ' bad' : ' ok') : '')
    summary.textContent = !ids.length ? '' : (bad.length ? t.problems : t.fine).replace('{n}', bad.length || ids.length).replace('{total}', seen.size)
  }
  function make() {
    var b = crypto.getRandomValues(new Uint8Array(16)), s = CHARS[b[0] >> 6] + CHARS[b[0] & 63]
    for (var i = 1; i < 16; i += 3) {
      var n = (b[i] << 16) | (b[i + 1] << 8) | b[i + 2]
      s += CHARS[(n >> 18) & 63] + CHARS[(n >> 12) & 63] + CHARS[(n >> 6) & 63] + CHARS[n & 63]
    }
    out.value = s; copy.disabled = false
  }
  input.addEventListener('input', check)
  gen.addEventListener('click', make)
  copy.addEventListener('click', function () {
    out.select()
    navigator.clipboard.writeText(out.value).then(function () {
      copy.textContent = t.copied
      setTimeout(function () { copy.textContent = t.copy }, 1500)
    }, function () {})
  })
  check()
})()
