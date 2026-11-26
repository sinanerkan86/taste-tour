// The app icon, painted with the canvas API like the rest of the game art. index.html previews
// it, export.html renders one layer for tools/icon/export.sh. Soft volumetric look, light from
// the top left everywhere.

export type Ctx = CanvasRenderingContext2D;
const S = 1024;
const C = S / 2;
const GLOBE_OUTLINE = '#0f2c50';
const HAT_OUTLINE = '#5e4a45';

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (a: number, b: number, v: number): number => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

// --- Background ------------------------------------------------------------------------------

// Rays from the center that fade toward the edges.
function rays(ctx: Ctx, count = 16): void {
  ctx.save();
  ctx.filter = 'blur(5px)';
  const g = ctx.createRadialGradient(0, 0, 120, 0, 0, S * 0.74);
  g.addColorStop(0, 'rgba(255,226,170,0.2)');
  g.addColorStop(0.55, 'rgba(255,230,180,0.12)');
  g.addColorStop(1, 'rgba(255,225,170,0.0)');
  ctx.fillStyle = g;
  ctx.translate(C, C);
  for (let i = 0; i < count; i++) {
    ctx.rotate((Math.PI * 2) / count);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-62, -S);
    ctx.lineTo(62, -S);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

// --- Globe -----------------------------------------------------------------------------------

type Vec = [number, number, number];
const rad = (d: number): number => (d * Math.PI) / 180;
const unit = (lon: number, lat: number): Vec => [
  Math.cos(rad(lat)) * Math.sin(rad(lon)),
  Math.sin(rad(lat)),
  Math.cos(rad(lat)) * Math.cos(rad(lon)),
];

// Landmasses as soft blobs on the sphere: lon, lat, size (degrees), weight. Friendly, not exact.
const BLOBS: [number, number, number, number][] = [
  // North America
  [-100, 48, 16, 1], [-118, 56, 13, 1], [-84, 42, 13, 1], [-102, 31, 10, 1], [-92, 66, 12, 0.9],
  [-106, 21, 6, 0.9], [-86, 14, 5, 0.8], [-44, 72, 9, 1],
  // South America
  [-65, -4, 12, 1], [-60, -20, 11, 1], [-68, -38, 7, 1], [-52, -9, 9, 1], [-71, -52, 4, 0.9],
  // Africa
  [18, 6, 15, 1], [22, -12, 13, 1], [14, 26, 14, 1], [29, -28, 8, 1], [42, 8, 6, 0.9],
  // Europe
  [10, 51, 9, 1], [26, 61, 8, 1], [-4, 40, 5, 0.9], [20, 44, 6, 0.8],
  // Asia and Australia
  [70, 56, 18, 1], [102, 58, 16, 1], [96, 36, 16, 1], [76, 24, 8, 1], [110, 15, 6, 0.9],
  [132, 50, 9, 0.9], [140, 37, 3.5, 1], [-5, 54, 3.5, 1], [47, -19, 3.5, 1], [-75, 20, 3, 1], [115, -2, 4.5, 1], [-60, 16, 2, 1], [136, -25, 11, 1], [120, -28, 8, 1],
].map(([lon, lat, size, w]) => [lon, lat, size, w]) as [number, number, number, number][];
const BLOB_VEC = BLOBS.map(([lon, lat]) => unit(lon, lat));
const BLOB_S2 = BLOBS.map(([, , size]) => rad(size * 0.8) * rad(size * 0.8));
const LAND_T = 0.5;
const VIEW = { lon: 14, lat: 16, roll: -0.38 };

type RGB = [number, number, number];
const hex = (h: string): RGB => [
  parseInt(h.slice(1, 3), 16),
  parseInt(h.slice(3, 5), 16),
  parseInt(h.slice(5, 7), 16),
];
const mixc = (a: RGB, b: RGB, t: number): RGB => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

// The sphere itself, shaded per pixel at 2x: continents projected orthographically from
// lon/lat, raised land edges, ocean depth, terminator and a cool bounce light on the far rim.
function sphereCanvas(r: number): HTMLCanvasElement {
  const K = 2;
  const N = Math.round(2 * r * K);
  const R = N / 2;
  const F = new Float32Array(N * N);
  const cr = Math.cos(-VIEW.roll);
  const sr = Math.sin(-VIEW.roll);
  const cp = Math.cos(rad(VIEW.lat));
  const sp = Math.sin(rad(VIEW.lat));
  const cl = Math.cos(rad(VIEW.lon));
  const sl = Math.sin(rad(VIEW.lon));
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      let u = (i + 0.5 - R) / R;
      let v = (j + 0.5 - R) / R;
      const d = Math.hypot(u, v);
      if (d > 1) {
        u /= d;
        v /= d;
      }
      const z = Math.sqrt(Math.max(0, 1 - u * u - v * v));
      const x1 = u * cr + v * sr; // y = -v, so the roll uses -y
      const y1 = u * sr - v * cr;
      const y2 = y1 * cp + z * sp;
      const z2 = -y1 * sp + z * cp;
      const wx = x1 * cl + z2 * sl;
      const wy = y2;
      const wz = -x1 * sl + z2 * cl;
      let f = 0.12 * (Math.sin(7 * wx + 2 * wy) + Math.sin(9 * wy - 3 * wz + 1) + Math.sin(6 * wz + 5 * wx));
      for (let b = 0; b < BLOB_VEC.length; b++) {
        const bv = BLOB_VEC[b];
        const dot = wx * bv[0] + wy * bv[1] + wz * bv[2];
        f += BLOBS[b][3] * Math.exp(-(1 - dot) / BLOB_S2[b]);
      }
      F[j * N + i] = f;
    }
  }
  const land = new Float32Array(N * N);
  for (let k = 0; k < F.length; k++) land[k] = smooth(LAND_T - 0.03, LAND_T + 0.03, F[k]);
  const at = (i: number, j: number): number => land[Math.min(N - 1, Math.max(0, j)) * N + Math.min(N - 1, Math.max(0, i))];

  const cv = document.createElement('canvas');
  cv.width = N;
  cv.height = N;
  const cx = cv.getContext('2d')!;
  const img = cx.createImageData(N, N);
  const px = img.data;
  const L: Vec = [-0.5, 0.55, 0.67];
  const oceanDeep = hex('#0d58a6');
  const oceanShallow = hex('#37c3e6');
  const landLight = hex('#c6f06e');
  const landMid = hex('#62c14c');
  const landDeep = hex('#2f8a3f');
  const sand = hex('#f3e9a6');
  const rimCol: RGB = [80, 195, 255];
  const dEdge = 4;
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const u = (i + 0.5 - R) / R;
      const v = (j + 0.5 - R) / R;
      const d2 = u * u + v * v;
      if (d2 > 1) continue;
      const z = Math.sqrt(1 - d2);
      const ndl = u * L[0] + -v * L[1] + z * L[2];
      const s = smooth(0, 1, (ndl + 0.2) / 1.15);
      const shade = lerp(0.4, 1.12, s);
      const idx = j * N + i;
      const l0 = land[idx];
      let col: RGB;
      if (l0 > 0.001 || true) {
        // ocean
        const shallow = smooth(LAND_T - 0.5, LAND_T, F[idx]);
        let oc = mixc(oceanDeep, oceanShallow, shallow * 0.75);
        const castShadow = at(i - dEdge * 1.5, j - dEdge * 1.5);
        oc = mixc(oc, [8, 40, 95], castShadow * 0.35);
        col = oc;
        const h = F[idx] - LAND_T;
        let lc = mixc(landMid, landDeep, smooth(0.15, 0.9, h) * 0.55);
        lc = mixc(lc, landLight, smooth(0.15, 0.9, h) * 0.0 + s * 0.45);
        lc = mixc(lc, sand, (1 - smooth(0, 0.09, h)) * 0.55);
        const hi = l0 * (1 - at(i - dEdge, j - dEdge));
        const lo = l0 * (1 - at(i + dEdge, j + dEdge));
        lc = mixc(lc, [240, 255, 180], hi * 0.9);
        lc = mixc(lc, [20, 80, 50], lo * 0.5);
        col = mixc(col, lc, l0);
      } else {
        col = oceanDeep;
      }
      const dark = 1 - s;
      let r0 = col[0] * shade + dark * 6;
      let g0 = col[1] * shade + dark * 16;
      let b0 = col[2] * shade + dark * 46;
      // Bounce light on the far (bottom right) rim and a faint atmosphere on the lit limb.
      const rim = Math.pow(1 - z, 2) * clamp01(0.55 - ndl) * 1.15;
      r0 += rimCol[0] * rim * 0.8;
      g0 += rimCol[1] * rim * 0.8;
      b0 += rimCol[2] * rim * 0.8;
      const fres = Math.pow(1 - z, 3.2) * 0.3;
      r0 += 150 * fres;
      g0 += 225 * fres;
      b0 += 255 * fres;
      const o = idx * 4;
      px[o] = r0;
      px[o + 1] = g0;
      px[o + 2] = b0;
      px[o + 3] = 255;
    }
  }
  cx.putImageData(img, 0, 0);
  return cv;
}

