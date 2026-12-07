# Shop Welds

The welder's tablet app for Ridgeway Aluminum (Ian / Chris).
Live at https://mlieuwen-code.github.io/shop-welds/

It shares the Cut Sheets App backend (Apps Script) with Shop Cuts, so jobs, ticks and sign-offs flow between the two apps.
`backend/` keeps a copy of the push-notification backend code for reference.
Moved here from shop-cuts/weld on Nov 19, 2026; the old address now points here.

## See it in 3D
Each unit's layout bar has a **See it in 3D** button. It opens `3d/index.html`, the Railing 3D Builder from Rail Measure
(private repo rail-measure-source, `python3 build.py` → `out/viewer/index.html`), made embeddable by `tools/make3d.py`.
The tablet hands it the job's cut sheet (nothing is uploaded) and it opens on that unit, read only.
When the builder changes: rebuild it in rail-measure-source, then `python3 tools/make3d.py <path to out/viewer/index.html>` and push.

## How it's built (Dec 7, 2026)
Shop Welds is built from the **Shop Cuts source** (repo shop-cuts, `src/`), so it reads and draws every cut sheet exactly like Shop Cuts.
`python3 build/build_weld.py` (with shop-cuts checked out next to this repo) builds Shop Cuts with the weld switch on, then adds:
- `build/weld_layer.js`: everything only the weld tablet has (gate drawings, Ready To Weld jobs, remakes, alerts, base plates, pickets, 3D…)
- `build/hooks.json`: small additions inside Shop Cuts' code; each must match exactly once or the build stops and names it
- `build/weld.css`, `build/body_pieces.html`, `build/splash.html`, `build/steady_hand.js`
Change weld features in `build/`, never in `index.html` (it's rebuilt). After a Shop Cuts change, rebuild Shop Welds to pick it up.
