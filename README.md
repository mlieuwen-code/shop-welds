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
