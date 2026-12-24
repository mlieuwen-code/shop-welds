// ===== Shop Welds weld layer: everything only the welder's tablet has. build/build_weld.py puts it inside the app, before "start". =====

// Shop Welds: turn each layout so its long way runs left to right (the drawing is worked out pointing up first, then turned a quarter if it's taller than wide)
function layWide(u){
  var mnt = unitSetup(u).mount, last = u.secs.length - 1, x = 0, y = 0, h = 270, xs = [0], ys = [0];
  var ZGAP = u.secs.reduce(function(a, r){ var v = parseLen(r.len); return a + (v > 0 ? v : 36); }, 0) * 0.12;
  u.secs.forEach(function(run, j){
    var L = parseLen(run.len); if (L === null || isNaN(L) || L <= 0) L = 36;
    x += L * Math.cos(h * Math.PI / 180); y += L * Math.sin(h * Math.PI / 180); xs.push(x); ys.push(y);
    var t = turnFor(run, j === last, mnt);
    if (t === null){ var gap = Math.max(12, L * 0.15, ZGAP); x += gap * Math.cos(h * Math.PI / 180); y += gap * Math.sin(h * Math.PI / 180); if (run._gapTurn && j < last) h += run._gapTurn; }
    else h += t;
  });
  var w = Math.max.apply(null, xs) - Math.min.apply(null, xs), hh = Math.max.apply(null, ys) - Math.min.apply(null, ys);
  return hh > w * 1.05 ? 90 : 0;
}
// top mount: which base plate sits under each post. Ends are offset unless the Plate L / Plate R column says Centered or Rev Offset;
// corners, joints and mid posts are centred. 3x2 posts and codes we don't know get no plate.
function plateFor(u, pt){
  if (!/^top/i.test(String(u.mount || ''))) return null;
  var c = String(pt.code || '').trim().toUpperCase(), run = u.secs[pt.j] || {};
  if (c === 'E'){ var ov = String((pt.side === 'l' ? run.pl : run.pr) || ''); return /rev/i.test(ov) ? 'rev' : /cen/i.test(ov) ? 'cen' : 'off'; }
  if (/^(EC|IC|FC)O?$/.test(c) || JOINT_CODES[c] || /^(F|FA)$/.test(c)) return 'cen';
  return null;
}
function KEY_PLATE(k){ var sh = k === 'off' ? 4 : k === 'rev' ? -4 : 0; return '<svg width="34" height="18" viewBox="0 0 34 18" aria-hidden="true"><line x1="14" y1="9" x2="34" y2="9" stroke="#2F5D50" stroke-width="3"/><rect x="' + (5 + sh) + '" y="1" width="16" height="16" rx="2" fill="#E9E5DC" stroke="#5F5E5A" stroke-width="1.3"/><rect x="9" y="5" width="8" height="8" fill="#1F1B17"/></svg>'; }
var PLATE_WORD = { off: 'Offset', cen: 'Centered', rev: 'Reverse offset' };
// a base plate square under a post, turned with the rail; offset slides it in under the rail, reverse offset slides it out past the end
function plateSvg(x, y, deg, half, kind, inward, sw){
  var sh = kind === 'off' ? half * 0.42 * inward : kind === 'rev' ? -half * 0.42 * inward : 0;
  return '<g transform="translate(' + x + ' ' + y + ') rotate(' + deg + ')"><rect x="' + (sh - half) + '" y="' + (-half) + '" width="' + half * 2 + '" height="' + half * 2 + '" rx="' + half * 0.12 + '" fill="#E9E5DC" stroke="#5F5E5A" stroke-width="' + sw * 0.35 + '"/></g>';
}
// fence post types, as the fence templates write them: End, Mid, Cor (turns right), InCor (turns left), the transition posts
// where the fence steps (Tran E, Tran M, Tran C, Tran IC: same plate as the plain type) and floating posts (Float E, Float IC: no base plate).
// Returns 'end', 'mid', 'cor', 'incor', 'float' or '' (Open, blank, anything else). With withFloat, a float post gives its plain type.
function fenceKind(t, withFloat){
  t = String(t || '').trim().toLowerCase().replace(/\s+/g, ' ');
  var fl = /^float(ing)? /.test(t); if (fl && !withFloat) return 'float';
  t = t.replace(/^(float(ing)?|tran(s|sition)?) /, '');
  return /^(e|end)$/.test(t) ? 'end' : /^(m|mid)$/.test(t) ? 'mid' : /^(c|cor|corner)$/.test(t) ? 'cor' : /^(ic|in ?cor(ner)?|inside corner)$/.test(t) ? 'incor' : '';
}
// Shop Welds: how many posts Ian welds a base plate or bracket onto. Railings: the Post Sheet's Bracketing section,
// adding up every bracket code whose method is WELD-ON (top mount base plates, weld-on fascia brackets). Screw-on doesn't count.
// Top mount fences: every End, Mid, Cor and Incor post on the cut sheet. Returns 0 when there's nothing to weld on.
function weldPostCount(book){
  if (book.raw) return Promise.resolve(0);
  var ps = book.sheets.filter(function(s){ return s.name === 'POST SHEET'; })[0], cut = book.sheets.filter(function(s){ return s.name === 'CUT SHEET'; })[0];
  var fromPosts = ps ? parseSheet(book, ps).then(function(sd){
    var n = 0, inSec = false, head = false;
    for (var r = 1; r <= sd.maxR; r++){
      var a = String(cellVal(sd, r, 1) == null ? '' : cellVal(sd, r, 1)).trim();
      if (/^\d\s*·/.test(a)){ inSec = /bracket|plate/i.test(a); head = false; continue; }
      if (!inSec) continue;
      if (!head){ if (/^bracket code$/i.test(a)) head = true; continue; }
      if (a === '') break;
      if (/weld/i.test(String(cellVal(sd, r, 4) || ''))) n += +cellVal(sd, r, 2) || 0;
    }
    return n;
  }) : Promise.resolve(0);
  return fromPosts.then(function(n){
    if (n || !cut) return n;
    return parseSheet(book, cut).then(function(sd){
      if (!/^top/i.test(String(fenceLabel(sd, /^mount:?$/i)).trim())) return 0;
      var H = null, cs = [];
      for (var r = 1; r <= Math.min(sd.maxR, 40) && H == null; r++) for (var c = 1; c <= 20; c++){ var t = String(cellVal(sd, r, c) || '').trim(); if (/^(left|right) post$/i.test(t)){ H = r; cs.push(c); } }
      if (H == null) return 0;
      for (var c2 = 1; c2 <= 20; c2++){ if (cs.indexOf(c2) < 0 && /^(left|right) post$/i.test(String(cellVal(sd, H, c2) || '').trim())) cs.push(c2); }
      var m = 0;
      for (var r2 = H + 1; r2 <= sd.maxR; r2++) cs.forEach(function(c){ var k = fenceKind(cellVal(sd, r2, c)); if (k && k !== 'float') m++; });
      return m;
    });
  }).catch(function(){ return 0; });
}
// Pickets Cut by Fab (Dave's YES / NO in Shop Cuts), big enough to see from across the shop
function pkBanner(){
  var y = !!(cur && cur.done[PK_KEY]);
  // a big tick box on the left and a "tap" button on the right, so it reads as something to press
  return '<button type="button" class="pkban' + (y ? ' yes' : '') + '" data-pkt="' + (y ? '0' : '1') + '"><span class="pkbox' + (y ? ' on' : '') + '" aria-hidden="true">' + (y ? '✓' : '') + '</span>' +
    '<span class="pkt"><b>' + (y ? 'Pickets cut' : 'Pickets NOT cut yet') + '</b><small>Shared with Dave’s tablet' + (y ? '' : ' · Fab or you can check it off') + '</small></span>' +
    '<span class="pkgo">' + (y ? 'Tap to undo' : 'Tap to check off') + '</span></button>';
}
function fencePicketsTab(book, item){
  var sd = item.sd, v = function(r, c){ var x = c == null ? null : cellVal(sd, r, c); return x == null ? '' : x; }, H = null, col = {};
  if (!/fence/i.test(String(v(1, 1)))) return null;
  for (var r = 1; r <= 40 && H == null; r++) if (/^unit$/i.test(String(v(r, 1)).trim())) H = r;
  if (H == null) return null;
  for (var c = 1; c <= Math.max(sd.maxC || 0, 22); c++){
    var hh = String(v(H, c)).trim().toLowerCase();
    if (/^pickets?$/.test(hh) && col.n == null) col.n = c;
    if (/^picket (cut|length)$/.test(hh) && col.len == null) col.len = c;
    if (/^1st space/.test(hh) && col.sp == null) col.sp = c;
  }
  if (col.n == null) return null;
  // older fence sheets have one picket length for the whole job, in the info block (Picket cut:)
  var jobLen = col.len == null ? fenceLabel(sd, /^picket (cut|length):?$/i) : '';
  var ops = [];
  for (var r2 = H + 1; r2 <= (sd.maxR || 0); r2++){
    var u = String(v(r2, 1)).trim(), n = +v(r2, col.n) || 0;
    if (u === '' || isNaN(+u) || n <= 0) continue;
    ops.push({ u: u, n: n, len: col.len == null ? jobLen : v(r2, col.len), sp: v(r2, col.sp) });
  }
  if (!ops.length) return null;
  var len = function(x){ return x === '' || x == null ? '' : typeof x === 'number' ? fmt16(x) : String(x); };
  var total = ops.reduce(function(a, o){ return a + o.n; }, 0), byLen = [];
  ops.forEach(function(o){ var k = len(o.len), g = byLen.filter(function(x){ return x.k === k; })[0]; if (!g){ g = { k: k, raw: +o.len || 0, n: 0, ops: [] }; byLen.push(g); } g.n += o.n; g.ops.push(o.u); });
  byLen.sort(function(a, b){ return b.raw - a.raw; });
  var N = 4, fake = { cells: {}, hr: {}, hc: {}, w: {}, merges: [], maxR: 0, maxC: N }, R = 0, YEL = 'background:#FFF2CC;', WHT = 'background:#FFFDF8;';
  var HD = 'background:#DCE4EC;box-shadow:0 2px 0 #C3CFDB;font-size:16px;';
  var put = function(c, val, o){ fake.cells[R + ':' + c] = Object.assign({ v: val }, o || {}); };
  var info = function(lab, val, cls){ R++; var z = (R % 2 ? WHT : YEL) + (cls ? '' : 'font-size:16px;font-weight:600;height:34px;'); put(1, lab, { c: 1, css: z, cls: cls }); put(2, String(val), { c: 1, b: 1, css: z, cls: cls ? cls.replace('hilab', 'hival') : '' }); fake.merges.push({ r1: R, r2: R, c1: 2, c2: N }); };
  R++; put(1, 'PICKETS', { b: 1 });
  [['Job', /^job:?$/i], ['Picket', /^picket:?$/i], ['Punch on centre', /^punch on cent(re|er):?$/i]].forEach(function(a){ var x = fenceLabel(sd, a[1]); if (String(x).trim() !== '') info(a[0], typeof x === 'number' || /^\d+(\.\d+)?$/.test(String(x).trim()) ? len(+x) : x); });
  info('Number of pickets', total, 'hilab');
  info('Picket length', byLen.length === 1 ? (byLen[0].k || 'not on this cut sheet (older template)') : byLen.length + ' lengths · see below', 'hilab');
  info('Pickets cut', '\u0001PK', 'hilab');   // filled in when the tab is drawn (YES / NO from Shop Cuts)
  R++;
  R++; put(1, '1 · Picket lengths');
  R++; ['Picket length', 'Number of pickets', 'Openings', ''].forEach(function(t, i){ put(i + 1, t, { c: 1, css: HD }); }); fake.merges.push({ r1: R, r2: R, c1: 3, c2: N });
  byLen.forEach(function(g, i){ R++; var z = i % 2 ? YEL : WHT; put(1, g.k || 'Not listed', { c: 1, b: 1, css: z + 'font-size:26px;height:70px;' }); put(2, String(g.n), { c: 1, b: 1, css: z + 'font-size:26px;' }); put(3, g.ops.join(', '), { c: 1, css: z + 'font-size:18px;font-weight:700;' }); fake.merges.push({ r1: R, r2: R, c1: 3, c2: N }); });
  if (byLen.length > 1){
    R++;
    R++; put(1, '2 · By opening');
    R++; ['Opening', 'Pickets', 'Picket length', '1st space (to hole edge)'].forEach(function(t, i){ put(i + 1, t, { c: 1, css: HD }); });
    ops.forEach(function(o, i){ R++; var z = i % 2 ? YEL : WHT; put(1, o.u, { c: 1, b: 1, css: z + 'font-size:24px;height:64px;' }); put(2, String(o.n), { c: 1, b: 1, css: z + 'font-size:24px;' }); put(3, len(o.len), { c: 1, b: 1, css: z + 'font-size:24px;' }); put(4, len(o.sp), { c: 1, b: 1, css: z + 'font-size:24px;' }); });
  }
  fake.maxR = R;
  return { sh: { name: 'PICKETS', pa: '', state: 'visible' }, sd: fake, label: 'Pickets' };
}
// fence jobs: the openings on the INPUT sheet, drawn as one layout. A post shared by two openings is listed on one side and
// "Open" on the other; Cor turns right, Incor turns left, Mid carries straight on, and End starts or finishes a run.
function readFenceUnits(sd){
  var H = null; for (var r = 1; r <= 40 && H == null; r++) if (/^unit$/i.test(String(cellVal(sd, r, 1) || '').trim()) && /left post/i.test(String(cellVal(sd, r, 4) || ''))) H = r;
  if (H == null) return null;
  var ops = [];
  for (var r = H + 1; r <= (sd.maxR || H + 200); r++){
    var u = cellVal(sd, r, 1), oo = cellVal(sd, r, 2); if (u == null || String(u).trim() === '' || oo == null || String(oo).trim() === '') break;
    ops.push({ tag: String(u).trim(), len: oo, l: String(cellVal(sd, r, 4) || '').trim().toLowerCase(), r: String(cellVal(sd, r, 6) || '').trim().toLowerCase(), gate: /^y/i.test(String(cellVal(sd, r, 3) || '')) });
  }
  if (!ops.length) return null;
  var code = function(t){ t = fenceKind(t, true); return t === 'end' ? 'E' : t === 'mid' ? 'CJ' : t === 'cor' ? 'EC' : t === 'incor' ? 'IC' : ''; };
  var mount = String(cellVal(sd, 8, 2) || 'Fascia').trim(), secs = [];
  ops.forEach(function(o, i){
    var nx = ops[i + 1], shared = o.r !== 'open' ? o.r : nx ? nx.l : 'end';
    var rc = code(shared) || 'E', prev = secs[i - 1];
    var lc = i === 0 ? (code(o.l) || 'E') : (prev.r === 'E' ? (code(o.l) || 'E') : prev.r + 'O');
    if (i === ops.length - 1 && rc !== 'E') rc = 'E';
    secs.push({ tag: o.tag + (o.gate ? ' gate' : ''), l: lc, r: rc, fl: '', fr: '', len: o.len, mids: '', al: '', ar: '', ns: '', pl: '', pr: '' });
  });
  return { Fence: { unit: 'Fence', label: 'Fence layout', mount: /^top/i.test(mount) ? 'Top' : mount, secs: secs } };
}
// base plate codes in plain words: Cen = centred on the plate, Off = offset (post not centred), Rev = reverse offset.
// Plates: 4x4 for 2x2 posts. (3x2 posts are left out for now.)
// plate codes in full words for the weld tablet: E-Off-L = End Offset Left, IC-Cen = Inside Corner Centered, Mid-Cen = Mid Centered
var BP_WORDS = { Cor: 'Corner', Incor: 'Inside Corner', E: 'End', EC: 'End Corner', IC: 'Inside Corner', Mid: 'Mid', Joint: 'Joint', T: 'T', W: 'Wall End', '6EP': 'Double Corner End' };
function bpName(code){
  var p = String(code || '').trim().split('-'), out = [BP_WORDS[p[0]] || BP_WORDS[Object.keys(BP_WORDS).filter(function(k){ return k.toLowerCase() === String(p[0]).toLowerCase(); })[0]] || p[0]];
  p.slice(1).forEach(function(x){ x = x.toLowerCase(); out.push(x === 'cen' ? 'Centered' : x === 'off' ? 'Offset' : x === 'rev' ? 'Reverse Offset' : x === 'l' ? 'Left' : x === 'r' ? 'Right' : x); });
  return out.join(' ');
}
// the Base plates list for the weld tablet, from the Post Sheet's plate section: merged by plate type, quantities added up
function weldPlates(item, done){
  var L = item.L, pre = item.sh.name + '|', sec = null, head = null, list = [], byKey = {};
  for (var i = 0; i < L.rows.length; i++){
    var r = L.rows[i], t0 = L.txt(r, L.cols[0]);
    if (SEC_RE.test(t0)){ sec = /bracket|plate/i.test(t0) ? r : null; head = null; continue; }
    if (sec == null) continue;
    if (!L.cols.some(function(c){ return L.txt(r, c) !== ''; })) break;
    if (head == null){ if (L.cols.some(function(c){ return L.txt(r, c) === '✓'; })) head = r; continue; }
    var code = t0.trim(); if (!bpDesc(code)) continue;
    var qc = L.cols.filter(function(c){ return /^qty$/i.test(L.txt(head, c)); })[0], mc = L.cols.filter(function(c){ return /method/i.test(L.txt(head, c)); })[0], ck = L.cols.filter(function(c){ return L.chk[r + ':' + c]; })[0];
    // left and right ends are welded the same, and so are end corners and inside corners
    var key = /^(EC|IC)-Cen$/i.test(code) ? 'Corner-Cen' : code.replace(/-(L|R)$/i, ''), q = +L.txt(r, qc) || 0, m = String(L.txt(r, mc) || '').trim();
    if (/^weld-on plate$/i.test(m) && /-Cen$/i.test(key)) m = 'WELD-ON Centered';
    if (!byKey[key]){ byKey[key] = { key: key, code: code, sides: [], corners: [], qty: 0, method: m, ticked: true }; list.push(byKey[key]); }
    var it = byKey[key]; it.qty += q; if (/-(L|R)$/i.test(code)) it.sides.push(code.slice(-1).toUpperCase()); if (key === 'Corner-Cen') it.corners.push(code.slice(0, 2).toUpperCase());
    if (ck != null && !done[pre + 'c' + r + ':' + ck]) it.ticked = false;
  }
  if (!list.length) return '';
  var h = '<tr class="subhdr"><td>Base plate</td><td>Quantity</td><td class="c">Jim</td><td>How it’s welded</td></tr>';
  list.forEach(function(it, i){
    var name = bpName(it.key), both = it.sides.length > 1, size = bpDesc(it.code).replace(/ · .*$/, '');
    var sub = size + (it.sides.length ? ' · ' + (both ? 'left and right ends, welded the same' : (it.sides[0] === 'L' ? 'left end' : 'right end')) : '') +
      (it.corners.length ? ' · ' + (it.corners.length > 1 ? 'end corners and inside corners, welded the same' : (it.corners[0] === 'EC' ? 'end corners' : 'inside corners')) : '');
    var how = String(it.method).replace(/^weld-on\s*/i, 'Weld-on, ').replace(/rev offset/i, 'reverse offset').replace(/, (\w)/, function(a, b){ return ', ' + b.toLowerCase(); });
    h += '<tr class="data' + (it.ticked ? ' rowdone' : '') + '"><td class="bp"><span class="bpw">' + bpIcon(it.code) + '<span>' + esc(name) + '<small class="bpd">' + esc(sub) + '</small></span></span></td>' +
      '<td class="num c">' + it.qty + '</td><td class="chk ro' + (it.ticked ? ' on' : '') + '"><span class="box">✓</span></td><td>' + esc(how) + '</td></tr>';
  });
  return h;
}
// top mount fences: the base plates follow the top mount railing rules. End posts are offset (the plate reaches in under the fence),
// mid and corner posts are centred, and an Open side has no post (the next opening's post covers it).
function fenceTop(item){ return !!(WELD && item && item.L && item.L.fence && /^top/i.test(String(fenceLabel(item.sd, /^mount:?$/i)).trim())); }
function fencePlateSize(item){ var w = String(fenceLabel(item.sd, /^post wall:?$/i)); return /3\s*x\s*3/i.test(w) ? '5x5' : '4x4'; }
function fencePlateCode(t, side){ t = fenceKind(t); return t === 'end' ? 'E-Off-' + side : t === 'mid' ? 'Mid-Cen' : t === 'cor' ? 'Cor-Cen' : t === 'incor' ? 'Incor-Cen' : ''; }
function fencePlates(item){
  var L = item.L, cs = {}, n = { end: 0, mid: 0, cor: 0, rt: 0, lt: 0 }, sides = {};
  L.cols.forEach(function(c){ var t = L.txt(L.hdr, c).trim(); if (/^left post$/i.test(t)) cs[c] = 'L'; if (/^right post$/i.test(t)) cs[c] = 'R'; });
  L.rows.forEach(function(r){ if (r <= L.hdr) return; Object.keys(cs).forEach(function(c){ var t = fenceKind(L.txt(r, +c)); if (t === 'end'){ n.end++; sides[cs[c]] = 1; } else if (t === 'mid') n.mid++; else if (t === 'cor'){ n.cor++; n.rt++; } else if (t === 'incor'){ n.cor++; n.lt++; } }); });
  var size = fencePlateSize(item), rows = [];
  if (n.end) rows.push({ code: 'E-Off-' + (sides.L ? 'L' : 'R'), name: 'End Offset', q: n.end, sub: size + ' plate · ' + (sides.L && sides.R ? 'both ends of the fence, welded the same' : 'end of the fence'), how: 'Weld-on, offset: post at the outer end, plate reaches in under the fence' });
  if (n.mid) rows.push({ code: 'Mid-Cen', name: 'Mid Centered', q: n.mid, sub: size + ' plate', how: 'Weld-on, centered' });
  // corners turning right (Cor) and left (Incor) are welded the same, so they're one line with the total
  if (n.cor) rows.push({ code: n.rt ? 'Cor-Cen' : 'Incor-Cen', name: 'Corner Centered', q: n.cor, sub: size + ' plate · ' + (n.rt && n.lt ? 'corners turning right and left, welded the same' : n.rt ? 'corners turning right' : 'corners turning left'), how: 'Weld-on, centered' });
  if (!rows.length) return '';
  return '<table class="sheet bplist"><tr class="subhdr"><td>Base plate</td><td>Quantity</td><td>How it’s welded</td></tr>' + rows.map(function(x){
    return '<tr class="data"><td class="bp"><span class="bpw">' + bpIcon(x.code, 'R') + '<span>' + esc(x.name) + '<small class="bpd">' + esc(x.sub) + '</small></span></span></td><td class="c num"><b>' + x.q + '</b></td><td>' + esc(x.how) + '</td></tr>';
  }).join('') + '</table>';
}
// Custom posts tab (Shop Welds, top mount): a top-down diagram per rail, posts left end → right end, each with its base plate
// turned and slid the way it's welded. Codes from the Custom Posts sheet: E-Off/Cen/Rev-L|R (ends), M-Off/Cen/Rev-L|R and
// Mid-Cen (mids), EC/IC/FC/Joint-Cen (corners and joints, centered), FL … (float posts, no plate).
function cpPlate(code, pos){
  var c = String(code || '').trim(), m;
  if (/^FL\b/i.test(c)) return { k: 'none', what: 'Float post · no plate' };
  if ((m = /^E-(Off|Cen|Rev)-(L|R)$/i.exec(c))) return { k: m[1].toLowerCase(), end: m[2].toUpperCase(), what: 'End · ' + { off: 'offset', cen: 'centered', rev: 'reverse offset' }[m[1].toLowerCase()] };
  if ((m = /^M(?:id)?-(Off|Rev)-(L|R)$/i.exec(c))) return { k: 'mid' + m[1].toLowerCase(), side: m[2].toUpperCase(), what: 'Mid · ' + (m[1].toLowerCase() === 'rev' ? 'reverse offset ' : 'offset ') + (m[2].toUpperCase() === 'L' ? 'left' : 'right') };
  if (/^M(?:id)?-Cen$/i.test(c)) return { k: 'cen', what: 'Mid · centered' };
  if (/^(EC|IC|FC)-Cen$/i.test(c)) return { k: 'cen', what: (/^IC/i.test(c) ? 'Inside corner' : /^FC/i.test(c) ? 'Flat corner' : 'Corner') + ' · centered' };
  if (/^(Joint-Cen|CJ)$/i.test(c)) return { k: 'cen', what: 'Joint · centered' };
  return { k: 'unk', what: c ? 'Check the cut sheet' : '' };
}
function customPlates(item){
  if (!WELD || !item || !item.sh || item.sh.name !== 'CUSTOM POST CUT') return '';
  var sd = item.sd, v = function(r, c){ var x = cellVal(sd, r, c); return x == null ? '' : String(x).trim(); };
  // columns found by their headings (the sheet's layout has changed before): Position, Type, and Mount when the sheet has one
  var rails = [], curR = null, hdr = 0, cPos = 2, cType = 3, cMount = 0;
  for (var r = 1; r <= (sd.maxR || 300); r++){
    var a = v(r, 1);
    if (/^post\s*#?$/i.test(a)){ hdr = r; cMount = 0; for (var c = 2; c <= 30; c++){ var hc = v(r, c); if (/^position$/i.test(hc)) cPos = c; else if (/^type$/i.test(hc)) cType = c; else if (/^(eff\.?\s*)?mount$/i.test(hc)) cMount = c; } continue; }
    if (!hdr || !a) continue;
    if (/^post\s+\d+/i.test(a)){ if (!curR){ curR = { name: '', posts: [] }; rails.push(curR); } curR.posts.push({ n: a.replace(/^post\s+/i, ''), pos: v(r, cPos), code: v(r, cType), mount: cMount ? v(r, cMount) : '' }); }
    else if (!/^(total|deck|top rail)\b/i.test(a)){ curR = { name: a.replace(/\s*·\s*\d+\s*posts?$/i, ''), posts: [] }; rails.push(curR); }
  }
  var jobTop = isTop(), fasH = fasBrackets(rails);
  rails = rails.filter(function(rl){ return rl.posts.some(function(p){ return p.mount ? /^top/i.test(p.mount) : jobTop; }); });
  if (!rails.length) return fasH;
  return fasH + '<div class="cpwrap"><div class="cphead">Base plate orientation <small>Looking down from above · rail runs left end → right end · posts not to scale</small></div>' + rails.map(function(rl){
    var n = rl.posts.length, W = Math.max(640, n * 230), H = 230, M = 115, gap = (W - 2 * M) / Math.max(1, n - 1), y = 82, P = 26, B = 72;
    var xs = rl.posts.map(function(p, i){ return n === 1 ? W / 2 : M + i * gap; });
    var svg = '<svg class="cpsvg" viewBox="0 0 ' + W + ' ' + H + '" style="max-width:' + Math.min(W * 1.4, 1100) + 'px" role="img" aria-label="Base plate orientation, rail ' + esc(rl.name) + '">';
    svg += '<line x1="' + xs[0] + '" y1="' + y + '" x2="' + xs[n - 1] + '" y2="' + y + '" stroke="#9FB6D3" stroke-width="10" stroke-linecap="round"/>';
    rl.posts.forEach(function(p, i){
      var x = xs[i], pl = cpPlate(p.code, p.pos), top = p.mount ? /^top/i.test(p.mount) : jobTop, sh = 0, d = (B - P) / 2 - 3;
      // end offset: the plate reaches in under the rail; reverse: out past the end. Mid offset L/R: the post sits at that side of the plate.
      if (pl.k === 'off') sh = pl.end === 'L' ? d : -d;
      else if (pl.k === 'rev') sh = pl.end === 'L' ? -d : d;
      else if (pl.k === 'midoff') sh = pl.side === 'L' ? d : -d;
      else if (pl.k === 'midrev') sh = pl.side === 'L' ? -d : d;
      if (top && pl.k !== 'none' && pl.k !== 'unk') svg += '<rect x="' + (x + sh - B / 2) + '" y="' + (y - B / 2) + '" width="' + B + '" height="' + B + '" rx="5" fill="#E7EDF3" stroke="#5B6F80" stroke-width="2.5"/>' +
        '<circle cx="' + (x + sh - B / 2 + 9) + '" cy="' + (y - B / 2 + 11) + '" r="4" fill="#5B6F80"/><circle cx="' + (x + sh + B / 2 - 9) + '" cy="' + (y - B / 2 + 11) + '" r="4" fill="#5B6F80"/><circle cx="' + (x + sh - B / 2 + 9) + '" cy="' + (y + B / 2 - 11) + '" r="4" fill="#5B6F80"/><circle cx="' + (x + sh + B / 2 - 9) + '" cy="' + (y + B / 2 - 11) + '" r="4" fill="#5B6F80"/>';
      svg += pl.k === 'none' ? '<rect x="' + (x - P / 2) + '" y="' + (y - P / 2) + '" width="' + P + '" height="' + P + '" fill="#fff" stroke="#16445F" stroke-width="3" stroke-dasharray="5 4"/>'
                             : '<rect x="' + (x - P / 2) + '" y="' + (y - P / 2) + '" width="' + P + '" height="' + P + '" fill="#16445F"/>';
      svg += '<text x="' + x + '" y="' + (y + 64) + '" text-anchor="middle" font-size="20" font-weight="800" fill="#13232F">Post ' + esc(p.n) + '</text>' +
             '<text x="' + x + '" y="' + (y + 90) + '" text-anchor="middle" font-size="16" font-weight="600" fill="' + (pl.k === 'unk' ? '#9C0006' : '#3C4E5C') + '">' + esc(top ? pl.what : 'Not top mount · ' + p.mount) + '</text>' +
             '<text x="' + x + '" y="' + (y + 112) + '" text-anchor="middle" font-size="15" fill="#6B7C8A">' + esc(p.code) + '</text>';
    });
    return '<div class="cprail"><b>' + esc(rl.name || 'Custom posts') + '</b>' + svg + '</svg></div>';
  }).join('') + '</div>';
}
// ---------- fascia / inside mount custom posts: where the brackets (angles) go and how far the post stands off ----------
// Matt (Dec 17): the angle sits at the bottom of the post, flush, unless the job gives a distance down from the top of the post
// (INPUT M12, new template). The angle's leg spans the standoff. Single flange = one angle, on the side toward the rail; double
// flange = both sides. Every fascia / inside custom post is shown, screw-on or weld-on. Per-post Standoff / Bracket ht / DF·SF
// on CUSTOM POSTS win over the job's.
function wbSheet(name){ return cur && cur.book && cur.book.cache ? cur.book.cache[name] : null; }
function wbInput(){
  var I = wbSheet('INPUT'), o = { so: null, bh: null, down: null, angle: '', weld: null }, n = function(x){ var v = parseFloat(x); return isNaN(v) ? null : v; };
  if (I){
    o.so = n(cellVal(I, 11, 2)); o.bh = n(cellVal(I, 9, 2));
    // the weld-on bracket block (J10:M14) only exists on the Dec 17 template: go by its labels, never by the cells alone
    for (var r = 9; r <= 16; r++){ var lab = String(cellVal(I, r, 10) || '');
      if (/distance down from top of post/i.test(lab)) o.down = n(cellVal(I, r, 13));
      else if (/^angle size/i.test(lab)) o.angle = String(cellVal(I, r, 13) || '').trim();
      else if (/^applies\?/i.test(lab)) o.weld = /^yes$/i.test(String(cellVal(I, r, 13) || '').trim()); }
  }
  if (o.so == null) o.so = n(cutInfo(/^standoff/i)); if (o.bh == null) o.bh = n(cutInfo(/^bracket height$/i));
  return o;
}
// per post from CUSTOM POSTS: { '<rail>|<post #>': { so, bh, df } }
function wbPosts(){
  var S = wbSheet('CUSTOM POSTS'), out = {}; if (!S) return out;
  var t = function(r, c){ var x = cellVal(S, r, c); return x == null ? '' : String(x).trim(); }, hdr = 0, col = {};
  for (var r = 1; r <= 20 && !hdr; r++) if (/^post\s*#$/i.test(t(r, 2))) hdr = r;
  if (!hdr) return out;
  for (var c = 1; c <= 20; c++){ var h = t(hdr, c).toLowerCase(); if (h === 'standoff') col.so = c; else if (h === 'bracket ht') col.bh = c; else if (/^df\s*\/\s*sf$/.test(h)) col.df = c; }
  for (r = hdr + 1; r <= (S.maxR || 300); r++){ var a = t(r, 1), b = t(r, 2); if (!a || !b) continue;
    var n = function(k){ var v = col[k] ? parseFloat(t(r, col[k])) : NaN; return isNaN(v) ? null : v; };
    out[a + '|' + b] = { so: n('so'), bh: n('bh'), df: col.df ? t(r, col.df).toUpperCase() : '' }; }
  return out;
}
function fasKind(p, ov, rl, i){
  var ty = String(p.code || '').toUpperCase().replace(/\s+/g, ' ').trim(), n = rl.posts.length, end = i === 0 ? 'L' : i === n - 1 ? 'R' : '';
  if (/^FL\b/.test(ty)) return { k: 'none', what: 'Float post · no bracket' };
  var fb = fasBracket(ty.replace(/^3X2\s*/, '3X2')), fam = ov && /^(DF|SF)$/.test(ov.df) ? ov.df.toLowerCase() : /\bSF[LR]?$/.test(ty) ? 'sf' : /\bDF[LR]?$/.test(ty) ? 'df' : fb.fam;
  if (fam === 'fc') return { k: 'fc', what: 'Corner · 5x3 angle', fam: 'fc' };
  if (fam === 'sf'){ var side = n > 1 && end === 'L' ? 'R' : n > 1 && end === 'R' ? 'L' : (/L$/.test(ty) ? 'L' : 'R');   // toward the rail
    return { k: 'sf', side: side, what: 'Single · ' + (side === 'L' ? 'left' : 'right') + ' side', fam: 'sf' }; }
  return { k: 'df', what: 'Double flange', fam: 'df' };
}
function fasBrackets(rails){
  var jm = String((cur && cur.mount) || cutInfo(/^mount$/i) || '');
  var isFas = function(p){ var m = p.mount || jm; return /fascia|inside/i.test(m); };
  rails = rails.filter(function(rl){ return rl.posts.some(isFas); });
  if (!rails.length) return '';
  var J = wbInput(), PO = wbPosts(), inside = /inside/i.test(jm), wall = inside ? 'WALL' : 'FASCIA', f16 = function(x){ return x == null ? '—' : String(fmt16(x)).replace(/^0\s+/, '') + '"'; };
  var ang = J.angle ? J.angle.replace(/x/i, 'x') + ' angle' : 'angle';
  var where = J.down != null ? 'Top of the angle ' + f16(J.down) + ' down from the top of the post' : 'Flush with the bottom of the post';
  var anyWeld = false, so0 = J.so, bh0 = J.bh || 5, weldOn = function(so, kind){ return kind.k === 'fc' || (so != null && Math.abs(so - 1.5) > .01) || J.weld === true; };
  var o = '<div class="cpwrap fbwrap"><div class="cphead">Fascia brackets' + (inside ? ' (inside mount)' : '') +
    '<small>' + esc(where) + ' · angle leg spans the standoff · single flange goes on the side toward the rail</small></div>';
  rails.forEach(function(rl){ var tg = String(rl.name || '').split('·')[0].trim(); rl.posts.forEach(function(p, i){ if (!isFas(p)) return; var ov = PO[tg + '|' + String(p.n).replace(/^post\s*/i, '')], kd = fasKind(p, ov, rl, i); if (kd.k !== 'none' && weldOn(ov && ov.so != null ? ov.so : so0, kd)) anyWeld = true; }); });
  // side view: one detail with the job's numbers
  var k = 20, so = so0 != null ? so0 : 1.5, bh = bh0, PW = 2 * k, H = 300, sx = 190, gap = Math.max(10, so * k), px = sx + gap, postTop = 30, postBot = 250;
  var bTop = J.down != null ? postTop + 30 : postBot - bh * k, bBot = J.down != null ? postTop + 30 + bh * k : postBot;
  var sv = '<svg class="cpsvg fbside" viewBox="0 0 640 ' + H + '" style="max-width:640px" role="img" aria-label="Side view of a fascia post and its bracket">';
  sv += '<defs><pattern id="fbh" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="8" stroke="#AEB9C3" stroke-width="3"/></pattern></defs>';
  sv += '<rect x="20" y="' + (postTop + 40) + '" width="' + (sx - 20) + '" height="' + (H - postTop - 50) + '" fill="url(#fbh)" stroke="#8D9BA7"/>' +
        '<text x="' + ((sx + 20) / 2) + '" y="' + (postTop + 30) + '" text-anchor="middle" font-size="13" font-weight="800" fill="#6B7C8A">' + (inside ? 'WALL' : 'DECK') + '</text>' +
        '<text x="' + (sx - 8) + '" y="' + (H - 18) + '" text-anchor="end" font-size="12" font-weight="800" fill="#6B7C8A">' + wall + ' FACE</text>';
  // post (break line in the middle: not to scale up the post)
  sv += '<rect x="' + px + '" y="' + postTop + '" width="' + PW + '" height="' + (postBot - postTop) + '" fill="#16445F"/>' +
        '<path d="M' + (px - 6) + ' 132 l' + (PW + 12) + ' -10 M' + (px - 6) + ' 142 l' + (PW + 12) + ' -10" stroke="#fff" stroke-width="5"/>' +
        '<text x="' + (px + PW + 10) + '" y="' + (postTop + 14) + '" font-size="14" font-weight="800" fill="#13232F">Post</text>' +
        '<text x="' + (px + PW + 10) + '" y="' + (postBot + 4) + '" font-size="12" font-weight="700" fill="#6B7C8A">bottom of post</text>';
  // the angle: fills the standoff, from its start up/down the bracket height
  sv += '<rect x="' + sx + '" y="' + bTop + '" width="' + (px - sx) + '" height="' + (bBot - bTop) + '" fill="#F28C28" stroke="#B35F0F" stroke-width="2"/>' +
        '<rect x="' + (sx - 5) + '" y="' + bTop + '" width="5" height="' + (bBot - bTop) + '" fill="#B35F0F"/>';
  // weld marks where the angle meets the post
  if (anyWeld) for (var y = bTop + 6; y < bBot - 2; y += 10) sv += '<path d="M' + (px - 3) + ' ' + y + ' l3 4 l-3 4" stroke="#9C0006" stroke-width="2" fill="none"/>';
  // dimensions: standoff across the top of the angle, bracket height beside it, distance down when given
  var dy = bTop - 14;
  sv += '<path d="M' + sx + ' ' + dy + ' H' + px + '" stroke="#13232F" stroke-width="1.5" marker-start="url(#fba)" marker-end="url(#fba)"/>' +
        '<defs><marker id="fba" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 1 L10 5 L0 9z" fill="#13232F"/></marker></defs>' +
        '<text x="' + (sx - 10) + '" y="' + (dy + 5) + '" text-anchor="end" font-size="15" font-weight="800" fill="#13232F">' + esc(f16(so)) + ' standoff</text>';
  var lx = px + PW + 150;
  sv += '<path d="M' + lx + ' ' + bTop + ' V' + bBot + '" stroke="#13232F" stroke-width="1.5" marker-start="url(#fba)" marker-end="url(#fba)"/>' +
        '<path d="M' + (px + PW + 4) + ' ' + bTop + ' H' + (lx + 6) + ' M' + (px + PW + 4) + ' ' + bBot + ' H' + (lx + 6) + '" stroke="#9AA8B4" stroke-dasharray="4 3"/>' +
        '<text x="' + (lx + 10) + '" y="' + ((bTop + bBot) / 2 + 5) + '" font-size="15" font-weight="800" fill="#13232F">' + esc(f16(bh)) + ' bracket</text>';
  if (J.down != null){ var dx = px + PW + 60;
    sv += '<path d="M' + dx + ' ' + postTop + ' V' + bTop + '" stroke="#9C0006" stroke-width="1.5" marker-start="url(#fba)" marker-end="url(#fba)"/>' +
          '<text x="' + (dx + 8) + '" y="' + (postTop + 22) + '" font-size="14" font-weight="800" fill="#9C0006">' + esc(f16(J.down)) + ' down from top</text>'; }
  else sv += '<text x="' + (px + PW + 10) + '" y="' + (postBot - 34) + '" font-size="13" font-weight="800" fill="#B35F0F">flush with the bottom</text>';
  sv += '<text x="' + (sx - 10) + '" y="' + ((bTop + bBot) / 2 + 5) + '" text-anchor="end" font-size="14" font-weight="800" fill="#B35F0F">' + esc(anyWeld ? ang + ' (welded)' : 'bracket (screw-on)') + '</text></svg>';
  o += '<div class="fbrow"><div class="fbcap">Side view · looking along the rail</div>' + sv + '</div>';
  // from above, per rail, drawn as if standing on the deck looking out (so left is left): fascia = posts outside the fascia,
  // past the deck edge; inside mount = posts on the deck side of the wall. Angles in orange.
  o += rails.map(function(rl){
    var tag = String(rl.name || '').split('·')[0].trim(), P = rl.posts, n = P.length, gapX = 230, M = 120, W = Math.max(660, M * 2 + (n - 1) * gapX), kk = 14;
    var xs = P.map(function(p, i){ return n === 1 ? W / 2 : M + i * (W - 2 * M) / (n - 1); });
    var gpx = function(so){ return Math.max(8, (so != null ? so : 1.5) * kk); }, maxG = Math.max.apply(null, P.map(function(p){ var ov = PO[tag + '|' + String(p.n).replace(/^post\s*/i, '')]; return gpx(ov && ov.so != null ? ov.so : so0); }));
    // fascia: labels, posts, gap, fascia face, deck at the bottom. inside: wall at the top, gap, posts, labels, deck words at the bottom.
    var Hh = inside ? 240 : 290, face = inside ? 70 : 200, band = inside ? [10, 70] : [200, 260];
    var s = '<svg class="cpsvg" viewBox="0 0 ' + W + ' ' + Hh + '" style="max-width:' + Math.min(W * 1.3, 1100) + 'px" role="img" aria-label="Brackets from above, rail ' + esc(tag) + '">' +
      '<defs><pattern id="fbh2" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="8" stroke="#C3CCD4" stroke-width="3"/></pattern></defs>' +
      '<rect x="10" y="' + band[0] + '" width="' + (W - 20) + '" height="' + (band[1] - band[0]) + '" fill="url(#fbh2)" stroke="#8D9BA7"/>' +
      '<text x="20" y="' + (inside ? 46 : 236) + '" font-size="13" font-weight="800" fill="#6B7C8A">' + (inside ? 'WALL (outside)' : 'DECK · you’re standing here looking out') + '</text>' +
      (inside ? '<text x="20" y="' + (Hh - 10) + '" font-size="13" font-weight="800" fill="#6B7C8A">DECK · you’re standing here looking out</text>' : '') +
      '<text x="' + (W - 20) + '" y="' + (face + (inside ? 16 : -6)) + '" text-anchor="end" font-size="11" font-weight="800" fill="#6B7C8A">' + wall + ' FACE</text>';
    P.forEach(function(p, i){
      var ov = PO[tag + '|' + String(p.n).replace(/^post\s*/i, '')] || null, kd = fasKind(p, ov, rl, i), x = xs[i];
      var fas = isFas(p), so = ov && ov.so != null ? ov.so : so0, bh = ov && ov.bh != null ? ov.bh : bh0, gp = gpx(so), pw = (/3x2/i.test(p.code) ? 3 : 2) * kk, pd = 2 * kk;
      var py0 = inside ? face + gp : face - gp - pd, pyF = inside ? py0 : py0 + pd;   // pyF = the post face toward the wall
      if (fas && kd.k !== 'none'){
        var ag = function(sd){ var x0 = sd === 'L' ? x - pw / 2 : x + pw / 2, dir = sd === 'L' ? -1 : 1;
          return '<path d="M' + x0 + ' ' + pyF + ' V' + face + ' H' + (x0 + dir * 2 * kk) + '" fill="none" stroke="#F28C28" stroke-width="5"/>'; };
        if (kd.k === 'df' || kd.k === 'fc') s += ag('L') + ag('R'); else if (kd.k === 'sf') s += ag(kd.side);
      }
      s += '<rect x="' + (x - pw / 2) + '" y="' + py0 + '" width="' + pw + '" height="' + pd + '" fill="' + (kd.k === 'none' ? '#fff' : '#16445F') + '" stroke="#16445F" stroke-width="3"' + (kd.k === 'none' ? ' stroke-dasharray="5 4"' : '') + '/>';
      var method = !fas ? 'Not ' + (inside ? 'inside' : 'fascia') + ' · ' + p.mount : kd.k === 'none' ? '' : weldOn(so, kd) ? 'WELD-ON' : 'screw-on', extra = [];
      if (fas && kd.k !== 'none' && so !== so0) extra.push(f16(so) + ' standoff'); if (fas && kd.k !== 'none' && bh !== bh0) extra.push(f16(bh) + ' bracket');
      var ly = inside ? py0 + pd + 26 : 30, line = function(dy, t, sz, w, c){ return '<text x="' + x + '" y="' + (ly + dy) + '" text-anchor="middle" font-size="' + sz + '" font-weight="' + w + '" fill="' + c + '">' + esc(t) + '</text>'; };
      s += line(0, 'Post ' + String(p.n), 19, 800, '#13232F') + line(22, fas ? kd.what : '', 15, 700, '#3C4E5C') +
           line(42, method + (extra.length ? ' · ' + extra.join(' · ') : ''), 14, 800, method === 'WELD-ON' ? '#B35F0F' : '#6B7C8A') + line(60, p.code, 13, 400, '#6B7C8A');
    });
    return '<div class="cprail"><b>' + esc(rl.name || 'Custom posts') + ' · from above</b>' + s + '</svg></div>';
  }).join('');
  return o + '</div>';
}
// Shop Welds: Welding complete straight from the job list. The sign-off is saved like one made inside the job, then the hard copy is
// made and the job moves to Completed (catchUpCompleted does that for any welded job still in Ready To Fab).
function weldAsk(f, signFn){
  if (!f) return;
  var m = el('modal'), inp = el('modalInput'), yes = el('modalYes'), no = el('modalNo'), t = el('modalText'), nm = f.name.replace(/\.(xls[xm]|pdf)$/i, ''), sign = signFn || weldSign;
  // Ian, Chris, then any names typed here before (Other…)
  var others = (lsGet('shop-others') || []).filter(function(n){ return !SHOP_CREW.concat(WELD_CREW).some(function(c){ return c.toLowerCase() === n.toLowerCase(); }); }), close = function(){ m.hidden = true; inp.hidden = true; inp.type = 'password'; yes.hidden = false; yes.textContent = 'OK'; m.classList.remove('wask'); };
  t.innerHTML = '<b class="big">Welding complete?</b><span class="wjob">' + esc(nm) + '</span>Who welded it?<span class="wnames">' +
    WELD_CREW.concat(others).map(function(n){ return '<button type="button" class="btn pri big" data-wn="' + esc(n) + '">' + esc(n) + '</button>'; }).join('') +
    '<button type="button" class="btn big" data-wn="__other">Other…</button></span>';
  m.classList.add('wask'); inp.hidden = true; yes.hidden = true; no.textContent = 'Cancel'; m.hidden = false;
  no.onclick = close;
  t.onclick = function(e){
    var b = e.target.closest('[data-wn]'); if (!b) return;
    var n = b.getAttribute('data-wn');
    if (n !== '__other'){ close(); return sign(f, n); }
    inp.type = 'text'; inp.removeAttribute('inputmode'); inp.placeholder = 'Name'; inp.setAttribute('aria-label', 'Name'); inp.value = ''; inp.hidden = false; yes.hidden = false; yes.textContent = 'Done'; setTimeout(function(){ inp.focus(); }, 100);
    yes.onclick = function(){ var v = inp.value.trim(); if (!v) return inp.focus(); close(); sign(f, v); };
    inp.onkeydown = function(ev){ if (ev.key === 'Enter') yes.click(); };
  };
}
function weldSign(f, name){
  if (!SHOP_CREW.concat(WELD_CREW, FIELD_CREW).some(function(n){ return n.toLowerCase() === name.toLowerCase(); })){
    var o = lsGet('shop-others') || []; if (!o.some(function(n){ return n.toLowerCase() === name.toLowerCase(); })){ o.push(name); lsSet('shop-others', o); }
  }
  var w = wLoad(f.id); w.fin = { by: name, at: Date.now() }; w.name = f.name; w.t = Date.now(); if (f.direct) w.direct = 1; wSave(f.id, w); writeWSum(f.id, w);
  if (f.direct) directMove(f, 'c', name, w.fin.at);
  renderList(false); toast('✓ ' + f.name.replace(/\.xls[xm]$/i, '') + ' welded · ' + name);
  // share the sign-off with the other tablets, then make the hard copy and move the job to Completed
  api('progget', { id: wId(f.id) }).then(function(r){
    var m = mergeProg(wLoad(f.id), decodeProg(r.prog ? JSON.parse(r.prog) : null)); wSave(f.id, m);
    return api('progset', { id: wId(f.id), prog: JSON.stringify(encodeProg(m)) });
  }).catch(function(){}).then(function(){ if (!f.direct) catchUpCompleted(); });
}
// ---------- gate shop drawings (PDFs in Railings / Ready To Weld; Welded moves them to Ready To Weld / Welded) ----------
var gates = lsGet('weld-gates') || [], gatesDone = lsGet('weld-gates-done') || [], gateBusy = false, curGate = null, gateZoom = 1, gateDoc = null;
var GPEND = 'weld-gate-pending';
function gateName(f){ return String(f.name || '').replace(/\.pdf$/i, ''); }
// cut sheets dropped in Ready To Weld skip Fab: they show as jobs on Ian's list, and Welded moves them to Ready To Weld / Welded
function gSheet(g){ return /\.xls[xm]$/i.test(g && g.name || ''); }
function pdfGates(){ return gates.filter(function(g){ return !gSheet(g); }); }
function directJobs(){ return gates.filter(gSheet).map(function(g){ return { id: g.id, name: g.name, updated: g.updated, direct: 1 }; }); }
function directMove(f, a, by, at){
  var p = gatePend().filter(function(x){ return x.id !== f.id; });
  p.push({ k: Date.now() + ':' + f.id, id: f.id, a: a, at: at || Date.now(), by: by || '', f: { id: f.id, name: f.name, updated: f.updated } }); lsSet(GPEND, p);
  gateApply(gates, gatesDone); flushGates().catch(function(){});
}
function gatePend(){ return lsGet(GPEND) || []; }
function kvDel(k){ return store('kv', 'readwrite', function(s){ return s.delete(k); }).catch(function(){}); }
function kvKeys(){ return store('kv', 'readonly', function(s){ return s.getAllKeys(); }).catch(function(){ return []; }); }
function gateSave(){ lsSet('weld-gates', gates); lsSet('weld-gates-done', gatesDone); }
// what the tablet shows: the backend's lists with this tablet's not-yet-sent sign-offs and undos laid over them
function gateApply(list, done){
  var p = gatePend(), byId = {};
  list = list.slice(); done = done.slice();
  p.forEach(function(x){
    var inL = list.filter(function(g){ return g.id === x.id; })[0], inD = done.filter(function(g){ return g.id === x.id; })[0], g = inL || inD || x.f;
    if (!g) return;
    list = list.filter(function(y){ return y.id !== x.id; }); done = done.filter(function(y){ return y.id !== x.id; });
    if (x.a === 'c') done.unshift({ id: g.id, name: g.name, updated: g.updated, doneAt: x.at, by: x.by });
    else list.push({ id: g.id, name: g.name, updated: g.updated });
  });
  list.forEach(function(g){ byId[g.id] = 1; });
  gates = list; gatesDone = done.filter(function(g){ return !byId[g.id]; }).sort(function(a, b){ return b.doneAt - a.doneAt; });
  gateSave();
}
function flushGates(){
  var p = gatePend(); if (!p.length) return Promise.resolve();
  var x = p[0];
  return api(x.a === 'c' ? 'weldcomplete' : 'welduncomplete', { id: x.id, at: x.at, by: x.by }).then(function(){
    lsSet(GPEND, gatePend().filter(function(y){ return y.k !== x.k; })); return flushGates();
  }, function(e){
    // the drawing was moved or removed in Drive: drop the request rather than retrying forever
    if (e && e.code !== 'pin' && /not found|not in|no such|not a/i.test(e.message || '')) { lsSet(GPEND, gatePend().filter(function(y){ return y.k !== x.k; })); return flushGates(); }
    throw e;
  });
}
function loadGates(){
  if (!WELD || gateBusy) return; gateBusy = true;
  flushGates().catch(function(){}).then(function(){ return api('weldlist'); }).then(function(r){
    gateBusy = false;
    gateApply(r.files || [], r.done || []);
    if (directJobs().length) prefetch();   // so straight-to-welding jobs get their Rails and Posts counts
    if (!curGate && el('gate').hidden) renderList(false);
    // keep downloaded drawings only while they're listed
    var keep = {}; gates.concat(gatesDone).forEach(function(g){ keep['gate:' + g.id] = 1; });
    kvKeys().then(function(ks){ ks.forEach(function(k){ if (/^gate:/.test(k) && !keep[k]) kvDel(k); }); });
    gates.forEach(function(g){ if (!gSheet(g)) gateFile(g).catch(function(){}); });   // so they open with no signal
  }, function(){ gateBusy = false; });
}
function gateFile(g){
  return kvGet('gate:' + g.id).then(function(c){
    if (c && c.b64 && c.updated === g.updated) return c.b64;
    return api('weldopen', { id: g.id }).then(function(r){ kvSet('gate:' + g.id, { b64: r.b64, updated: g.updated }); return r.b64; }, function(e){ if (c && c.b64) return c.b64; throw e; });
  });
}
// stair sheet PDFs open in the same stair viewer as Shop Cuts (same cut ticks, same Welded box per stair)
function weldStairFab(){ return pdfJobs.filter(function(f){ return pdfIsJob(f) && !gates.some(function(g){ return g.id === f.id; }); }); }
function openWeldStair(g){
  msg('Opening ' + gateName(g) + '…', true);
  gateFile(g).then(function(b64){ msg(''); showPdf(g, b64); }, function(e){ msg('Couldn’t open it (' + ((e && e.message) || 'no signal') + ').'); });
}
function gateCards(start){
  var day = function(t){ return esc(new Date(t).toLocaleDateString([], { month: 'short', day: 'numeric' })); };
  var fab = weldStairFab().map(function(f){ return pdfBtn(f, pdfJobs.indexOf(f), []); }).join('');
  return fab + gates.map(function(g, i){
    if (gSheet(g)) return '';
    if (pdfIsJob(g)) return pdfBtn(g, i, []).replace('data-pdf="', 'data-g="');
    var nm = gateName(g);
    return '<button type="button" class="job gjob" data-g="' + i + '"><span class="ring gring" aria-hidden="true">' + GATE_ICON + '</span>' +
      '<span class="t"><b>' + esc(nm) + '</b><span class="s"><span class="signoff">Gate drawing</span> · ready to weld' + (g.updated ? ' since ' + day(g.updated) : '') + '</span></span>' +
      '<span class="wdone" data-gweld="' + i + '" role="button" aria-label="Mark ' + esc(nm) + ' welded"><span class="box"></span><small>Welded</small></span></button>';
  }).join('');
}
var GATE_ICON = '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21V4M21 21V4M3 6h18M3 19h18M7 6v13M11 6v13M15 6v13M19 6v13"/></svg>';
function gateSign(g, name){
  if (!SHOP_CREW.concat(WELD_CREW, FIELD_CREW).some(function(n){ return n.toLowerCase() === name.toLowerCase(); })){
    var o = lsGet('shop-others') || []; if (!o.some(function(n){ return n.toLowerCase() === name.toLowerCase(); })){ o.push(name); lsSet('shop-others', o); }
  }
  var p = gatePend().filter(function(x){ return x.id !== g.id; }); p.push({ k: Date.now() + ':' + g.id, id: g.id, a: 'c', at: Date.now(), by: name, f: { id: g.id, name: g.name, updated: g.updated } }); lsSet(GPEND, p);
  gateApply(gates, gatesDone);
  toast('✓ ' + gateName(g) + ' welded · ' + name);
  if (curGate && curGate.id === g.id) gateClose(); else renderList(false);
  flushGates().catch(function(){});
}
function gateUndo(g){
  confirmBox('Undo Welded on ' + gateName(g) + '? It goes back to Ready to weld.', function(){
    var p = gatePend().filter(function(x){ return x.id !== g.id; }); p.push({ k: Date.now() + ':' + g.id, id: g.id, a: 'u', at: Date.now(), by: '', f: { id: g.id, name: g.name, updated: g.updated } }); lsSet(GPEND, p);
    gateApply(gates, gatesDone);
    toast('Undone · ' + gateName(g) + ' is back in Ready to weld');
    gateClose(); flushGates().catch(function(){});
  });
}
// pdf.js is only loaded the first time a drawing is opened
var pdfReady = null;
function loadPdfJs(){
  if (pdfReady) return pdfReady;
  pdfReady = new Promise(function(ok, bad){
    if (window.pdfjsLib) return ok(window.pdfjsLib);
    var s = document.createElement('script'); s.src = GATE_PDFJS; s.onload = function(){ if (!window.pdfjsLib) return bad(new Error('viewer')); window.pdfjsLib.GlobalWorkerOptions.workerSrc = GATE_WORKER; ok(window.pdfjsLib); };
    s.onerror = function(){ pdfReady = null; bad(new Error('Couldn’t load the drawing viewer')); }; document.head.appendChild(s);
  });
  return pdfReady;
}
var GATE_PDFJS = 'pdf.min.js', GATE_WORKER = 'pdf.worker.min.js';
function b64bytes(b64){ var s = atob(b64), a = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a; }
function openGate(g, done){
  if (!g) return;
  if (pdfIsJob(g)) return openWeldStair(g);
  curGate = g; gateZoom = 1; gateDoc = null;
  el('gateName').textContent = gateName(g);
  el('gateSub').textContent = done ? 'Gate shop drawing · welded' : 'Gate shop drawing';
  el('gatePages').innerHTML = '<div class="empty">Opening the drawing…</div>';
  gateFin(g, done);
  el('list').hidden = true; el('job').hidden = true; el('gate').hidden = false; window.scrollTo(0, 0);
  Promise.all([loadPdfJs(), gateFile(g)]).then(function(r){
    if (curGate !== g) return;
    return r[0].getDocument({ data: b64bytes(r[1]) }).promise.then(function(doc){ if (curGate !== g) return; gateDoc = doc; gateStairs = null; drawGate();
      pdfLines(doc).then(function(lines){ var sj = curGate === g && stairParse(lines); if (!sj) return; if (!done){ curGate = null; gateDoc = null; el('gate').hidden = true; el('list').hidden = false; return showPdf(g, r[1]); } gateStairs = { g: g, doc: doc, sj: sj, img: {}, st: decodeProg(lsGet(progKey(wId(g.id)))) }; el('gateSub').textContent = 'Stair sheets · ' + sj.stairs.length + ' stair' + (sj.stairs.length === 1 ? '' : 's'); drawGate(); gateStairSync(); }).catch(function(){}); });
  }).catch(function(e){
    if (curGate !== g) return;
    el('gatePages').innerHTML = '<div class="empty">Couldn’t open the drawing (' + esc((e && e.message) || 'no signal') + '). Drawings opened once with signal stay on this tablet.</div>';
  });
}
var drawSeq = 0;
function drawGate(){
  var doc = gateDoc, box = el('gatePages'); if (!doc) return;
  var seq = ++drawSeq, w = Math.max(280, box.clientWidth || el('gate').clientWidth || 800), dpr = Math.min(window.devicePixelRatio || 1, 2);
  el('gateTools').hidden = !!(gateStairs && gateStairs.doc === doc);
  box.innerHTML = gateStairs && gateStairs.doc === doc ? gateStairHtml() : ''; el('gateZ').textContent = Math.round(gateZoom * 100) + '%';
  if (gateStairs && gateStairs.doc === doc){ box.querySelectorAll('img[data-pg]').forEach(function(im){ stairDraw(+im.getAttribute('data-pg'), true, gateStairs).then(function(u){ im.src = u; }).catch(function(){}); }); return; }
  var pages = []; for (var i = 1; i <= doc.numPages; i++) pages.push(i);
  pages.reduce(function(chain, n){
    return chain.then(function(){
      if (seq !== drawSeq) return;
      return doc.getPage(n).then(function(pg){
        if (seq !== drawSeq) return;
        var v1 = pg.getViewport({ scale: 1 }), css = w * gateZoom / v1.width, px = css * dpr;
        // keep each canvas under about 16 million pixels so the tablet doesn't run out of memory
        var cap = Math.sqrt(16e6 / (v1.width * v1.height)); if (px > cap) px = cap;
        var vp = pg.getViewport({ scale: px }), c = document.createElement('canvas');
        c.width = Math.floor(vp.width); c.height = Math.floor(vp.height);
        c.style.width = Math.floor(v1.width * css) + 'px'; c.style.height = Math.floor(v1.height * css) + 'px';
        var wrap = document.createElement('div'); wrap.className = 'gpage'; wrap.appendChild(c); box.appendChild(wrap);
        wrap.onclick = function(){ gateBig(pg, 'Page ' + n + ' of ' + doc.numPages); };
        return pg.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
      });
    });
  }, Promise.resolve()).catch(function(){});
}
// tap a page: full screen, pinch / + − to zoom
function gateBig(pg, label){ var v1 = pg.getViewport({ scale: 1 }), vb = pg.getViewport({ scale: Math.min(2600 / v1.width, 3.2) }), c = document.createElement('canvas'); c.width = vb.width; c.height = vb.height;
  pg.render({ canvasContext: c.getContext('2d'), viewport: vb }).promise.then(function(){ pdfZoom(c.toDataURL('image/png'), label); }); }
// stair sheets dropped in Ready To Weld: one card per stair (its drawing, its pieces) with its own Welded box; ticks shared like a job's
var gateStairs = null, gateStairT = null;
function gateStairHtml(){
  var G = gateStairs, st = G.st, fr = function(t){ return measure(String(t || '').replace(/(\d+)\s+(\d+\/\d+)/g, '$1\u00a0$2')); };
  var n = G.sj.stairs.filter(function(s){ return st.done['SW' + s.i]; }).length;
  return '<div class="gstairs"><p class="gsnote"><b>' + n + ' of ' + G.sj.stairs.length + ' stairs welded.</b> Tap a stair’s box when it’s welded. Tap a drawing to zoom.' + (n === G.sj.stairs.length ? ' All done: sign the sheet Welded below.' : '') + '</p>' +
    G.sj.stairs.map(function(s){ var on = !!st.done['SW' + s.i], post = s.secs.filter(function(c){ return c.k === 'p'; })[0], rail = s.secs.filter(function(c){ return c.k === 't'; })[0];
      return '<div class="gstair' + (on ? ' gsdone' : '') + '"><div class="gshead"><button type="button" class="gsbox' + (on ? ' on' : '') + '" data-gst="' + s.i + '" aria-pressed="' + on + '" aria-label="' + esc(s.name) + ' welded">' + (on ? '✓' : '') + '</button><div><b>' + esc(s.name) + '</b><span>' + esc(s.sub) + '</span></div></div>' +
        (s.warn ? '<div class="gswarn">' + esc(s.warn) + '</div>' : '') +
        (s.draw ? '<button type="button" class="gsdraw" data-gzoom="' + s.draw + '"><img alt="Drawing of ' + esc(s.name) + '" data-pg="' + s.draw + '"><span>Tap to zoom</span></button>' : '') +
        (rail ? '<div class="gsparts"><h4>Top rail</h4>' + rail.rows.map(function(r){ return '<div><b>' + esc(r.cells[0]) + '</b> ' + fr(r.cells[1]) + ' · ' + esc(r.cells.slice(4).join(' · ').replace(/^ · | · $/g, '')) + '</div>'; }).join('') + '</div>' : '') +
        (post ? '<div class="gsparts"><h4>Posts</h4>' + post.rows.map(function(r){ return '<div><b>' + esc(r.cells[0]) + '</b> ' + fr(r.cells[1]) + '</div>'; }).join('') + '</div>' : '') + '</div>'; }).join('') + '</div>';
}
function gateStairTap(e){
  var G = gateStairs; if (!G || el('gate').hidden) return;
  var z = e.target.closest('[data-gzoom]'); if (z){ stairDraw(+z.getAttribute('data-gzoom'), false, G).then(function(u){ pdfZoom(u, z.querySelector('img').alt); }); return; }
  var b = e.target.closest('[data-gst]'); if (!b) return;
  var k = 'SW' + b.getAttribute('data-gst'), t = nowSec(), st = G.st; st.un = st.un || {};
  if (st.done[k]){ delete st.done[k]; st.un[k] = t; } else { st.done[k] = t; delete st.un[k]; }
  st.t = Date.now(); lsSet(progKey(wId(G.g.id)), encodeProg(st)); var y = window.scrollY; drawGate(); window.scrollTo(0, y);
  clearTimeout(gateStairT); gateStairT = setTimeout(gateStairSync, 800);
}
function gateStairSync(){
  var G = gateStairs; if (!G) return; var id = wId(G.g.id), enc = function(x){ return JSON.stringify(encodeProg(x)); };
  api('progget', { id: id }).then(function(r){ if (gateStairs !== G) return;
    var m = mergeProg(Object.assign({ tl: [], tla: [] }, G.st), decodeProg(r.prog ? JSON.parse(r.prog) : null)), mJ = enc(m);
    if (mJ !== enc(G.st)){ G.st = m; lsSet(progKey(id), encodeProg(m)); var y = window.scrollY; drawGate(); window.scrollTo(0, y); }
    if (mJ !== r.prog) return api('progset', { id: id, prog: mJ }); }).catch(function(){});
}
el('gatePages').addEventListener('click', gateStairTap);
function gateFin(g, done){
  var f = el('gateFin'), d = gatesDone.filter(function(x){ return x.id === g.id; })[0];
  if (done && d){
    f.innerHTML = '<div class="gdone"><span class="fin-tag">✓ Welded · ' + (d.by ? esc(d.by) + ' · ' : '') + esc(new Date(d.doneAt).toLocaleDateString([], { month: 'short', day: 'numeric' })) + '</span><button type="button" class="btn" data-gf="undo">Undo</button></div>';
  } else {
    f.innerHTML = '<button type="button" class="btn pri big gsign" data-gf="sign"><span class="box" aria-hidden="true"></span>Welded</button>';
  }
}
function gateClose(){
  curGate = null; gateDoc = null; gateStairs = null; drawSeq++;
  el('gate').hidden = true; el('gatePages').innerHTML = ''; el('list').hidden = false; renderList(false);
}
el('gback').onclick = function(){ gateClose(); loadGates(); };
el('gateTools').addEventListener('click', function(e){
  var b = e.target.closest('[data-gz]'); if (!b) return;
  var a = b.getAttribute('data-gz');
  gateZoom = a === 'fit' ? 1 : Math.max(0.5, Math.min(4, gateZoom * (a === 'in' ? 1.4 : 1 / 1.4)));
  drawGate();
});
el('gateFin').addEventListener('click', function(e){
  var b = e.target.closest('[data-gf]'); if (!b || !curGate) return;
  if (b.getAttribute('data-gf') === 'sign') weldAsk(curGate, gateSign); else gateUndo(curGate);
});
var gateRz = 0; window.addEventListener('resize', function(){ if (!curGate || el('gate').hidden) return; clearTimeout(gateRz); gateRz = setTimeout(drawGate, 250); });

// ---------- remakes: rails the office sends back through the shop (Shop Cuts makes them; they leave Dave's list once every box is ticked) ----------
// Still on the list = coming up. Off the list with every box ticked = ready to weld, until Ian or Chris signs it Welded.
// Off the list without being finished = the office took it off, so it's dropped.
var rmCur = lsGet('weld-rm-cur') || [], rmGone = lsGet('weld-rm-gone') || [], rmBusy = false;
function rmF(rm, gone){ return { id: 'rm' + rm.id, src: rm.file, name: 'Remake · ' + String(rm.name || '').replace(/\.xls[xm]$/i, '') + ' · ' + (rm.tags || []).join(', '), updated: rm.at || 0, remake: rm, rmGone: gone || 0 }; }
function rmTicks(id){
  var p = lsGet(progKey(id)), d = p ? decodeProg(p) : null, n = 0; if (!d) return { n: 0, tot: 0 };
  Object.keys(d.done).forEach(function(k){ if (d.done[k] > (d.un[k] || 0)) n++; });
  return { n: n, tot: d.tot || 0 };
}
function rmFinished(id){ var t = rmTicks(id); return t.tot > 0 ? t.n >= t.tot : t.n > 0; }
// what goes in Ian's list: remakes still in the shop, and finished ones not welded yet
function rmItems(){
  if (!WELD) return [];
  return rmCur.map(function(rm){ return rmF(rm, 0); }).concat(rmGone.filter(function(g){ return rmFinished('rm' + g.id); }).map(function(g){ return rmF(g, g.gone); }));
}
function loadRemakes(){
  if (!WELD || rmBusy) return; rmBusy = true;
  api('weldremakes').then(function(r){
    var cut = Date.now() - 45 * 864e5, now = {};
    rmCur = r.remakes || []; rmCur.forEach(function(x){ now[x.id] = 1; });
    rmGone = (r.gone || []).filter(function(g){ return g.gone >= cut && !now[g.id]; });
    lsSet('weld-rm-cur', rmCur); lsSet('weld-rm-gone', rmGone);
    // their ticks from Dave's tablet, and any weld sign-off from the other weld tablet
    return Promise.all(rmCur.concat(rmGone).map(function(x){
      var id = 'rm' + x.id;
      return Promise.all([
        api('progget', { id: id }).then(function(p){ if (p.prog) lsSet(progKey(id), encodeProg(decodeProg(JSON.parse(p.prog)))); }),
        pullW(id)
      ]).catch(function(){});
    }));
  }).then(function(){ rmBusy = false; if (!cur && el('gate').hidden && !el('list').hidden) renderList(false); }, function(){ rmBusy = false; });
}

// ---------- heads-up banner: a new job ready to weld, a priority change, a remake on the way ----------
// Compares what the list shows now with what this tablet showed before (kept between visits), so a job assembled
// while the app was closed still gets a banner when it's opened. The very first visit just takes note, without a banner.
var NOTE_K = 'weld-notice', noteMsgs = [], audioCtx = null;
function noteName(f){ return String(f.name || '').replace(/\.(xls[xm]|pdf)$/i, ''); }
function weldNotices(pri, ready){
  if (!WELD || !listFresh) return;
  var st = lsGet(NOTE_K), now = Date.now(), msgs = [];
  st = st || { ready: {}, rm: {}, prio: null, since: now };
  // the first half-minute on a new tablet is quiet: the jobs' progress is still coming in, so everything would look new
  var first = !st.since || now - st.since < 30000;
  ready.forEach(function(x){ var id = x.f.id; if (!st.ready[id]){ if (!first) msgs.push({ k: 'ready', t: (x.f.remake ? 'Remake ready to weld: ' : x.f.direct ? 'New job straight to welding: ' : 'New job ready to weld: ') + noteName(x.f) }); st.ready[id] = now; } });
  pdfGates().forEach(function(g){ if (!st.ready[g.id]){ if (!first) msgs.push({ k: 'ready', t: 'New gate drawing ready to weld: ' + noteName(g) }); st.ready[g.id] = now; } });
  rmCur.forEach(function(rm){ var id = 'rm' + rm.id; if (!st.rm[id]){ if (!first) msgs.push({ k: 'rm', t: 'Remake coming up: ' + noteName(rmF(rm, 0)) }); st.rm[id] = now; } });
  // the priority list, as far as it covers jobs and remakes still on this tablet's list
  var on = {}; shownW.forEach(function(f){ on[f.id] = f; });
  var p = prio.filter(function(id){ return on[id]; });
  if (st.prio && p.join('|') !== st.prio.join('|')){
    // a job leaving the list (welded, finished) isn't news; one joining it, or the order of the rest changing, is
    var added = p.filter(function(id){ return st.prio.indexOf(id) < 0; }), keptNow = p.filter(function(id){ return st.prio.indexOf(id) >= 0; }), keptBefore = st.prio.filter(function(id){ return p.indexOf(id) >= 0; });
    if (added.length) added.forEach(function(id){ msgs.push({ k: 'pri', t: 'New priority: ' + noteName(on[id]) + ' is #' + (p.indexOf(id) + 1) }); });
    else if (p.length && keptNow.join('|') !== keptBefore.join('|')) msgs.push({ k: 'pri', t: 'Priority order changed: #1 is now ' + noteName(on[p[0]]) + (p[1] ? ', #2 ' + noteName(on[p[1]]) : '') });
  }
  if (!st.prio || p.join('|') !== st.prio.join('|')) st.prio = p;
  // forget things after a month
  ['ready', 'rm'].forEach(function(k){ Object.keys(st[k]).forEach(function(id){ if (now - st[k][id] > 30 * 864e5) delete st[k][id]; }); });
  lsSet(NOTE_K, st);
  if (msgs.length) showNotice(msgs);
}
function showNotice(msgs){
  msgs.forEach(function(m){ if (!noteMsgs.some(function(x){ return x.t === m.t; })) noteMsgs.push(m); });
  var b = el('weldNote');
  b.innerHTML = '<div class="wn-in"><div class="wn-t"><b>' + (noteMsgs.length > 1 ? noteMsgs.length + ' updates' : 'Heads up') + '</b>' +
    noteMsgs.map(function(m){ return '<span class="wn-' + m.k + '">' + esc(m.t) + '</span>'; }).join('') + '</div><button type="button" class="wn-ok">Got it</button></div>';
  b.hidden = false;
  try { if (navigator.vibrate) navigator.vibrate([300, 150, 300]); } catch (e) {}
  noteBeep();
}
function noteBeep(){
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    [0, 0.28].forEach(function(t0){
      var o = audioCtx.createOscillator(), g = audioCtx.createGain(), t = audioCtx.currentTime + t0;
      o.type = 'sine'; o.frequency.value = 880; o.connect(g); g.connect(audioCtx.destination);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.35, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
      o.start(t); o.stop(t + 0.24);
    });
  } catch (e) {}
}
// browsers only let a page make sound after a tap, so the first tap anywhere gets the sound ready
document.addEventListener('pointerdown', function(){ try { audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)(); if (audioCtx.state === 'suspended') audioCtx.resume(); } catch (e) {} }, { once: true, capture: true });
el('weldNote').addEventListener('click', function(){ noteMsgs = []; el('weldNote').hidden = true; });

