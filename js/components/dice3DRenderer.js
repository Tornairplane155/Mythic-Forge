// True-polyhedra dice renderer (no libraries, canvas 2D).
// Draws d4 / d6 / d8 / d10 / d12 / d20 from REAL geometry: vertices in
// 3D, hull faces found as supporting planes (maximal coplanar point
// sets), so a d20 has 20 triangular faces, a d12 has 12 pentagons,
// a d6 has 6 quads, a d10 has 10 kite quads, etc.
//
// A CSS cube has exactly 6 faces — labelling them "1..20" still draws
// a d6. This renderer builds each die from its own face table, so a
// d20 roll draws an icosahedron numbered 1-20.

const PHI = (1 + Math.sqrt(5)) / 2;

function sub(a, b) { return [a[0]-b[0], a[1]-b[1], a[2]-b[2]]; }
function add(a, b) { return [a[0]+b[0], a[1]+b[1], a[2]+b[2]]; }
function scale(v, s) { return [v[0]*s, v[1]*s, v[2]*s]; }
function dot(a, b) { return a[0]*b[0] + a[1]*b[1] + a[2]*b[2]; }
function cross(a, b) { return [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]]; }
function norm(v) { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0]/l, v[1]/l, v[2]/l]; }
function rotate(v, angle, axis) {
  const a = norm(axis);
  const c = Math.cos(angle), s = Math.sin(angle);
  return add(add(scale(v, c), scale(cross(a, v), s)), scale(a, dot(a, v) * (1 - c)));
}
function project(v, size, dist) {
  const z = v[2] + dist;
  const f = dist / Math.max(0.5, z);
  return [size/2 + v[0] * f * size * 0.5, size/2 + v[1] * f * size * 0.5, z];
}
// Newell normal for an ordered polygon (works for triangles, quads,
// pentagons). Falls back to first-3-points cross when Newell is tiny.
function polyNormal(pts) {
  let nx = 0, ny = 0, nz = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    nx += (a[1] - b[1]) * (a[2] + b[2]);
    ny += (a[2] - b[2]) * (a[0] + b[0]);
    nz += (a[0] - b[0]) * (a[1] + b[1]);
  }
  const l = Math.hypot(nx, ny, nz);
  if (l < 1e-9 && pts.length >= 3) {
    return norm(cross(sub(pts[1], pts[0]), sub(pts[2], pts[0])));
  }
  return norm([nx, ny, nz]);
}

function makeVertices(sides) {
  if (sides === 4) {
    // Tetrahedron. Scale so circumradius ~0.68 (matches other dice,
    // avoids canvas clipping at the projection distance used below).
    return [
      [0, 1, 0.15],
      [0.9428, -0.3333, 0],
      [-0.4714, -0.3333, 0.8165],
      [-0.4714, -0.3333, -0.8165],
    ].map(v => scale(v, 0.68));
  }
  if (sides === 6) {
    // Cube with half-extent 0.40 (circumradius ~0.693). The old 0.5
    // half-extent (R=0.866) overshot the canvas at dist=3.6 and put
    // front corners down into the label band.
    return [[-0.40,-0.40,-0.40],[0.40,-0.40,-0.40],[0.40,0.40,-0.40],[-0.40,0.40,-0.40],
            [-0.40,-0.40,0.40],[0.40,-0.40,0.40],[0.40,0.40,0.40],[-0.40,0.40,0.40]];
  }
  if (sides === 8) {
    // octahedron: 6 vertices
    return [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]].map(v => scale(v, 0.70));
  }
  if (sides === 10 || sides === 100) {
    // Pentagonal trapezohedron (10 kite faces). These vertices are the
    // dual of a pentagonal antiprism — the dual construction guarantees
    // 10 planar kites (4 coplanar vertices per face). The previous
    // equal-radius rings (r=0.5, h=0.42, pole=0.95) hull to 20
    // triangles, so each number appeared twice on bent facets.
    const dualRaw = [
      [0, 0, 2.381], [0, 0, -2.381],
      [1.325, 1.77, 0.251], [0.031, 2.211, -0.251],
      [-1.274, 1.807, 0.251], [-2.093, 0.713, -0.251],
      [-2.112, -0.653, 0.251], [-1.325, -1.77, -0.251],
      [-0.031, -2.211, 0.251], [1.274, -1.807, -0.251],
      [2.093, -0.713, 0.251], [2.112, 0.653, -0.251],
    ];
    return dualRaw.map(v => scale(v, 0.30));
  }
  if (sides === 12) {
    // Dodecahedron: (±1,±1,±1) plus (0,±1/Φ,±Φ), (±1/Φ,±Φ,0),
    // (±Φ,0,±1/Φ). All 20 vertices lie on one sphere, hull = 12
    // pentagons. The old [0,±Φ,±1] style vertices (1 instead of 1/Φ)
    // are NOT on one sphere and hull to 36 small triangles.
    const ip = 1 / PHI;
    const vs = [];
    for (const a of [-1, 1]) for (const b of [-1, 1]) for (const c of [-1, 1]) vs.push([a, b, c]);
    for (const a of [-1, 1]) for (const b of [-1, 1]) {
      vs.push([0, a * ip, b * PHI]); vs.push([a * ip, b * PHI, 0]); vs.push([a * PHI, 0, b * ip]);
    }
    return vs.map(v => scale(v, 0.40));
  }
  // d20 default: icosahedron, 12 vertices
  const t = PHI;
  const base = [
    [-1, t, 0],[1, t, 0],[-1, -t, 0],[1, -t, 0],
    [0, -1, t],[0, 1, t],[0, -1, -t],[0, 1, -t],
    [t, 0, -1],[t, 0, 1],[-t, 0, -1],[-t, 0, 1],
  ];
  return base.map(v => scale(v, 0.38));
}

