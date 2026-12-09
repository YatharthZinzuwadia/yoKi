# Quality tiers (low-end and phone GPUs)

## Audit (before)
- `engine/quality.ts` only moves the render resolution (DPR 0.5..native, budget ~3.7 MP). The "tier" was just derived from DPR, so effects only dropped once resolution was already ugly.
- Cost of the post stack per pixel, heaviest first:
  1. **Kuwahara paint** (`post/effects.ts`): up to 11x11 = 121 texture taps at radius 5. Biggest cost. Early-outs when strength is 0.
  2. **N8AO**: 16 AO samples + 8 denoise samples, full resolution at tier 3.
  3. **Bloom** (mipmap blur): about 10 cheap passes; cost scales with its resolution.
  4. Ink edges, FXAA, grade: a few taps each. Cheap, and they carry the look, so they always stay.
- Rule kept: **no shader recompiles mid-film.** Tier changes only touch uniforms, `enabled`, `halfRes` and render-target sizes. AO sample counts are fixed at load time (they are shader defines in N8AO).

## Ladder
| Tier | Name | DPR cap | Paint radius | AO |
|---|---|---|---|---|
| 3 | high | native (budget) | 5 | full res |
| 2 | medium | 1.25 | 3 | half res |
| 1 | low | 1.0 | 2 | half res |
| 0 | phone | 0.85 | off | off |

Bloom stays on at every tier: with `mipmapBlur` its resolution scale is ignored, and it is cheap next to paint and AO.

## Start tier
1. `?q=0..3` in the URL forces a tier and disables auto changes (QA and measuring).
2. Software GL (SwiftShader, llvmpipe) -> 0.
3. Touch-first small screen (`pointer: coarse`, short side < 900 CSS px) -> 0.
4. Mobile GPU names (Mali, Adreno, PowerVR, Apple GPU on touch) -> 1; integrated desktop (Intel, AMD Radeon Graphics without a model number) -> 2.
5. Otherwise 3.

## Auto (frame time, sampled every second, at most one change per 2 s)
- Slow (avg > 1/48 s): if the tier is above 0, **drop a tier first** (effects before pixels) and clamp DPR to the new cap; at tier 0 lower DPR by 0.12-0.25 down to 0.5.
- Fast (avg < 1/58 s): raise DPR by 0.1 per 3 good seconds up to the tier cap; once at the cap, after 8 more good seconds raise one tier. The longer wait to climb stops ping-ponging between tiers.
- Spikes over 250 ms (tab switch, hitch) are ignored.

## Measuring
Force each tier with `?q=N` and read the headless fps via `yarn shots` (`Q=N` env; `UNCAP=1` lifts vsync so fps shows headroom). Chrome DevTools MCP traces need a new Claude Code session (plugin installed this session); record results below.

## Results
2026-12-09, RTX 5050 Laptop (D3D11), 2560x1440, `UNCAP=1 W=2560 H=1440 Q=N yarn shots 6,12`:

| Tier | fps | frame |
|---|---|---|
| 3 high | 113 | 8.8 ms |
| 2 medium | 152 | 6.6 ms |
| 1 low | 166 | 6.0 ms |
| 0 phone | 295 | 3.4 ms |

Each step down buys frame time, and the jump to phone is largest (Kuwahara off + AO off). Screenshots checked at tiers 0 and 2: no NaN or black frames. The same run on the Intel UHD iGPU is still to do, and so is a DevTools trace in a new session.
