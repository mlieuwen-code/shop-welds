#!/usr/bin/env python3
"""Build Shop Welds from the Shop Cuts source, so both apps read and draw every cut sheet the same way.

  python3 build/build_weld.py [path to the shop-cuts repo]      (default: ../shop-cuts next to this repo)

1. Builds Shop Cuts from its source (shop-cuts/src/build_shop.py) — nothing in the shop-cuts repo is changed.
2. Turns on the weld switch (var WELD = true): Shop Cuts' source already knows the weld tablet's basics.
3. Adds the welder's own layer, kept in this folder:
     weld_layer.js   the weld-only features (gate drawings, Ready To Weld jobs, remakes, alerts, base plates, pickets, 3D…)
     hooks.json      small additions inside Shop Cuts' functions; each must match exactly once, or the build stops
     weld.css        styles only the weld tablet uses
     body_pieces.html, splash.html, steady_hand.js   the Alerts button, the break game, the gate viewer, the Shop Welds splash
4. Writes index.html (and updates sw.js's cache name) in the repo root.
When a hook no longer matches (Shop Cuts changed that spot), the build names it; fix the hook in hooks.json and build again.
"""
import os, re, sys, json, hashlib, subprocess, datetime
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
CUTS = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, '..', 'shop-cuts'))
SRC = os.path.join(CUTS, 'src')
def rd(p): return open(p, encoding='utf-8').read()
def one(s, old, new, what):
    n = s.count(old)
    if n != 1: sys.exit('BUILD STOPPED: "%s" matched %d times (it must match once). Shop Cuts changed there: update build/hooks.json.' % (what, n))
    return s.replace(old, new, 1)

# 1. Shop Cuts, built from its own source
r = subprocess.run([sys.executable, 'build_shop.py'], cwd=SRC, capture_output=True, text=True)
if r.returncode: sys.exit('Shop Cuts build failed:\n' + r.stdout + r.stderr)
html = rd(os.path.join(SRC, 'out', 'shop-app', 'index.html'))
cuts_ver = re.search(r"var VERSION = '([^']*)'", html).group(1)

# 2 + 3. the app script: hooks, then the weld layer before "start"
head, rest = html.split('</head><body>', 1)
scripts = list(re.finditer(r'<script>(.*?)</script>', rest, re.S))
main = max(scripts, key=lambda m: len(m.group(1)))
js = main.group(1)
for h in json.load(open(os.path.join(HERE, 'hooks.json'), encoding='utf-8')):
    js = one(js, h['old'], h['new'], h['name'])
js = one(js, '// ---------- start ----------', rd(os.path.join(HERE, 'weld_layer.js')) + '\n// ---------- start ----------', 'weld layer')
import zoneinfo; ver = datetime.datetime.now(zoneinfo.ZoneInfo('America/Vancouver')).strftime('%-m.%-d.%-H%M')
js = re.sub(r"var VERSION = '[^']*'", "var VERSION = '%s'" % ver, js, count=1)
rest = rest[:main.start(1)] + js + rest[main.end(1):]

# the page: Shop Welds name, icons, styles, splash, extra markup, break game
head = one(head, '<link rel="icon" href="ra-icon-192.png">', '<link rel="icon" href="icon-192.png">', 'icon')
head = one(head, '<link rel="apple-touch-icon" href="ra-icon-180.png">', '<link rel="apple-touch-icon" sizes="180x180" href="icon-180.png?v=3">', 'touch icon')
head = one(head, '<meta name="apple-mobile-web-app-title" content="Shop Cuts">', '<meta name="apple-mobile-web-app-title" content="Shop Welds">', 'app title')
head = one(head, '<title>Shop Cuts</title>', '<title>Shop Welds</title>', 'title')
sp = rd(os.path.join(HERE, 'splash.html')); sp_css, sp_body = sp.split('<!--BODY-->\n', 1)
# Shop Cuts' own splash styles stay (they sit inside its main styles and do nothing once its splash is gone)
if '#sc-splash' not in head: sys.exit('BUILD STOPPED: Shop Cuts splash styles not found')
head += sp_css.strip() + '\n'
head += '<style>\n' + rd(os.path.join(HERE, 'weld.css')) + '</style>\n'
m = re.search(r'<div id="sc-splash".*?\n</div>\n', rest, re.S)
if not m: sys.exit('BUILD STOPPED: Shop Cuts splash not found')
rest = rest[:m.start()] + rest[m.end():]
m = re.search(r'<script>[^<]*sc-splash.*?</script>\n?', rest, re.S)
if not m: sys.exit('BUILD STOPPED: Shop Cuts splash script not found')
rest = rest[:m.start()] + rest[m.end():]
rest = sp_body + rest
bp = rd(os.path.join(HERE, 'body_pieces.html'))
piece = lambda k: re.search(r'<!--%s-->(.*?)(?=\n<!--|\Z)' % k, bp, re.S).group(1)
rest = one(rest, '      <button type="button" class="btn" id="reload">', piece('pushBtn').lstrip('\n') + '\n      <button type="button" class="btn" id="reload">', 'Alerts button')
rest = one(rest, '\n    <p class="ver" id="ver"></p>\n  </section>\n', piece('gopen') + '\n    <p class="ver" id="ver"></p>\n  </section>\n' + piece('game') + '\n', 'break game')
rest = one(rest, '\n    <div class="legend" id="legend"></div>\n  </section>\n', '\n    <div class="legend" id="legend"></div>\n  </section>' + piece('gate') + '\n', 'gate viewer')
rest = one(rest, '<div class="toast" id="toast" role="status" aria-live="polite" hidden></div>\n', '<div class="toast" id="toast" role="status" aria-live="polite" hidden></div>\n<div class="weldnote" id="weldNote" role="alert" hidden></div>\n', 'heads-up banner')
rest = one(rest, '\n</body></html>', '\n<script>' + rd(os.path.join(HERE, 'steady_hand.js')) + '</script>\n</body></html>', 'break game script')
out = head + '</head><body>' + rest
open(os.path.join(ROOT, 'index.html'), 'w', encoding='utf-8').write(out)

# 4. the offline cache name follows the app files
d = ROOT + '/'
hsh = hashlib.sha1(b''.join(open(d + f, 'rb').read() for f in ['index.html', 'sw.js', 'pdf.min.js', 'pdf.worker.min.js'])).hexdigest()[:10]
sw = rd(d + 'sw.js'); sw = re.sub(r"'shopwelds-[0-9a-f]+'", "'shopwelds-%s'" % hsh, sw); open(d + 'sw.js', 'w', encoding='utf-8').write(sw)
print('Shop Welds %s built from Shop Cuts %s (%d bytes)' % (ver, cuts_ver, len(out)))