// ---------- Alerts: push notifications on Ian's tablet, even with Shop Welds closed ----------
var WP_PUB = 'BGfucHXMDwibX65-WqRBVeJiksPYCKjTcJdZTe-YwkZ3SiygQyQlCew440JQLxpNu08JADSW68PAQLFYtHyTGcM';
function wpOk(){ return WELD && !isPreview() && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window; }
function wpKey(){ var s = WP_PUB.replace(/-/g, '+').replace(/_/g, '/'), raw = atob(s + '==='.slice((s.length + 3) % 4)), a = new Uint8Array(raw.length); for (var i = 0; i < raw.length; i++) a[i] = raw.charCodeAt(i); return a; }
function wpTell(reg, since){ var w = reg.active || navigator.serviceWorker.controller; if (w) w.postMessage({ wpConf: { api: API_URL, pin: getPin(), since: since || 0 } }); }
function wpBtn(state){
  var b = el('pushBtn'); if (!b) return;
  b.hidden = false; b.className = 'btn pushbtn' + (state === 'on' ? ' on' : '');
  var sm = window.innerWidth < 640;
  b.textContent = state === 'on' ? '🔔 Alerts on' : state === 'blocked' ? (sm ? '🔕 Blocked' : '🔕 Alerts blocked') : (sm ? '🔔 Alerts' : '🔔 Turn on alerts');
  b.setAttribute('data-st', state);
}
function wpCheck(){
  if (!wpOk()) return;
  navigator.serviceWorker.ready.then(function(reg){
    return reg.pushManager.getSubscription().then(function(sub){
      if (Notification.permission === 'denied') return wpBtn('blocked');
      if (!sub || Notification.permission !== 'granted') return wpBtn('off');
      wpBtn('on'); wpTell(reg, 0);
      // remind the backend about this tablet now and then (it drops tablets the push service says are gone)
      var last = lsGet('weld-push-at') || 0;
      if (Date.now() - last > 864e5 && getPin()) api('weldpushsub', { sub: sub.toJSON(), who: 'Shop Welds' }).then(function(){ lsSet('weld-push-at', Date.now()); }).catch(function(){});
    });
  }).catch(function(){});
}
window.addEventListener('crewpin', wpCheck);   // the alerts helper keeps its own copy of the PIN
function wpTurnOn(){
  Notification.requestPermission().then(function(p){
    if (p !== 'granted'){ wpBtn(p === 'denied' ? 'blocked' : 'off'); throw { message: p === 'denied' ? 'Notifications are blocked for Shop Welds' : 'Notifications weren’t allowed' }; }
    return navigator.serviceWorker.ready;
  }).then(function(reg){
    return reg.pushManager.getSubscription().then(function(old){ return old || reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: wpKey() }); }).then(function(sub){
      var since = Date.now() - 2000;
      wpTell(reg, since);
      return api('weldpushsub', { sub: sub.toJSON(), who: 'Shop Welds' }).then(function(){ lsSet('weld-push-at', Date.now()); return api('weldpushtest'); });
    });
  }).then(function(){ wpBtn('on'); toast('🔔 Alerts on · a test notification is on its way'); }, function(e){ toast('Couldn’t turn on alerts' + (e && e.message ? ': ' + e.message : '')); });
}
if (el('pushBtn')) el('pushBtn').onclick = function(){
  var st = this.getAttribute('data-st');
  if (st === 'on') return confirmBox('Alerts are on for this tablet. Send a test notification?', function(){ api('weldpushtest').then(function(){ toast('Test notification sent'); }, function(){ toast('No signal, try again'); }); });
  if (st === 'blocked') return confirmBox('Notifications are blocked for Shop Welds on this tablet. To fix it: open the tablet’s Settings › Apps › Shop Welds › Notifications and turn them on, then come back and tap this again.', function(){ wpCheck(); });
  wpTurnOn();
};
wpCheck();