// Convex-hull faces: supporting planes whose maximal coplanar sets are
// the polygon faces (3 for tetra/icosa/octa triangles, 4 for cube /
// trapezohedron kites, 5 for dodecahedron pentagons).
function hullFaces(vs) {
  const FACES = [];
  const seen = new Set();
  const n = vs.length;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) for (let k = j + 1; k < n; k++) {
    let nrm = norm(cross(sub(vs[j], vs[i]), sub(vs[k], vs[i])));
    if (!isFinite(nrm[0])) continue;
    // outward sign: all points must satisfy dot(n, p) <= dot(n, vs[i])
    let d = dot(nrm, vs[i]);
    let okOut = true, okIn = true;
    for (const p of vs) {
      const dp = dot(nrm, p);
      if (dp > d + 1e-3) okOut = false;
      if (dp < d - 1e-3) okIn = false;
    }
    if (okIn && !okOut) { nrm = scale(nrm, -1); d = -d; }
    else if (!okOut && !okIn) continue;
    else if (!okOut) continue;
    const on = [];
    for (let m = 0; m < n; m++) if (Math.abs(dot(nrm, vs[m]) - d) < 2e-3) on.push(m);
    if (on.length < 3) continue;
    const key = on.slice().sort((a, b) => a - b).join('-');
    if (seen.has(key)) continue;
    seen.add(key);
    // order points angularly around the face centroid
    const c = scale(on.reduce((a, idx) => add(a, vs[idx]), [0,0,0]), 1 / on.length);
    const u = norm(sub(vs[on[0]], c));
    const w = norm(cross(nrm, u));
    const ordered = on.slice().sort((a, b) => {
      const pa = sub(vs[a], c), pb = sub(vs[b], c);
      return Math.atan2(dot(pa, w), dot(pa, u)) - Math.atan2(dot(pb, w), dot(pb, u));
    });
    FACES.push(ordered);
  }
  return FACES;
}

function buildGeometry(sides) {
  const vs = makeVertices(sides);
  const faces = hullFaces(vs);
  return { vs, faces };
}