function globe(ctx: Ctx, x: number, y: number, r: number): void {
  // Thin atmosphere glow around the sphere.
  const halo = ctx.createRadialGradient(x, y, r * 0.97, x, y, r * 1.1);
  halo.addColorStop(0, 'rgba(110,200,235,0.26)');
  halo.addColorStop(1, 'rgba(110,200,235,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(x, y, r * 1.1, 0, Math.PI * 2);
  ctx.fill();

  ctx.drawImage(sphereCanvas(r), x - r, y - r, 2 * r, 2 * r);

  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.clip();
  // Broad soft specular and a small sharp one.
  ctx.save();
  ctx.translate(x - r * 0.4, y - r * 0.44);
  ctx.rotate(-0.6);
  ctx.scale(1, 0.55);
  const broad = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 0.4);
  broad.addColorStop(0, 'rgba(255,255,255,0.5)');
  broad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = broad;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.filter = 'blur(2px)';
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.beginPath();
  ctx.ellipse(x - r * 0.5, y - r * 0.52, r * 0.085, r * 0.045, -0.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.filter = 'none';
  ctx.restore();

  // Outline: deep navy, plus a thin inner rim light on the lit side.
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.lineWidth = 13;
  ctx.strokeStyle = GLOBE_OUTLINE;
  ctx.stroke();
  const rimG = ctx.createLinearGradient(x - r, y - r, x + r * 0.4, y + r * 0.4);
  rimG.addColorStop(0, 'rgba(255,255,255,0.55)');
  rimG.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.beginPath();
  ctx.arc(x, y, r - 11, 0, Math.PI * 2);
  ctx.lineWidth = 4;
  ctx.strokeStyle = rimG;
  ctx.stroke();
}

// --- Chef's toque ----------------------------------------------------------------------------

const BAND_SAG = 15; // the band's edges dip in the middle, like a ring seen from slightly above

function bandPath(ctx: Ctx, w: number, begin = true): void {
  const band = w * 0.28;
  const hw = w * 0.44;
  if (begin) ctx.beginPath();
  ctx.moveTo(-hw, -band);
  ctx.quadraticCurveTo(0, -band + BAND_SAG * 2, hw, -band);
  ctx.lineTo(hw, 0);
  ctx.quadraticCurveTo(0, BAND_SAG * 2, -hw, 0);
  ctx.closePath();
}

type Puff = [number, number, number];
function puffs(w: number): Puff[] {
  const band = w * 0.28;
  return [
    [0, -band - w * 0.4, w * 0.3],
    [-w * 0.28, -band - w * 0.22, w * 0.26],
    [w * 0.28, -band - w * 0.22, w * 0.26],
  ];
}

function hatBody(ctx: Ctx, w: number): void {
  const band = w * 0.28;
  puffs(w).forEach(([px, py, pr]) => {
    ctx.moveTo(px + pr, py);
    ctx.arc(px, py, pr, 0, Math.PI * 2);
  });
  ctx.rect(-w * 0.3, -band - w * 0.3, w * 0.6, w * 0.3);
}

// The hat's shadow on the globe, drawn before the hat, clipped to the globe.
function hatShadow(ctx: Ctx, gx: number, gy: number, gr: number, x: number, baseY: number, w: number, tilt: number): void {
  ctx.save();
  ctx.beginPath();
  ctx.arc(gx, gy, gr, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(x + 14, baseY + 24);
  ctx.rotate(tilt);
  ctx.filter = 'blur(13px)';
  ctx.fillStyle = 'rgba(4,22,56,0.75)';
  bandPath(ctx, w);
  ctx.fill();
  ctx.restore();
}

function toque(ctx: Ctx, x: number, baseY: number, w: number, tilt = 0): void {
  ctx.save();
  ctx.translate(x, baseY);
  ctx.rotate(tilt);
  const band = w * 0.28;
  const hw = w * 0.44;

  // Outline pass: cap and band stroked first, then the fills hide the inner halves.
  ctx.lineJoin = 'round';
  ctx.lineWidth = 26;
  ctx.strokeStyle = HAT_OUTLINE;
  ctx.fillStyle = HAT_OUTLINE;
  ctx.beginPath();
  hatBody(ctx, w);
  ctx.stroke();
  ctx.fill();
  bandPath(ctx, w);
  ctx.stroke();
  ctx.fill();

  // The cap is one soft volume: a single overall shading, then fabric folds on top.
  ctx.save();
  ctx.beginPath();
  hatBody(ctx, w);
  ctx.clip();
  const top = -band - w * 0.7;
  const g = ctx.createRadialGradient(-w * 0.22, top + w * 0.2, w * 0.05, -w * 0.05, -band - w * 0.25, w * 0.78);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.35, '#fcf8f2');
  g.addColorStop(0.7, '#ebe1d6');
  g.addColorStop(1, '#cdbdb0');
  ctx.fillStyle = g;
  ctx.fillRect(-w * 0.7, top - 20, w * 1.4, w);
  // Soft folds running from the notches between the bulges down toward the band.
  ctx.lineCap = 'round';
  const fold = (x0: number, y0: number, x1: number, y1: number, bend: number, a: number): void => {
    const mx = (x0 + x1) / 2 + bend;
    const my = (y0 + y1) / 2;
    ctx.filter = 'blur(8px)';
    ctx.lineWidth = 16;
    ctx.strokeStyle = `rgba(128,100,92,${a})`;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(mx, my, x1, y1);
    ctx.stroke();
    ctx.filter = 'blur(5px)';
    ctx.lineWidth = 9;
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.beginPath();
    ctx.moveTo(x0 - 16, y0 + 8);
    ctx.quadraticCurveTo(mx - 16, my, x1 - 14, y1);
    ctx.stroke();
  };
  fold(-58, -250, -66, -96, -10, 0.26);
  fold(58, -250, 70, -96, 10, 0.3);
  fold(-120, -190, -112, -98, -6, 0.16);
  fold(122, -190, 116, -98, 6, 0.2);
  fold(0, -200, 2, -98, 0, 0.1);
  ctx.filter = 'none';
  // Ambient occlusion where the cap overhangs the band.
  const ao = ctx.createLinearGradient(0, -band - 60, 0, -band + 6);
  ao.addColorStop(0, 'rgba(110,84,76,0)');
  ao.addColorStop(1, 'rgba(110,84,76,0.34)');
  ctx.fillStyle = ao;
  ctx.fillRect(-w * 0.7, -band - 60, w * 1.4, 70);
  // One soft fabric highlight, top left.
  ctx.filter = 'blur(14px)';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.ellipse(-w * 0.2, -band - w * 0.5, w * 0.12, w * 0.07, -0.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.filter = 'none';
  ctx.restore();

  // Band: warm off-white fabric cylinder with soft creases.
  ctx.save();
  bandPath(ctx, w);
  ctx.clip();
  const cyl = ctx.createLinearGradient(-hw, 0, hw, 0);
  cyl.addColorStop(0, '#d8cbbb');
  cyl.addColorStop(0.14, '#eee5d9');
  cyl.addColorStop(0.36, '#fffaf2');
  cyl.addColorStop(0.64, '#f3ece2');
  cyl.addColorStop(0.9, '#e0d3c4');
  cyl.addColorStop(1, '#cbbcab');
  ctx.fillStyle = cyl;
  ctx.fillRect(-hw, -band - BAND_SAG * 2, hw * 2, band + BAND_SAG * 4);
  const sag = (px: number): number => BAND_SAG * (1 - (px / hw) * (px / hw));
  ctx.lineCap = 'round';
  [-0.3, -0.1, 0.1, 0.3].forEach((f) => {
    const px = f * w;
    const off = sag(px);
    ctx.filter = 'blur(3px)';
    ctx.lineWidth = 9;
    ctx.strokeStyle = 'rgba(150,120,104,0.2)';
    ctx.beginPath();
    ctx.moveTo(px + 2, -band + off + 14);
    ctx.lineTo(px + 2, off - 12);
    ctx.stroke();
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.beginPath();
    ctx.moveTo(px - 7, -band + off + 14);
    ctx.lineTo(px - 7, off - 12);
    ctx.stroke();
  });
  ctx.filter = 'none';
  const ao2 = ctx.createLinearGradient(0, -band, 0, -band + 36);
  ao2.addColorStop(0, 'rgba(120,92,80,0.34)');
  ao2.addColorStop(1, 'rgba(120,92,80,0)');
  ctx.fillStyle = ao2;
  ctx.fillRect(-hw, -band, hw * 2, 60);
  const bottom = ctx.createLinearGradient(0, BAND_SAG * 2 - 28, 0, BAND_SAG * 2);
  bottom.addColorStop(0, 'rgba(120,92,80,0)');
  bottom.addColorStop(1, 'rgba(120,92,80,0.26)');
  ctx.fillStyle = bottom;
  ctx.fillRect(-hw, BAND_SAG * 2 - 28, hw * 2, 40);
  ctx.restore();
  ctx.restore();
}

// --- Sparkles --------------------------------------------------------------------------------

function sparkle(ctx: Ctx, x: number, y: number, r: number): void {
  ctx.save();
  ctx.translate(x, y);
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 1.5);
  glow.addColorStop(0, 'rgba(255,225,160,0.3)');
  glow.addColorStop(1, 'rgba(255,225,160,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.5, 0, Math.PI * 2);
  ctx.fill();
  const k = r * 0.15;
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.quadraticCurveTo(k, -k, r, 0);
  ctx.quadraticCurveTo(k, k, 0, r);
  ctx.quadraticCurveTo(-k, k, -r, 0);
  ctx.quadraticCurveTo(-k, -k, 0, -r);
  ctx.closePath();
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(1, '#ffe99a');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.restore();
}

// --- The icon: the world wearing a chef's hat ------------------------------------------------

export const ICON_COLORS = { inner: '#ff8a5c', outer: '#d8342a' };

// Background layer: warm red with a glow behind the globe, soft rays and a gentle vignette.
export function paintBackground(ctx: Ctx): void {
  const base = ctx.createRadialGradient(C, C * 0.8, 40, C, C, S * 0.75);
  base.addColorStop(0, '#f0553a');
  base.addColorStop(1, ICON_COLORS.outer);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, S, S);
  rays(ctx);
  const glow = ctx.createRadialGradient(C, C + 20, 20, C, C + 20, 330);
  glow.addColorStop(0, 'rgba(255,140,80,0.32)');
  glow.addColorStop(1, 'rgba(255,120,70,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, S, S);
  const vig = ctx.createRadialGradient(C, C, 330, C, C, 740);
  vig.addColorStop(0, 'rgba(100,10,10,0)');
  vig.addColorStop(1, 'rgba(100,10,10,0.38)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, S, S);
}

// Foreground layer: globe, hat and sparkles on transparency. `scale` shrinks the subject around
// the center: launchers only show the middle 72 of the 108 dp adaptive layer, cut by their mask.
export function paintForeground(ctx: Ctx, scale: number): void {
  ctx.save();
  ctx.translate(C, C);
  ctx.scale(scale, scale);
  // The subject spans y = C-433 .. C+300; center it.
  ctx.translate(-C, -C + 66);
  // Soft contact shadow under the globe.
  ctx.save();
  ctx.filter = 'blur(16px)';
  ctx.fillStyle = 'rgba(70,8,4,0.45)';
  ctx.beginPath();
  ctx.ellipse(C + 6, C + 298, 235, 36, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.filter = 'blur(7px)';
  ctx.fillStyle = 'rgba(40,4,2,0.5)';
  ctx.beginPath();
  ctx.ellipse(C + 4, C + 294, 150, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  globe(ctx, C, C + 70, 230);
  hatShadow(ctx, C, C + 70, 230, C + 20, C - 110, 330, 0.12);
  toque(ctx, C + 20, C - 110, 330, 0.12);
  sparkle(ctx, C + 270, C - 230, 48);
  sparkle(ctx, C - 285, C + 40, 30);
  sparkle(ctx, C + 300, C + 105, 18);
  sparkle(ctx, C - 250, C - 195, 17);
  ctx.restore();
}

// Subject scale per use: the adaptive foreground must fit the 66% safe circle; the full square
// icon (Play Store, old launchers) can be bigger.
export const SCALE = { adaptive: 0.78, full: 0.95 };

// The full square icon with both layers.
export function paintFull(ctx: Ctx): void {
  paintBackground(ctx);
  paintForeground(ctx, SCALE.full);
}

export const SIZE = S;