// ---------- an alert came in (a job assembled, a priority change): check the shop right away, on the list or in an open job ----------
if (WELD && navigator.serviceWorker) navigator.serviceWorker.addEventListener('message', function(e){
  if (!e.data || e.data.type !== 'weld-refresh' || document.hidden) return;
  if (!el('list').hidden && el('modal').hidden) loadList(); else if (cur && !el('job').hidden) syncNow();
});

// ---------- Welded finishes the shop's boxes ----------
// When Ian or Chris signs a job Welded, every box the shop left unticked (posts, rails, screens…) is ticked, and Cutting / Assembly
// complete are signed if they weren't, so the job reads complete everywhere and its hard copy shows it all done.
function shopFillState(s, items, fin){
  var t = Math.floor(fin.at / 1000), who = fin.by + ' (at welding)', tot = 0; s.un = s.un || {};
  items.forEach(function(it){ var ks = itemKeys(it); tot += ks.length; ks.forEach(function(k){ var key = it.sh.name + '|' + k; if (!s.done[key]){ s.done[key] = t; delete s.un[key]; } }); });
  if (!s.fin){ s.fin = { by: who, at: fin.at }; s.finX = 0; }
  if (!s.asm){ s.asm = { by: who, at: fin.at }; s.asmX = 0; }
  s.tot = tot; s.t = Date.now(); return s;
}
// the shop's record for a job: merge the backend copy, tick everything, save here and on the backend. Resolves with the filled record.
function weldFillShop(id, items, fin){
  var keep = function(m){ lsSet(progKey(id), encodeProg(m)); writeSum(id, { dn: m.tot, fin: m.fin, asm: m.asm }, m.tot); return m; };
  return api('progget', { id: id }).then(function(r){
    var m = keep(shopFillState(mergeProg(decodeProg(lsGet(progKey(id))), decodeProg(r.prog ? JSON.parse(r.prog) : null)), items, fin));
    return api('progset', { id: id, prog: JSON.stringify(encodeProg(m)) }).catch(function(){}).then(function(){ return m; });
  }, function(){ return keep(shopFillState(decodeProg(lsGet(progKey(id))), items, fin)); });
}
// inside a job: fill the open job straight away (so the hard copy has it), then share it
function weldFillCur(){
  if (!cur || !cur.w.fin || cur.f.remake) return;
  var s = shopFillState(curState(), cur.items, cur.w.fin); applyState(s); cur.tot = s.tot; saveLocal();
  weldFillShop(cur.f.id, cur.items, cur.w.fin).catch(function(){});
}