function mulberry(seed) {
  let a = (seed >>> 0) || 1;
  return function () {
    a += 0x6D2B79F5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Each number 1..sides appears on exactly one hull polygon (a real die).
function faceValues(sides, seed) {
  const rnd = mulberry(seed * 7919 + sides * 104729);
  const perm = Array.from({ length: sides }, (_, i) => i + 1);
  for (let i = perm.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [perm[i], perm[j]] = [perm[j], perm[i]];
  }
  return perm;
}

export class Dice3DRenderer {
  constructor() { this.cache = {}; }

  getGeometry(sides) {
    const key = sides >= 20 ? 20 : sides;
    if (!this.cache[key]) {
      const { vs, faces } = buildGeometry(key);
      this.cache[key] = { vs, faces };
    }
    return this.cache[key];
  }

  // Draws ONE number per hull polygon, centred on that polygon's
  // centroid (not one per fan triangle). Uses the face's own up-basis
  // so digits sit flat on the face instead of floating at a point.
  // Winning value: full size, bright white on gold. Others: smaller and
  // dimmed so the landed face reads immediately.
  drawFaceNumber(ctx, polyPts2D, normal, num, isWinner = false) {
    const cx = polyPts2D.reduce((a, p) => a + p[0], 0) / polyPts2D.length;
    const cy = polyPts2D.reduce((a, p) => a + p[1], 0) / polyPts2D.length;
    const xs = polyPts2D.map(p => p[0]), ys = polyPts2D.map(p => p[1]);
    const w = Math.max(...xs) - Math.min(...xs);
    const h = Math.max(...ys) - Math.min(...ys);
    // Fit inside the face: smaller side of the bbox scaled down.
    // Winner keeps 0.52; non-winners are 0.34 so they recede.
    const fit = isWinner ? 0.52 : 0.34;
    const fs = Math.max(8, Math.min(w, h) * fit);
    // Up-basis projected onto screen: vertical reference per face normal
    // so the glyph tilts with the plane, not axis-aligned.
    const ref = Math.abs(normal[1]) < 0.85 ? [0, 1, 0] : [1, 0, 0];
    const up = norm(sub(ref, scale(normal, dot(ref, normal))));
    const ang = Math.atan2(up[1], up[0]) - Math.PI / 2;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang);
    // Perspective foreshorten along the face's apparent axis
    const facing = Math.max(0.35, Math.min(1, normal[2]));
    ctx.scale(1, 0.55 + 0.45 * facing);
    ctx.font = `900 ${fs}px Cinzel, Georgia, serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (isWinner) {
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillText(String(num), 0, Math.max(1, fs * 0.07));
      ctx.fillStyle = '#fff';
      ctx.fillText(String(num), 0, 0);
      // Gold halo so the landed value pops
      ctx.globalAlpha = 0.35;
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 1.5;
      ctx.strokeText(String(num), 0, 0);
      ctx.globalAlpha = 1;
    } else {
      ctx.globalAlpha = 0.62;
      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      ctx.fillText(String(num), 0, 0);
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  // Roll axis derives from the winning face's own "up" so it does NOT
  // always tumble on world x/y. Rigid: quaternion-ish axis-angle around
  // a FIXED axis looks like rolling, not spinning in place.
  animate(canvas, { sides, finalValue, seed = 1, duration = 1100, delay = 0 } = {}) {
    if (!canvas) return;
    const geoSide = sides >= 20 ? 20 : sides;
    const { vs, faces: hull } = this.getGeometry(geoSide);
    const size = canvas.width || 180;
    const ctx = canvas.getContext('2d');

    const perm = faceValues(geoSide, seed);
    const valOfPoly = (pi) => perm[pi % geoSide];

    // Which hull face carries the final value? (for d100, %100 of face)
    let winPoly = 0;
    for (let fi = 0; fi < hull.length; fi++) {
      const v = perm[fi % geoSide];
      const shown = sides === 100 ? ((v * 7 + 13) % 100) + 1 : v;
      if (shown === ((finalValue - 1) % geoSide) + 1 || shown === finalValue) { winPoly = fi; break; }
    }
    if (sides !== 100) {
      for (let fi = 0; fi < hull.length; fi++) {
        if (perm[fi % geoSide] === finalValue) { winPoly = fi; break; }
      }
    }

    // Pin the result: swap labels so the winning face SHOWS finalValue.
    // (perm is a shuffled copy per seed — ensure face winPoly reads as it.)
    if (sides !== 100) perm[winPoly % geoSide] = finalValue;

    // Final orientation that puts winPoly's normal dead-center (+z).
    const win = hull[winPoly] || hull[0];
    const winCentroid = scale(win.reduce((a, idx) => add(a, vs[idx]), [0,0,0]), 1 / win.length);
    const nWin = norm(winCentroid);
    // rotation axis that carries nWin to [0,0,1]
    const settleAxisRaw = cross(nWin, [0, 0, 1]);
    const settleAngle = Math.acos(Math.max(-1, Math.min(1, nWin[2])));
    const settleAxis = Math.hypot(settleAxisRaw[0], settleAxisRaw[1], settleAxisRaw[2]) < 1e-6 ? [1, 0, 0] : settleAxisRaw;

    // Fixed tumble axis: perpendicular to settle axis, deterministic per seed.
    const seedRnd = mulberry((seed * 31 + 7) >>> 0);
    const a1 = seedRnd() * Math.PI * 2;
    const tumbleAxis = norm([Math.cos(a1), Math.sin(a1), 0.35]);

    const startT = performance.now() + delay;
    const dist = 3.6;
    const render = (now) => {
      if (now < startT) { requestAnimationFrame(render); return; }
      const rawT = Math.min(1, Math.max(0, (now - startT) / duration));
      // Ease-out cubic so the die catches, bounces, and rests
      const t = 1 - Math.pow(1 - rawT, 3);
      ctx.clearRect(0, 0, size, size);

      // More spin: ~4 full tumbles so it reads as rolling, not pivoting.
      const totalAngle = Math.PI * 2 * 4;
      // One small bounce near the end for a die-like settle.
      const bounce = rawT > 0.82 ? Math.sin((rawT - 0.82) / 0.18 * Math.PI) * 0.12 : 0;

      // Compose: tumble around fixed axis, then settle around settle axis.
      let rv = vs.map(v => rotate(v, t * totalAngle, tumbleAxis));
      rv = rv.map(v => rotate(v, settleAngle, settleAxis));
      // tiny bounce lift embedded as a last tilt
      if (bounce) rv = rv.map(v => rotate(v, bounce, [1, 0, 0]));

      // Fill pass: one polygon per hull face (no fan triangulation, so
      // cube quads / d12 pentagons / d10 kites draw as single faces
      // with no interior diagonal crossing the number).
      const drawn = [];
      for (let fi = 0; fi < hull.length; fi++) {
        const f = hull[fi];
        const pts3 = f.map(idx => rv[idx]);
        const normal = polyNormal(pts3);
        if (normal[2] <= 0.02) continue;
        const cz = pts3.reduce((a, p) => a + p[2], 0) / pts3.length;
        drawn.push({ fi: fi, f: f, n: normal, cz: cz });
      }
      drawn.sort((a, b) => a.cz - b.cz);

      for (const d of drawn) {
        const pts = d.f.map(i => project(rv[i], size, dist)).map(p => [p[0], p[1]]);
        const shade = 0.5 + Math.min(0.5, Math.max(0, d.n[2]) * 0.55);
        const r = Math.round(185 * shade), g = Math.round(52 * shade), b = Math.round(42 * shade);
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let k = 1; k < pts.length; k++) ctx.lineTo(pts[k][0], pts[k][1]);
        ctx.closePath();
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.9)';
        ctx.lineWidth = 1.1;
        ctx.stroke();
      }

      // Label pass: ONE number per hull polygon, on the polygon itself.
      for (let pi = 0; pi < hull.length; pi++) {
        const poly = hull[pi];
        const pv = poly.map(i => rv[i]);
        const nrm = polyNormal(pv);
        if (nrm[2] <= 0.12) continue;
        const pts2D = poly.map(i => project(rv[i], size, dist)).map(p => [p[0], p[1]]);
        const v = valOfPoly(pi);
        const isWinner = pi === winPoly;
        // d100 uses the d20 hull with a pseudo-percentile mapping; pin
        // the landed face to the actual percentile so it reads correctly.
        const label = isWinner && sides === 100 ? finalValue : (sides === 100 ? ((v * 7 + 13) % 100) + 1 : v);
        this.drawFaceNumber(ctx, pts2D, nrm, label, isWinner);
      }
      if (rawT < 1) requestAnimationFrame(render);
      else {
        // leave the settled frame on screen
      }
    };
    requestAnimationFrame(render);
  }
}
