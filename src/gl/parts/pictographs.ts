// The cave paintings of Phase 01 — the whole myth of yoKi in  , painted the way the
// Bhimbetka rock shelters (Madhya Pradesh, ~10,000+ years old) were painted: red ochre
// and white kaolin stick-figures with hourglass bodies, on sandstone.
//
// HOW THEY ARE MADE (no image files): each painting is drawn at load time into a 2D
// <canvas> with a few "brush" helpers that imitate pigment:
//   • strokes are drawn 3–4 times with tiny random offsets and low alpha, so edges are
//     soft and uneven like a finger or twig brush;
//   • filled shapes are dabbed several times, slightly shifted, for patchy coverage;
//   • `weather()` then erases thousands of tiny specks and a few larger flakes
//     (canvas 'destination-out'), which is what centuries of erosion look like.
// The canvas becomes a texture, and the cave projects it onto the rock as a decal
// (see Cave.tsx / caveLayout.ts), so the paint follows every bump of the stone.

import { CanvasTexture, SRGBColorSpace } from "three";
import { rng } from "../../engine/math";

type RGB = readonly [number, number, number];
const OCHRE: RGB = [150, 44, 24];
const OCHRE_DEEP: RGB = [118, 32, 20];
const KAOLIN: RGB = [232, 222, 200];
const rgba = (c: RGB, a: number) =>
  `rgba(${c[0]},${c[1]},${c[2]},${a.toFixed(3)})`;

type Pt = readonly [number, number];
type Ctx = CanvasRenderingContext2D;
type Rand = () => number;

// ── brush helpers ─────────────────────────────────────────────────────────────
function brush(
  ctx: Ctx,
  pts: readonly Pt[],
  w: number,
  col: RGB,
  r: Rand,
  passes = 5,
) {
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (let p = 0; p < passes; p++) {
    ctx.strokeStyle = rgba(col, 0.4 + r() * 0.3);
    ctx.lineWidth = w * (0.7 + r() * 0.5);
    ctx.beginPath();
    pts.forEach(([x, y], i) => {
      const jx = (r() - 0.5) * w * 0.4,
        jy = (r() - 0.5) * w * 0.4;
      if (i) ctx.lineTo(x + jx, y + jy);
      else ctx.moveTo(x + jx, y + jy);
    });
    ctx.stroke();
  }
}

function dab(ctx: Ctx, path: Path2D, col: RGB, r: Rand, passes = 5) {
  for (let p = 0; p < passes; p++) {
    ctx.save();
    ctx.translate((r() - 0.5) * 3, (r() - 0.5) * 3);
    ctx.fillStyle = rgba(col, 0.42 + r() * 0.26);
    ctx.fill(path);
    ctx.restore();
  }
}

const circle = (x: number, y: number, rad: number) => {
  const p = new Path2D();
  p.arc(x, y, rad, 0, Math.PI * 2);
  return p;
};
const poly = (pts: readonly Pt[]) => {
  const p = new Path2D();
  pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
  p.closePath();
  return p;
};
/** Points along a polar arc (degrees, canvas convention: 0° = right, 90° = down). */
const arcPts = (
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  a0: number,
  a1: number,
  n = 16,
): Pt[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180;
    return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry] as const;
  });
const dir = (deg: number) =>
  [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)] as const;