// ---------- PDFs signed Welded (stair sheets and any other PDF job) leave the tablets ----------
// From Ready To Fab: a hard copy is saved and the PDF moves to Completed, like a job. From Ready To Weld: it moves to
// Ready To Weld / Welded, like a gate drawing. Every stair's Welded box and every cut box are ticked first.
var WPDF = 'weld-pdf-fin';
function wpdfFin(){ return lsGet(WPDF) || {}; }
// signed here but maybe not sent yet: keep it off the list (forgotten after a month)
function wpdfHide(){
  var d = wpdfFin(), now = Date.now(), ch = false;
  Object.keys(d).forEach(function(id){ if (now - d[id].at > 30 * 864e5){ delete d[id]; ch = true; } }); if (ch) lsSet(WPDF, d);
  pdfJobs = pdfJobs.filter(function(f){ return !d[f.id]; });
}
function wpdfCard(){
  if (!pdfCur || !pdfCur.f || wpdfFin()[pdfCur.f.id]) return '';
  var S = pdfCur.stair, n = S ? S.stairs.filter(function(s){ return pdfCur.wst && pdfCur.wst.done['SW' + s.i]; }).length : 0;
  return '<div class="fin wpdffin"><div class="fh"><span class="fbox"></span><div><b>Welding complete</b><span>' + (S ? n + ' of ' + S.stairs.length + ' stair' + (S.stairs.length === 1 ? '' : 's') + ' ticked welded. ' : '') +
    'Sign this when the whole sheet is welded. Anything not ticked yet gets ticked, and the sheet moves to Completed.</span></div></div>' +
    '<div class="frow"><button type="button" class="btn pri big" data-wpf="1">Welding complete…</button></div></div>';
}
function wpdfKeys(P){
  var cut = [], weld = [];
  if (P.stair) P.stair.stairs.forEach(function(s){ weld.push('SW' + s.i); s.secs.forEach(function(c){ c.rows.forEach(function(r){ cut.push(r.key); }); }); });
  else if (P.miter) Object.keys(P.st.done).forEach(function(k){ cut.push(k); });
  else (P.blocks || []).forEach(function(b){ (b.rows || []).forEach(function(r){ cut.push(r.key); }); });
  return { cut: cut, weld: weld };
}
function wpdfTick(id, keys, at, fin){
  var t = Math.floor(at / 1000), fill = function(s){ s.un = s.un || {}; keys.forEach(function(k){ if (!s.done[k]){ s.done[k] = t; delete s.un[k]; } }); if (fin) s.fin = fin; s.t = at; lsSet(progKey(id), encodeProg(s)); return s; };
  return api('progget', { id: id }).then(function(r){
    var s = fill(mergeProg(Object.assign({ tl: [], tla: [] }, decodeProg(lsGet(progKey(id)))), decodeProg(r.prog ? JSON.parse(r.prog) : null)));
    return api('progset', { id: id, prog: JSON.stringify(encodeProg(s)) });
  }, function(){ fill(decodeProg(lsGet(progKey(id)))); }).catch(function(){});
}
function wpdfHtml(f, P, by, at){
  var c = function(x){ return esc(x); }, when = c(by) + ', ' + c(new Date(at).toLocaleString([], { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }));
  var h = '<html><head><meta charset="utf-8"></head><body style="font-family:Arial,sans-serif;font-size:10pt;color:#222"><h1 style="font-size:18pt;margin:0 0 4pt">' + c(f.name.replace(/\.pdf$/i, '')) + '</h1>' +
    '<p style="margin:0 0 10pt"><b>Welding complete:</b> ' + when + '</p>';
  if (P && P.stair) h += '<p>' + P.stair.stairs.map(function(s){ return '&#10003; ' + c(s.name) + (s.sub ? ' · ' + c(s.sub) : ''); }).join('<br>') + '</p>';
  return h + '<p style="color:#888;font-size:8pt;margin-top:12pt">Saved by Shop Welds ' + c(new Date().toLocaleString()) + '</p></body></html>';
}
function wpdfSign(f, name){
  var at = Date.now(), P = pdfCur && pdfCur.f.id === f.id ? pdfCur : null, ks = P ? wpdfKeys(P) : { cut: [], weld: [] }, fin = { by: name, at: at };
  if (!SHOP_CREW.concat(WELD_CREW, FIELD_CREW).some(function(n){ return n.toLowerCase() === name.toLowerCase(); })){
    var o = lsGet('shop-others') || []; if (!o.some(function(n){ return n.toLowerCase() === name.toLowerCase(); })){ o.push(name); lsSet('shop-others', o); }
  }
  // close the viewer
  var v = el('pdfv'); if (v){ v.hidden = true; v.innerHTML = ''; } document.body.classList.remove('pdfopen'); pdfCur = null;
  var ticks = Promise.all([wpdfTick(f.id, ks.cut, at), wpdfTick(wId(f.id), ks.weld, at, fin)]);
  var g = gates.filter(function(x){ return x.id === f.id; })[0];
  if (g) return gateSign(g, name);   // in Ready To Weld: moved to Ready To Weld / Welded
  var d = wpdfFin(); d[f.id] = { at: at, by: name, name: f.name }; lsSet(WPDF, d); wpdfHide();
  lsSet('shop-pending', pending().filter(function(x){ return x.id !== f.id; }).concat([{ id: f.id, name: f.name, by: name, at: at, html: wpdfHtml(f, P, name, at) }]));
  renderList(false); toast('✓ ' + f.name.replace(/\.pdf$/i, '') + ' welded · ' + name);
  ticks.then(function(){ flushPending(false); });
}
document.addEventListener('click', function(e){
  var b = e.target.closest && e.target.closest('[data-wpf]'); if (!b || !pdfCur) return;
  weldAsk(pdfCur.f, wpdfSign);
});
