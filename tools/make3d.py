#!/usr/bin/env python3
"""Make Shop Welds' 3D page (3d/index.html) from the Railing 3D Builder.

The builder is built in the private rail-measure-source repo (python3 build.py writes out/viewer/index.html).
This adds an "embed" mode for Shop Welds: no side panel, the job's cut sheet comes from the Shop Welds page
(postMessage, same site), it opens on the unit Ian tapped, and the 3D view's x closes the overlay.
Run again after the builder changes:  python3 tools/make3d.py /path/to/rail-measure-source/out/viewer/index.html
"""
import sys, os
src = sys.argv[1] if len(sys.argv) > 1 else '/home/claude/rail-measure-source/out/viewer/index.html'
s = open(src, encoding='utf-8').read()
CSS = """<style id="swEmbed">
body.embed #side,body.embed #as,body.embed #drop,body.embed #dk,body.embed #sb{display:none!important}
body.embed #v3dMove,body.embed #v3dArrReset,body.embed #cadEd,body.embed #cadUndo,body.embed #cadRedo{display:none!important}
body.embed #v3d{left:0!important}
body.embed .swclose{position:fixed;top:10px;right:12px;z-index:90;min-height:48px;padding:0 18px;border:0;border-radius:14px;background:#16445F;color:#fff;font:800 17px Lexend,system-ui,sans-serif}
body.embed .swwait{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;font:700 18px/1.4 Lexend,system-ui,sans-serif;color:#3C4E5C;background:#EDF1F5;z-index:1}
</style>"""
JS = r"""<script>
// ---- Shop Welds embed: the welder's tablet hands over the job's cut sheet and the unit to show ----
(function(){
  if (!/[?&]embed=1/.test(location.search)) return;
  document.body.classList.add('embed');
  var w = document.createElement('div'); w.className = 'swwait'; w.textContent = 'Building it in 3D…'; document.body.appendChild(w);
  var tell = function(m){ try { parent.postMessage(m, location.origin); } catch (e) {} };
  var cb = document.createElement('button'); cb.type = 'button'; cb.className = 'swclose'; cb.textContent = '× Close'; cb.onclick = function(){ tell({ type: 'sw3d-close' }); }; document.body.appendChild(cb);
  // the 3D view's own close button closes the overlay in Shop Welds
  document.addEventListener('click', function(e){ if (e.target.closest && e.target.closest('#v3dX')){ e.preventDefault(); e.stopPropagation(); tell({ type: 'sw3d-close' }); } }, true);
  window.addEventListener('message', function(e){
    if (e.origin !== location.origin || !e.data || e.data.type !== 'sw3d') return;
    var d = e.data, want = String(d.unit == null ? '' : d.unit).trim().toLowerCase();
    try { vwLoad(new File([d.buf], d.name || 'job.xlsx')); } catch (x) { w.textContent = 'Couldn’t read this cut sheet.'; return; }
    var tries = 0, t = setInterval(function(){
      if (VW.units.length){
        clearInterval(t);
        var k = 0; VW.units.forEach(function(u, i){ if (String(u.unit).trim().toLowerCase() === want) k = i; });
        if (k !== VW.i) vwShow(k);
        w.remove(); tell({ type: 'sw3d-shown', unit: VW.units[k] && VW.units[k].unit });
      } else if (++tries > 100 || (el('warn') && el('warn').textContent)){ clearInterval(t); w.textContent = (el('warn') && el('warn').textContent) || 'Couldn’t build this one in 3D.'; }
    }, 100);
  });
  tell({ type: 'sw3d-ready' });
})();
</script>"""
assert s.count('</style></head><body>') == 1 and s.rstrip().endswith('</html>')
s = s.replace('</style></head><body>', '</style>' + CSS + '</head><body>', 1)
i = s.rindex('</body>'); s = s[:i] + JS + s[i:]
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '3d', 'index.html')
os.makedirs(os.path.dirname(out), exist_ok=True)
open(out, 'w', encoding='utf-8').write(s)
print('wrote', os.path.normpath(out), len(s))
