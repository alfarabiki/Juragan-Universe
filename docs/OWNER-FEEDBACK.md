# Owner feedback log

## FB-1 (2026-12-10) - visual quality of play.html (design gate)
Owner playtested the generated `play.html` and reported:
1. Overall design is still generic and below the desired quality. Owner suggests using Blender (or another better pipeline) for the art.
2. Eating is not visible (customer eating / food on table not readable).
3. Cooking is not visible (cook, wok, burner, pot, food states not readable).
4. Animation is far too weak.

Interpretation / binding requirements (MASTER-PROMPT section 3 already requires these; this feedback shows the V29 CPU-projected scene fails them):
- Station-level visuals: burner, wok, pot, gas, plates, food state change must be visible at default camera zoom.
- Customer lifecycle must be visible: entry, seat, order, wait, eat (food on plate, eating animation), pay, exit.
- Cook animation (stir/flip, steam, flame), waiter carry animation, dish washing.
- Art produced with an authored pipeline (Blender -> GLB) with original assets; no claim of GPU/native success from Canvas fallback.
- Priority: raises V31 (art bible + character production) and V32 (animation/service choreography) ahead of V33+ interiors.

Status: OPEN. Tracked in reports/STATE.json as OI-FB1 and tasks V31/V32.
