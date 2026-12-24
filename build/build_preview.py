#!/usr/bin/env python3
"""Shop Welds preview (a claude.ai artifact): run build_weld.py first. Writes build/preview/ (index.html, pdf files), not committed.
Same page as the app, but it reads Ready To Fab through the viewer's Google Drive connector and saves to a pretend backend on
the device, with a Wi-Fi switch at the top (shop-cuts/src/build_shop.py makes that part). Nothing reaches the shop's tablets."""
import os, re, sys, shutil
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
CUTS = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, '..', 'shop-cuts'))
h = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
ov = open(os.path.join(CUTS, 'src', 'shop', 'shop-artifact-override.js'), encoding='utf-8').read()
main = max(re.finditer(r'<script>(.*?)</script>', h, re.S), key=lambda m: len(m.group(1)) if 'var WELD' in m.group(1) else 0)
js = main.group(1); i = js.rstrip().rfind('})();')
js = js[:i] + ov + js[i:]
js = js.replace("navigator.serviceWorker.register(", "Promise.reject(")
h = h[:main.start(1)] + js + h[main.end(1):]
O = os.path.join(HERE, 'preview'); os.makedirs(O + '/3d', exist_ok=True)
open(O + '/index.html', 'w', encoding='utf-8').write(h)
for f in ('pdf.min.js', 'pdf.worker.min.js'): shutil.copy(os.path.join(ROOT, f), O)
v3 = os.path.join(CUTS, 'src', 'shop', 'shop-artifact-3d.html'); shutil.copy(v3, O + '/3d/index.html')
print('preview built', len(h))