/** Erosion: specks + flakes erased from the pigment. */
function weather(ctx: Ctx, W: number, H: number, r: Rand, amount = 1) {
  ctx.save();
  ctx.globalCompositeOperation = "destination-out";
  for (let i = 0; i < 5200 * amount; i++) {
    ctx.fillStyle = `rgba(0,0,0,${(0.12 + r() * 0.55).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(r() * W, r() * H, 0.4 + r() * r() * 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 16 * amount; i++) {
    const cx = r() * W,
      cy = r() * H,
      rad = 5 + r() * 20;
    const pts: Pt[] = Array.from({ length: 9 }, (_, k) => {
      const a = (k / 9) * Math.PI * 2;
      const rr = rad * (0.5 + r() * 0.7);
      return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.7] as const;
    });
    ctx.fillStyle = `rgba(0,0,0,${(0.45 + r() * 0.5).toFixed(2)})`;
    ctx.fill(poly(pts));
  }
  ctx.restore();
}

// ── the Bhimbetka figure ──────────────────────────────────────────────────────
interface FigureOpts {
  /** [upper arm, forearm] directions in degrees for the arm on the viewer's left. */
  armL: readonly [number, number];
  armR: readonly [number, number];
  /** Leg spread (0 = together, 1 = wide stance). */
  legs?: number;
  col?: RGB;
  /** Geometric infill inside the torso (Bhimbetka's patterned bodies). */
  infill?: boolean;
  /** A woman: a triangular skirt to the ankles instead of the legs, and a hair knot. */
  skirt?: boolean;
}
/** A stick-figure with an hourglass body. `feet` = y of the feet, `h` = height in px. */
function figure(
  ctx: Ctx,
  x: number,
  feet: number,
  h: number,
  o: FigureOpts,
  r: Rand,
) {
  const col = o.col ?? OCHRE;
  const sh = feet - h * 0.78,
    waist = feet - h * 0.58,
    hip = feet - h * 0.46;
  const sw = h * 0.12,
    hw = h * 0.085;
  const torso = poly([
    [x - sw, sh],
    [x + sw, sh],
    [x, waist],
    [x + hw, hip],
    [x - hw, hip],
    [x, waist],
  ]);
  dab(ctx, torso, col, r);
  if (o.infill) {
    ctx.save();
    ctx.clip(torso);
    ctx.globalCompositeOperation = "destination-out";
    ctx.strokeStyle = "rgba(0,0,0,0.55)";
    ctx.lineWidth = 1.6;
    for (let k = -h; k < h; k += 7) {
      ctx.beginPath();
      ctx.moveTo(x + k, sh - 5);
      ctx.lineTo(x + k + h * 0.4, hip + 5);
      ctx.stroke();
    }
    ctx.restore();
  }
  dab(ctx, circle(x, feet - h * 0.88, h * 0.068), col, r);
  // the hair knot at the back of a woman's head
  if (o.skirt)
    dab(ctx, circle(x + h * 0.06, feet - h * 0.91, h * 0.035), col, r);
  brush(
    ctx,
    [
      [x, feet - h * 0.83],
      [x, sh],
    ],
    h * 0.028,
    col,
    r,
    3,
  ); // neck
  const w = h * 0.032;
  const arm = (sx: number, [u, f]: readonly [number, number]) => {
    const [ux, uy] = dir(u),
      [fx, fy] = dir(f);
    const ex = sx + ux * h * 0.2,
      ey = sh + uy * h * 0.2;
    brush(
      ctx,
      [
        [sx, sh],
        [ex, ey],
        [ex + fx * h * 0.18, ey + fy * h * 0.18],
      ],
      w,
      col,
      r,
    );
  };
  arm(x - sw, o.armL);
  arm(x + sw, o.armR);
  // a skirt: one triangle from the waist down to the ankles (Bhimbetka's female figures)
  if (o.skirt) {
    dab(
      ctx,
      poly([
        [x - hw * 0.6, hip - h * 0.04],
        [x + hw * 0.6, hip - h * 0.04],
        [x + h * 0.15, feet - h * 0.03],
        [x - h * 0.15, feet - h * 0.03],
      ]),
      col,
      r,
    );
    return;
  }
  const spread = (o.legs ?? 0.4) * h * 0.14;
  brush(
    ctx,
    [
      [x - hw * 0.6, hip],
      [x - spread * 0.6, feet - h * 0.22],
      [x - spread, feet],
    ],
    w * 1.1,
    col,
    r,
  );
  brush(
    ctx,
    [
      [x + hw * 0.6, hip],
      [x + spread * 0.6, feet - h * 0.22],
      [x + spread, feet],
    ],
    w * 1.1,
    col,
    r,
  );
}

// ── the   ────────────────────────────────────────────────────────
export interface Pictograph {
  id: string;
  numeral: string;
  title: string;
  /** Catalogue line 1 (annotation) and line 2 (detail + age). */
  label: string;
  sub: string;
  /** Where along the cave's centre curve (0..1), which wall (+1 right / −1 left), how high. */
  s: number;
  side: 1 | -1;
  y: number;
  /** Painted size on the rock, metres. */
  size: number;
  draw: (ctx: Ctx, r: Rand) => void;
}

const W = 512;

export const PICTOGRAPHS: Pictograph[] = [
  {
    id: "p1.pic.born",
    numeral: "I",
    title: "born",
    label: "I · born",
    sub: "a mother, a child, and the first light",
    s: 0.2,
    side: 1,
    y: 1.6,
    size: 2.1,
    draw(ctx, r) {
      // the mother (skirt, hair knot) holds the infant; above them a white sun whose
      // longest ray falls on the child — the light that will follow him everywhere
      figure(
        ctx,
        256,
        478,
        320,
        { armL: [112, 30], armR: [68, 150], skirt: true, infill: true },
        r,
      );
      const cx = 258,
        cy = 250;
      const baby = new Path2D();
      baby.ellipse(cx - 6, cy + 4, 24, 11, -0.15, 0, Math.PI * 2);
      dab(ctx, baby, OCHRE_DEEP, r, 5);
      dab(ctx, circle(cx + 22, cy - 3, 9), OCHRE_DEEP, r, 5);
      // the sun: a kaolin ring and short rays, one long ray down to the infant
      const sx = 380,
        sy = 92;
      brush(ctx, arcPts(sx, sy, 30, 30, 0, 360, 24), 7, KAOLIN, r, 4);
      for (let k = 0; k < 12; k++) {
        const [dx, dy] = dir(k * 30);
        brush(
          ctx,
          [
            [sx + dx * 40, sy + dy * 40],
            [sx + dx * 56, sy + dy * 56],
          ],
          4.5,
          KAOLIN,
          r,
          3,
        );
      }
      brush(
        ctx,
        [
          [sx - 30, sy + 30],
          [cx + 30, cy - 18],
        ],
        5,
        KAOLIN,
        r,
        3,
      );
    },
  },
  {
    id: "p1.pic.gaze",
    numeral: "II",
    title: "watched",
    label: "II · watched",
    sub: "a small one in a frame, and every eye on him",
    s: 0.33,
    side: -1,
    y: 1.65,
    size: 2.2,
    draw(ctx, r) {
      // the child stands stiffly inside a white frame (the photograph he became)
      brush(
        ctx,
        [
          [196, 150],
          [316, 150],
          [316, 372],
          [196, 372],
          [196, 150],
        ],
        8,
        KAOLIN,
        r,
        5,
      );
      figure(
        ctx,
        256,
        360,
        170,
        { armL: [100, 95], armR: [80, 85], legs: 0.25 },
        r,
      );
      // ten eyes around the frame, every pupil turned toward him
      for (let k = 0; k < 10; k++) {
        const a = (k / 10) * 360 - 90;
        const [dx, dy] = dir(a);
        const ex = 256 + dx * 205,
          ey = 262 + dy * 195;
        const top = arcPts(ex, ey + 6, 22, 16, 200, 340, 10);
        const bot = arcPts(ex, ey - 6, 22, 14, 20, 160, 10);
        brush(ctx, top, 7, OCHRE, r, 4);
        brush(ctx, bot, 7, OCHRE, r, 4);
        dab(ctx, circle(ex - dx * 5, ey - dy * 4, 8), OCHRE_DEEP, r, 6);
      }
    },
  },
  {
    id: "p1.pic.home",
    numeral: "III",
    title: "the house",
    label: "III · the house",
    sub: "a roof split in two · coins falling between them · the eldest holding the youngest",
    s: 0.46,
    side: 1,
    y: 1.62,
    size: 2.4,
    draw(ctx, r) {
      // the two tall ones at the edges, turned away: each points out of the painting
      figure(
        ctx,
        96,
        476,
        290,
        { armL: [190, 200], armR: [95, 100], legs: 0.45, infill: true },
        r,
      );
      figure(
        ctx,
        416,
        476,
        270,
        { armL: [110, 85], armR: [-10, -20], skirt: true, infill: true },
        r,
      );
      // the roof between them, broken down the middle: two halves pulled apart
      brush(
        ctx,
        [
          [150, 196],
          [236, 120],
        ],
        10,
        OCHRE_DEEP,
        r,
        5,
      );
      brush(
        ctx,
        [
          [276, 120],
          [362, 196],
        ],
        10,
        OCHRE_DEEP,
        r,
        5,
      );
      // the coins: white dots falling through the split
      for (let k = 0; k < 9; k++) {
        const x = 256 + (r() - 0.5) * 40,
          y = 140 + k * 26 + (r() - 0.5) * 10;
        dab(ctx, circle(x, y, 6 + r() * 2), KAOLIN, r, 4);
      }
      // the eldest, arms out like a gate; the youngest holding his hand
      figure(
        ctx,
        240,
        476,
        150,
        { armL: [160, 170], armR: [40, 70], legs: 0.6 },
        r,
      );
      figure(
        ctx,
        300,
        476,
        88,
        { armL: [-140, -160], armR: [60, 90], legs: 0.4, col: OCHRE_DEEP },
        r,
      );
    },
  },
  {
    id: "p1.pic.mark",
    numeral: "IV",
    title: "the mark",
    label: "IV · the mark",
    sub: "his own right hand, stencilled · the ring at the wrist left bare",
    s: 0.59,
    side: -1,
    y: 1.55,
    size: 1.9,
    draw(ctx, r) {
      // a hand stencil: pigment sprayed around a right hand pressed to the rock. The kada
      // on the wrist blocked the spray too — so the ring shows as a band of bare stone,
      // wider than the wrist.
      const cx = 256,
        cy = 300;
      // the dense core of the blown pigment (the mouth-spray technique leaves a soft cloud)
      const g = ctx.createRadialGradient(cx, cy - 20, 40, cx, cy, 240);
      g.addColorStop(0, rgba(OCHRE, 0.88));
      g.addColorStop(0.55, rgba(OCHRE, 0.7));
      g.addColorStop(1, rgba(OCHRE, 0));
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, W);
      for (let i = 0; i < 46000; i++) {
        const a = r() * Math.PI * 2;
        const d = Math.sqrt(r());
        const x = cx + Math.cos(a) * d * 225,
          y = cy + Math.sin(a) * d * 250;
        const fall = Math.pow(1 - d, 0.45);
        ctx.fillStyle = rgba(
          r() > 0.08 ? OCHRE : OCHRE_DEEP,
          fall * (0.14 + r() * 0.3),
        );
        ctx.beginPath();
        ctx.arc(x, y, 0.8 + r() * 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      const hand = new Path2D();
      const finger = (
        x0: number,
        y0: number,
        x1: number,
        y1: number,
        w: number,
      ) => {
        const len = Math.hypot(x1 - x0, y1 - y0);
        const ang = Math.atan2(y1 - y0, x1 - x0);
        const f = new Path2D();
        f.roundRect(0, -w / 2, len, w, w / 2);
        hand.addPath(
          f,
          new DOMMatrix()
            .translateSelf(x0, y0)
            .rotateSelf((ang * 180) / Math.PI),
        );
      };
      hand.roundRect(196, 222, 132, 140, 34); // palm
      finger(212, 240, 200, 116, 30); // index
      finger(248, 232, 246, 92, 31); // middle
      finger(284, 236, 292, 106, 29); // ring
      finger(316, 252, 336, 150, 25); // little
      finger(206, 316, 134, 226, 34); // thumb (left — a right hand, back toward us)
      hand.roundRect(218, 340, 92, 190, 18); // wrist and forearm
      const kada = new Path2D();
      kada.roundRect(184, 396, 160, 28, 12);
      ctx.save();
      ctx.globalCompositeOperation = "destination-out";
      ctx.fillStyle = "rgba(0,0,0,1)";
      ctx.fill(hand);
      ctx.fill(kada);
      ctx.restore();
    },
  },
  {
    id: "p1.pic.throne",
    numeral: "V",
    title: "the throne",
    label: "V · the throne",
    sub: "one seated above many fallen · painted last, though it comes last",
    s: 0.72,
    side: 1,
    y: 1.6,
    size: 2.0,
    draw(ctx, r) {
      // the heap: fallen figures lying across each other, rising to a peak
      const layers: [number, number, number][] = [
        [470, 11, 40],
        [438, 9, 44],
        [406, 7, 48],
        [376, 5, 52],
        [350, 3, 56],
      ];
      layers.forEach(([y, n, w], li) => {
        for (let k = 0; k < n; k++) {
          const x = 256 + (k - (n - 1) / 2) * w + (r() - 0.5) * 10;
          ctx.save();
          ctx.translate(x, y);
          // each body lies at its own angle, like the fallen in Bhimbetka's hunting scenes
          ctx.rotate((r() - 0.5) * 0.9 + (k % 2 ? Math.PI / 2 : -Math.PI / 2));
          figure(
            ctx,
            0,
            30,
            62,
            {
              armL: [150 + r() * 60, 120 + r() * 80],
              armR: [-20 + r() * 50, r() * 90],
              legs: 0.3 + r() * 0.5,
              col: li % 2 ? OCHRE : OCHRE_DEEP,
            },
            r,
          );
          ctx.restore();
        }
      });
      // the throne on the summit: a seat and a high back
      brush(
        ctx,
        [
          [208, 326],
          [300, 326],
        ],
        12,
        OCHRE_DEEP,
        r,
        5,
      );
      brush(
        ctx,
        [
          [294, 326],
          [300, 186],
        ],
        12,
        OCHRE_DEEP,
        r,
        5,
      );
      brush(
        ctx,
        [
          [212, 326],
          [210, 350],
        ],
        9,
        OCHRE_DEEP,
        r,
        4,
      );
      // the one who sits there: upright, one arm on the throne's back, the other resting
      figure(
        ctx,
        248,
        388,
        190,
        { armL: [120, 80], armR: [-30, -80], legs: 0.2, infill: true },
        r,
      );
      // a crescent moon above him, in white
      const moon = new Path2D();
      moon.arc(356, 96, 34, 0, Math.PI * 2);
      ctx.save();
      ctx.clip(moon);
      dab(ctx, moon, KAOLIN, r, 4);
      ctx.globalCompositeOperation = "destination-out";
      ctx.fill(circle(370, 86, 30));
      ctx.restore();
    },
  },
];

/** Draw a pictograph into a texture (cached per id). */
const cache = new Map<string, CanvasTexture>();
export function pictographTexture(p: Pictograph) {
  let t = cache.get(p.id);
  if (t) return t;
  const c = document.createElement("canvas");
  c.width = c.height = W;
  const ctx = c.getContext("2d")!;
  const r = rng(p.id.length * 977 + p.numeral.length * 131);
  p.draw(ctx, r);
  weather(ctx, W, W, r, p.id === "p1.pic.mark" ? 0.5 : 1);
  t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  cache.set(p.id, t);
  return t;
}
