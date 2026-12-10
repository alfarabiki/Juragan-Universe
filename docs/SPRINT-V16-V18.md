# V16–V18 implementation checkpoint (not final release)
Baseline: V15 ZIP. Current API entry `src/market-v17.js` -> `property-v16.js` -> `training.js` -> prior layers. No replacement of original source. Existing saves migrate through wrappers; original 67 tests retained. All monetary values and time are balancing examples in a game.

## V16 property
A.4 → construction lifecycle → prerequisites (open business, sufficient cash, fewer than 24 rooms, no active floor) → debit Rp750,000 → project persists with 180 simulation ticks → each tick decrements remaining → complete four new unowned rooms → purchase separately, furnish bed, choose rent, list, apply, revalidate, lease. Existing contracts remain unchanged. Diamond quote ceil(remaining/5), local sandbox only; stale and replay rejected. No new rooms before completion. Old kos serviceExpand routes to the same project. Existing room purchases Rp250,000 each. Land parcel acquisition remains abstract in sector build; separate land registry, stairs/path between floors, floor selection in main map, permits and real utilities beyond existing room logic are future work. No external money injected by normal action.

## V17 competition
NPC decision offers include nearby rival food stall at existing park node; compare hunger, quality, cheapest player price, walking preference, distance, ability to pay. Rival service requires physical presence at park without active trip, hungry >=45, 07:00–21:00, reserve-aware funds, stock, 90-minute cooldown. Successful purchase debits NPC budget, increments externalExpense and rival sales, reduces hunger, records memory, no owner revenue. Day boundary restocks 30 portions and bounded price movement Rp7–16k. Park leisure and rival destination share existing node; individual rival path/shop entrances and rival payroll/procurement are not built. Rival demand is large in funded soak; organic price elasticity and balance against player conversion remain to test. Owner can see price, stock, rival sales, history, and navigate to own prices. No fake market-share metric.

## V18 visual
Procedural isometric geometry retained, sage/cream/wood palette, floor-aware facade with windows, balcony railing, rooftop tank, scaffolding for >1 floor under construction, rival kiosk, park furniture, interior window/door/contact shadows and directional triangle shading. Procedural legs/arms move in WebGL, legs in Canvas; not rigged characters. Baked original GLB models total 38; five new component sources (balcony railing, tank, rival stall, window frame, bench). GPU world code adds river/park and aligns primary parcel positions with Canvas; GPU code syntax checked but WebGL unavailable in test runner. Landscape and portrait screenshots are Canvas actual renders, not final-quality assets. Interior preview is CPU-projected triangles. Existing weather/day-night preserved. Need production modeling, animation, materials, camera/label collision, UI accessibility and device FPS testing; visual target not satisfied yet.

## Verification
- V16: five targeted tests; 4 funded worlds × 20 days.
- V17: four targeted tests; 4 funded worlds × 20 days.
- V18: full regression 76 tests; 12 funded worlds × 60 days (720 days), state + JSON round-trip each day. Stage-specific soak totals are in evidence JSON. Time accelerated; not organic progression.
- Browser: Playwright/Chromium 1200×676 and 390×844; actual interaction verifies floor construction, room triangles, rival panel, state, no JS errors. Mocked storage. File navigation blocked by administrator; no real-origin save verification.
- All GLB files reloaded by trimesh and baked; no native device rendering proof. `git ls-remote` GitHub DNS failed, no external repo installed.

## Next sprint V19+
Preserve this checkpoint. Expand meaningful sector mechanics (clinic/hospital, café, laundry, retail), independent destinations, business-specific assets, and systemic events. V20 backend commerce/owner authority; V21 Android; V22 release candidate. GPU/native art and device tests remain mandatory gates regardless of sprint number. Never claim public readiness without the evidence.
