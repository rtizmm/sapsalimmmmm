// Optimized ASCII Ring & Lilies engines (30fps, DPR 1, GPU-friendly)
window.SCENES = (() => {
  'use strict';

  function createRing(canvas) {
const ctx = canvas && canvas.getContext('2d');
  if (!canvas || !ctx) return { start(){}, freeze(){}, stop(){}, destroy(){} };

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const TAU = Math.PI * 2;
  const RAMP = ' .,:;-=+*#%@';
  const SPARK = '✦+*·';

  let width = 1;
  let height = 1;
  let cols = 90;
  let rows = 58;
  let cellW = 7;
  let cellH = 10;
  let fontSize = 10;
  let offsetX = 0;
  let offsetY = 0;
  let zBuf = new Float32Array(cols * rows);
  let chBuf = new Array(cols * rows);
  let colBuf = new Array(cols * rows);
  const shadeOut = { r: 0, g: 0, b: 0, lum: 0, glint: 0 };

  let time = reduced.matches ? 6.5 : 0;
  let paused = reduced.matches;
  let last = 0;
  let frame = null;

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ease = (t) => {
    const x = clamp(t, 0, 1);
    return x * x * (3 - 2 * x);
  };
  const hash = (n) => {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  };

  // Materials:
  // 0 = Velvet box exterior (midnight sapphire)
  // 1 = Champagne-gold trim along box seams
  // 2 = Plush velvet interior cushion (dark indigo)
  // 3 = 24K champagne-gold ring band & 4 prongs
  // 4 = Brilliant-cut solitaire diamond (icy crystal + aurora fire)
  // 5 = Glowing rose heart inside the open lid
  // 6 = Matte dark velvet lid interior (so the gold ring & diamond pop cleanly)

  const basePoints = [];
  const lidPoints = [];

  function pushFace(target, ox, oy, oz, ux, uy, uz, vx, vy, vz, nx, ny, nz, step, mat, trimEdge) {
    const uLen = Math.hypot(ux, uy, uz);
    const vLen = Math.hypot(vx, vy, vz);
    const nu = Math.max(2, Math.round(uLen / step));
    const nv = Math.max(2, Math.round(vLen / step));
    for (let i = 0; i <= nu; i++) {
      const a = i / nu;
      for (let j = 0; j <= nv; j++) {
        const b = j / nv;
        const isEdge = trimEdge && (i === 0 || i === nu || j === 0 || j === nv);
        target.push({
          x: ox + ux * a + vx * b,
          y: oy + uy * a + vy * b,
          z: oz + uz * a + vz * b,
          nx, ny, nz,
          mat: isEdge ? 1 : mat,
          phase: hash(target.length * 13.7 + i * 3 + j * 7) * TAU
        });
      }
    }
  }

  function addBox(target, x0, y0, z0, x1, y1, z1, step, mat, skipTop, skipBottom) {
    const sx = x1 - x0, sy = y1 - y0, sz = z1 - z0;
    pushFace(target, x0, y0, z1, sx, 0, 0, 0, sy, 0, 0, 0, 1, step, mat, true);
    pushFace(target, x0, y0, z0, sx, 0, 0, 0, sy, 0, 0, 0, -1, step, mat, true);
    pushFace(target, x0, y0, z0, 0, 0, sz, 0, sy, 0, -1, 0, 0, step, mat, true);
    pushFace(target, x1, y0, z0, 0, 0, sz, 0, sy, 0, 1, 0, 0, step, mat, true);
    if (!skipTop) pushFace(target, x0, y1, z0, sx, 0, 0, 0, 0, sz, 0, 1, 0, step, mat, true);
    if (!skipBottom) pushFace(target, x0, y0, z0, sx, 0, 0, 0, 0, sz, 0, -1, 0, step, mat, true);
  }

  function buildGeometry() {
    // 1. Lower velvet ring box
    addBox(basePoints, -0.78, -0.50, -0.70, 0.78, 0.02, 0.70, 0.062, 0, true, false);

    // 2. Plush curved velvet cushion inside the base
    for (let i = 0; i <= 22; i++) {
      const x = -0.68 + (1.36 * i) / 22;
      for (let j = 0; j <= 18; j++) {
        const z = -0.60 + (1.20 * j) / 18;
        const y = -0.02 + 0.08 * Math.sin((Math.PI * Math.abs(z)) / 0.60);
        const ny = 1;
        const nz = ((0.08 * Math.PI) / 0.60) * Math.cos((Math.PI * Math.abs(z)) / 0.60) * (z >= 0 ? -1 : 1);
        const nl = Math.hypot(ny, nz);
        basePoints.push({
          x, y, z,
          nx: 0, ny: ny / nl, nz: nz / nl,
          mat: 2,
          phase: hash(i * 19 + j * 37) * TAU
        });
      }
    }

    // 3. Hinged upper velvet lid (mat 6: koyu mat kadife — altın yüzük net patlar!)
    addBox(lidPoints, -0.78, 0.02, -0.70, 0.78, 0.42, 0.70, 0.066, 6, false, true);

    // Glowing heart motif on the inner lid lining
    for (let i = 0; i < 44; i++) {
      const t = (i / 44) * TAU;
      const hx = (16 * Math.sin(t) ** 3) / 56;
      const hz = (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 56;
      lidPoints.push({
        x: hx,
        y: 0.36,
        z: hz,
        nx: 0, ny: -1, nz: 0,
        mat: 5,
        phase: i * 0.25
      });
    }

    // 4. Prominent 24K Champagne-Gold Ring Band
    const R = 0.39;
    const r = 0.076;
    const cy = 0.28;
    const nu = 90;
    const nv = 16;
    for (let i = 0; i < nu; i++) {
      const u = (i / nu) * TAU;
      const cu = Math.cos(u), su = Math.sin(u);
      for (let j = 0; j < nv; j++) {
        const v = (j / nv) * TAU;
        const cv = Math.cos(v), sv = Math.sin(v);
        basePoints.push({
          x: (R + r * cv) * cu,
          y: cy + (R + r * cv) * su,
          z: r * sv,
          nx: cv * cu,
          ny: cv * su,
          nz: sv,
          mat: 3,
          phase: hash(i * 29 + j * 11) * TAU
        });
      }
    }

    // 5. Four delicate gold prongs cradling the solitaire diamond
    const girdleY = cy + R + 0.17;
    const girdleR = 0.255;
    for (let k = 0; k < 4; k++) {
      const ang = ((k + 0.5) * TAU) / 4;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      for (let s = 0; s <= 14; s++) {
        const f = s / 14;
        const pr = 0.095 + f * (girdleR + 0.024 - 0.095);
        const py = cy + R - 0.02 + f * (girdleY + 0.088 - (cy + R - 0.02));
        for (let a = 0; a < 5; a++) {
          const oa = (a / 5) * TAU;
          basePoints.push({
            x: pr * ca + Math.cos(oa) * 0.02,
            y: py,
            z: pr * sa + Math.sin(oa) * 0.02,
            nx: ca, ny: 0.25, nz: sa,
            mat: 3,
            phase: k * 1.5 + s * 0.3
          });
        }
      }
    }

    // 6. Crisp Brilliant-cut Solitaire Diamond (pavilion + crown + table)
    const tableY = girdleY + 0.105;
    const tableR = 0.155;
    const culetY = cy + R + 0.01;
    const facets = 16;

    function sampleTri(p0, p1, p2, steps, facetId) {
      const ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2];
      const vx = p2[0] - p0[0], vy = p2[1] - p0[1], vz = p2[2] - p0[2];
      let nx = uy * vz - uz * vy;
      let ny = uz * vx - ux * vz;
      let nz = ux * vy - uy * vx;
      const nl = Math.hypot(nx, ny, nz) || 1;
      nx /= nl; ny /= nl; nz /= nl;
      const mx = (p0[0] + p1[0] + p2[0]) / 3;
      const my = (p0[1] + p1[1] + p2[1]) / 3 - girdleY;
      const mz = (p0[2] + p1[2] + p2[2]) / 3;
      if (nx * mx + ny * my + nz * mz < 0) { nx = -nx; ny = -ny; nz = -nz; }

      for (let i = 0; i <= steps; i++) {
        for (let j = 0; j <= steps - i; j++) {
          const a = i / steps;
          const b = j / steps;
          const c = 1 - a - b;
          basePoints.push({
            x: p0[0] * c + p1[0] * a + p2[0] * b,
            y: p0[1] * c + p1[1] * a + p2[1] * b,
            z: p0[2] * c + p1[2] * a + p2[2] * b,
            nx, ny, nz,
            mat: 4,
            phase: facetId * 0.91 + (i + j) * 0.18
          });
        }
      }
    }

    const culet = [0, culetY, 0];
    const tableCenter = [0, tableY, 0];
    for (let i = 0; i < facets; i++) {
      const a0 = (i * TAU) / facets;
      const a1 = ((i + 1) * TAU) / facets;
      const g0 = [girdleR * Math.cos(a0), girdleY, girdleR * Math.sin(a0)];
      const g1 = [girdleR * Math.cos(a1), girdleY, girdleR * Math.sin(a1)];
      const t0 = [tableR * Math.cos(a0), tableY, tableR * Math.sin(a0)];
      const t1 = [tableR * Math.cos(a1), tableY, tableR * Math.sin(a1)];
      sampleTri(g0, g1, culet, 5, i * 3);
      sampleTri(g0, g1, t0, 4, i * 3 + 1);
      sampleTri(g1, t1, t0, 4, i * 3 + 2);
      sampleTri(t0, t1, tableCenter, 4, i * 3 + 3);
    }

    [basePoints, lidPoints].forEach((arr) => {
      arr.forEach((p, idx) => {
        p.sx = (hash(idx * 17.3 + p.mat * 5) - 0.5) * 3.4;
        p.sy = (hash(idx * 31.1 + p.mat * 9) - 0.5) * 3.0;
        p.sz = (hash(idx * 47.9 + p.mat * 13) - 0.5) * 3.4;
      });
    });
  }

  buildGeometry();

  const stars = Array.from({ length: 64 }, (_, i) => ({
    x: hash(i * 19 + 1),
    y: hash(i * 37 + 3),
    r: 0.6 + hash(i * 43 + 9) * 1.25,
    phase: hash(i * 53 + 7) * TAU,
    speed: 1.0 + hash(i * 71 + 9) * 1.4,
    rose: i % 3 === 0
  }));

  // İki yandan hemen ilk saniyeden süzülerek yükselen sıcak dilek fenerleri (yüzük kutusunu örtmez)
  const lanterns = Array.from({ length: 14 }, (_, i) => {
    const leftSide = i % 2 === 0;
    return {
      x: leftSide ? 0.06 + hash(i * 23 + 2) * 0.20 : 0.74 + hash(i * 23 + 2) * 0.20,
      baseY: 0.42 + hash(i * 37 + 4) * 0.76,
      speed: 0.056 + hash(i * 53 + 6) * 0.038,
      sway: 0.012 + hash(i * 67 + 8) * 0.015,
      scale: 0.72 + hash(i * 83 + 1) * 0.66,
      phase: hash(i * 97 + 3) * TAU,
      delay: (i % 4) * 0.18
    };
  });

  function drawLantern(lx, ly, sc, alpha, t, phase) {
    if (alpha <= 0.02) return;
    const w = 13 * sc, h = 17 * sc;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(lx, ly);

    const halo = ctx.createRadialGradient(0, 0, 1, 0, 0, h * 1.9);
    halo.addColorStop(0, 'rgba(251, 224, 188, 0.34)');
    halo.addColorStop(0.5, 'rgba(242, 156, 180, 0.12)');
    halo.addColorStop(1, 'rgba(242, 156, 180, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, h * 1.9, 0, TAU);
    ctx.fill();

    const bodyGrad = ctx.createLinearGradient(0, -h * 0.5, 0, h * 0.5);
    bodyGrad.addColorStop(0, '#f29cb4');
    bodyGrad.addColorStop(0.45, '#f5c78e');
    bodyGrad.addColorStop(1, '#fff6e4');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(-w * 0.42, -h * 0.5);
    ctx.quadraticCurveTo(-w * 0.65, 0, -w * 0.32, h * 0.5);
    ctx.lineTo(w * 0.32, h * 0.5);
    ctx.quadraticCurveTo(w * 0.65, 0, w * 0.42, -h * 0.5);
    ctx.closePath();
    ctx.fill();

    const flick = 0.8 + 0.2 * Math.sin(t * 9 + phase);
    ctx.fillStyle = `rgba(255, 252, 236, ${flick.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(0, h * 0.25, 2.2 * sc, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function shadeColor(mat, diff, spec, phase, t) {
    shadeOut.glint = 0;
    if (mat === 6) {
      // Koyu mat safir-lacivert kapak içi — altın yüzük ve pırlanta maksimum netlikte parlar
      const b = 0.16 + 0.34 * diff;
      shadeOut.r = clamp(Math.round(18 + b * 40), 16, 62);
      shadeOut.g = clamp(Math.round(26 + b * 54), 22, 84);
      shadeOut.b = clamp(Math.round(58 + b * 96), 50, 142);
      shadeOut.lum = clamp(b * 0.45, 0.12, 0.34);
      return shadeOut;
    }
    if (mat === 0) {
      // Gece safiri / kraliyet laciverti kadife kutu dış gövde
      const b = 0.26 + 0.54 * diff + 0.26 * spec;
      shadeOut.r = clamp(Math.round(30 + b * 74), 22, 132);
      shadeOut.g = clamp(Math.round(48 + b * 102), 34, 170);
      shadeOut.b = clamp(Math.round(112 + b * 124), 84, 240);
      shadeOut.lum = clamp(b * 0.85, 0.22, 0.92);
      return shadeOut;
    }
    if (mat === 1) {
      // Parlak şampanya-altın kutu kenar şeridi
      const b = 0.50 + 0.46 * diff + 0.48 * spec;
      shadeOut.r = clamp(Math.round(228 + b * 27), 196, 255);
      shadeOut.g = clamp(Math.round(188 + b * 62), 156, 248);
      shadeOut.b = clamp(Math.round(114 + b * 76), 88, 206);
      shadeOut.lum = clamp(b * 0.95, 0.52, 1);
      return shadeOut;
    }
    if (mat === 2) {
      // Koyu safir-indigo ipek iç yastık
      const b = 0.18 + 0.42 * diff + 0.18 * spec;
      shadeOut.r = clamp(Math.round(20 + b * 48), 16, 86);
      shadeOut.g = clamp(Math.round(28 + b * 62), 22, 108);
      shadeOut.b = clamp(Math.round(68 + b * 96), 54, 178);
      shadeOut.lum = clamp(b * 0.65, 0.16, 0.62);
      return shadeOut;
    }
    if (mat === 3) {
      // Yüksek kontrastlı 24K parlak şampanya altın yüzük halkası ve tırnakları
      const shine = Math.pow(spec, 1.2);
      const b = 0.58 + 0.42 * diff + 0.80 * shine;
      shadeOut.r = 255;
      shadeOut.g = clamp(Math.round(200 + b * 52), 182, 252);
      shadeOut.b = clamp(Math.round(112 + b * 94), 92, 224);
      shadeOut.lum = clamp(b, 0.64, 1);
      return shadeOut;
    }
    if (mat === 5) {
      // Kapağın içinde atan parlak gül-pembe kalp
      const pulse = 0.72 + 0.28 * Math.sin(t * 3.1 + phase);
      shadeOut.r = 255;
      shadeOut.g = Math.round(112 * pulse + 42);
      shadeOut.b = Math.round(168 * pulse + 38);
      shadeOut.lum = 0.99;
      return shadeOut;
    }
    // mat === 4: Keskin aurora pırlanta (buz beyazı + şampanya & gül kıvılcımı)
    const glint = Math.pow(Math.max(0, Math.sin(t * 4.5 + phase * 2.1)), 5);
    const fire = Math.sin(t * 2.8 + phase * 3.0);
    const b = clamp(0.66 + 0.36 * diff + 0.92 * spec + 0.72 * glint, 0.62, 1.45);
    let r = 238 + b * 17;
    let g = 244 + b * 11;
    let bl = 255;
    if (glint > 0.26) {
      if (fire > 0.30) { r = 255; g = 182; bl = 224; }
      else if (fire < -0.30) { r = 166; g = 240; bl = 255; }
      else { r = 255; g = 238; bl = 178; }
    }
    shadeOut.r = clamp(Math.round(r), 200, 255);
    shadeOut.g = clamp(Math.round(g), 208, 255);
    shadeOut.b = clamp(Math.round(bl), 224, 255);
    shadeOut.lum = clamp(b, 0.68, 1);
    shadeOut.glint = glint;
    return shadeOut;
  }

  function render() {
    ctx.clearRect(0, 0, width, height);

    // 1. Sıcak gece gökyüzü halesi
    const cx = width * 0.5, cy = height * 0.47;
    const auraR = Math.min(width, height) * 0.52;
    const aura = ctx.createRadialGradient(cx, cy, 8, cx, cy, auraR);
    aura.addColorStop(0, 'rgba(245, 199, 142, 0.14)');
    aura.addColorStop(0.46, 'rgba(242, 156, 180, 0.07)');
    aura.addColorStop(1, 'rgba(7, 10, 20, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(cx, cy, auraR, 0, TAU);
    ctx.fill();

    // 2. Parlayan arka plan yıldızları
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      const tw = 0.2 + 0.65 * (0.5 + 0.5 * Math.sin(time * s.speed + s.phase));
      ctx.fillStyle = s.rose
        ? `rgba(242, 156, 180, ${(tw * 0.54).toFixed(2)})`
        : `rgba(251, 224, 188, ${(tw * 0.54).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(s.x * width, s.y * height, s.r, 0, TAU);
      ctx.fill();
    }

    // 3. İlk andan itibaren iki yandan gökyüzüne süzülen dilek fenerleri
    for (let i = 0; i < lanterns.length; i++) {
      const l = lanterns[i];
      if (time < l.delay) continue;
      const lt = time - l.delay;
      const yFrac = l.baseY - ((lt * l.speed) % 1.38);
      const wrappedY = yFrac < -0.12 ? yFrac + 1.38 : yFrac;
      const xFrac = l.x + Math.sin(lt * 1.05 + l.phase) * l.sway;
      const fadeEdge = Math.min(1, (wrappedY + 0.05) * 2.6) * Math.min(1, (1.12 - wrappedY) * 2.6);
      const alpha = clamp(fadeEdge * 0.88 * ease(lt / 0.9), 0, 0.9);
      drawLantern(xFrac * width, wrappedY * height, l.scale, alpha, time, l.phase);
    }

    ctx.font = `bold ${fontSize}px Menlo, Consolas, "DejaVu Sans Mono", monospace`;
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';

    const assemble = ease(time / 1.55);
    const wiggle = time > 1.6 && time < 2.1 ? 4 * Math.sin(((time - 1.6) / 0.5) * Math.PI) : 0;
    const swing = 104 * ease((time - 2.0) / 1.75);
    const settle = time > 3.75 ? -4 * Math.sin(clamp((time - 3.75) / 0.6, 0, 1) * Math.PI) : 0;
    const lidAngle = ((wiggle + swing + settle) * Math.PI) / 180;
    const lidCos = Math.cos(lidAngle);
    const lidSin = Math.sin(lidAngle);
    const ringRise = ease((time - 2.85) / 1.2);

    const yawDeg = reduced.matches ? 22 : (26 * Math.sin(time * 0.55 + 0.5) + 5 * Math.sin(time * 0.25));
    const yaw = (yawDeg * Math.PI) / 180;
    const pitch = ((21 - 6 * ease((time - 3.0) / 2.4)) * Math.PI) / 180;
    const zoom = 1.0 + 0.24 * ease((time - 3.0) / 2.6);

    const cyaw = Math.cos(yaw), syaw = Math.sin(yaw);
    const cpitch = Math.cos(pitch), spitch = Math.sin(pitch);

    const l1x = -0.35, l1y = 0.68, l1z = 0.64;
    const l2x = Math.cos(time * 0.9) * 0.62, l2y = 0.52, l2z = 0.58;

    zBuf.fill(-1e9);
    chBuf.fill('');
    const glints = [];

    const camDist = 3.55;
    const unitPx = Math.min(width, height) * 0.76 * zoom;
    const scaleX = unitPx / cellW;
    const scaleY = unitPx / cellH;
    const rampMax = RAMP.length - 1;

    function projectSet(arr, isLid) {
      for (let i = 0; i < arr.length; i++) {
        const p = arr[i];
        let x = p.x;
        let y = p.y;
        let z = p.z;
        let nx = p.nx;
        let ny = p.ny;
        let nz = p.nz;

        if (isLid && lidAngle > 0.0001) {
          const hy = y - 0.02;
          const hz = z + 0.70;
          y = 0.02 + hy * lidCos + hz * lidSin;
          z = -0.70 - hy * lidSin + hz * lidCos;
          const nny = ny * lidCos + nz * lidSin;
          const nnz = -ny * lidSin + nz * lidCos;
          ny = nny;
          nz = nnz;
        }

        if (p.mat === 3 || p.mat === 4) {
          if (ringRise <= 0.001) continue;
          y -= (1 - ringRise) * 1.0;
          if (y < -0.01) continue;
        } else if (assemble < 0.999) {
          const k = 1 - assemble;
          x += p.sx * k;
          y += p.sy * k;
          z += p.sz * k;
        }

        y -= 0.22 * ease((time - 2.0) / 1.9);

        const rx = x * cyaw + z * syaw;
        const rz1 = -x * syaw + z * cyaw;
        const ry = y * cpitch - rz1 * spitch;
        const rz = y * spitch + rz1 * cpitch;

        const rnx = nx * cyaw + nz * syaw;
        const rnz1 = -nx * syaw + nz * cyaw;
        const rny = ny * cpitch - rnz1 * spitch;
        const rnz = ny * spitch + rnz1 * cpitch;

        const depth = camDist - rz;
        if (depth < 0.4) continue;
        const inv = 1 / depth;

        const sx = Math.round(cols * 0.5 + rx * scaleX * inv);
        const sy = Math.round(rows * 0.55 - ry * scaleY * inv);
        if (sx < 0 || sx >= cols || sy < 0 || sy >= rows) continue;

        const idx = sy * cols + sx;
        if (rz <= zBuf[idx]) continue;
        zBuf[idx] = rz;

        const d1 = Math.max(0, rnx * l1x + rny * l1y + rnz * l1z);
        const d2 = Math.max(0, rnx * l2x + rny * l2y + rnz * l2z);
        const diff = clamp(d1 * 0.78 + d2 * 0.45, 0, 1);

        const hx = l1x, hy = l1y, hz = l1z + 1;
        const hl = Math.hypot(hx, hy, hz) || 1;
        const spec = Math.pow(Math.max(0, (rnx * hx + rny * hy + rnz * hz) / hl), p.mat === 4 ? 14 : 6);

        const c = shadeColor(p.mat, diff, spec, p.phase, time);
        const ci = clamp(Math.round(c.lum * rampMax), 1, rampMax);
        chBuf[idx] = p.mat === 5
          ? '♡'
          : (p.mat === 6
            ? (diff > 0.52 ? ':' : '.')
            : (p.mat === 4 && c.glint > 0.65 ? SPARK[i % SPARK.length] : RAMP[ci]));
        colBuf[idx] = `rgb(${c.r},${c.g},${c.b})`;

        if (p.mat === 4 && c.glint > 0.80 && glints.length < 7 && assemble > 0.95 && lidAngle > 0.4) {
          glints.push({ sx, sy, r: c.r, g: c.g, b: c.b });
        }
      }
    }

    projectSet(basePoints, false);
    projectSet(lidPoints, true);

    let prevCol = '';
    for (let y = 0; y < rows; y++) {
      const py = offsetY + y * cellH;
      for (let x = 0; x < cols; x++) {
        const idx = y * cols + x;
        const ch = chBuf[idx];
        if (!ch) continue;
        const col = colBuf[idx];
        if (col !== prevCol) {
          ctx.fillStyle = col;
          prevCol = col;
        }
        ctx.fillText(ch, offsetX + x * cellW, py);
      }
    }

    for (let i = 0; i < glints.length; i++) {
      const g = glints[i];
      const gx = offsetX + g.sx * cellW;
      const gy = offsetY + g.sy * cellH;
      ctx.fillStyle = `rgba(${g.r},${g.g},${g.b},0.94)`;
      ctx.fillText('✦', gx, gy);
      ctx.fillStyle = `rgba(251,224,188,0.62)`;
      ctx.fillText('─', gx - cellW, gy);
      ctx.fillText('─', gx + cellW, gy);
      ctx.fillText('│', gx, gy - cellH);
      ctx.fillText('│', gx, gy + cellH);
    }

    // 4. Yüzük yükseldikten sonra altta zarif "12 ARALIK · N ♡ E" imzası belirir
    const sigAlpha = ease((time - 3.6) / 1.1) * 0.85;
    if (sigAlpha > 0.02) {
      ctx.save();
      ctx.font = `500 ${clamp(Math.round(width * 0.021), 11, 14)}px "DM Sans", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = `rgba(251, 224, 188, ${sigAlpha.toFixed(2)})`;
      ctx.fillText('1 2   A R A L I K   ·   N   ♡   E', width * 0.5, height - 18);
      ctx.restore();
    }
  }

  function tick(now) {
    frame = null;
    if (paused || document.hidden) {
      last = 0;
      return;
    }
    if (last && now - last < 32) {
      frame = requestAnimationFrame(tick);
      return;
    }
    if (last) {
      time += Math.min((now - last) / 1000, 0.06);
    }
    last = now;
    render();
    frame = requestAnimationFrame(tick);
  }

  function sync() {
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
    last = 0;
    
    if (!paused && !document.hidden) {
      frame = requestAnimationFrame(tick);
    }
  }

  function resize() {
    const box = canvas.getBoundingClientRect();
    const dpr = 1;
    width = Math.max(1, box.width);
    height = Math.max(1, box.height);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    fontSize = clamp(Math.floor(Math.min(width / 46, height / 38)), 9, 12);
    ctx.font = `bold ${fontSize}px Menlo, Consolas, "DejaVu Sans Mono", monospace`;
    cellW = ctx.measureText('M').width || fontSize * 0.6;
    cellH = fontSize * 1.02;

    cols = clamp(Math.floor(width / cellW), 48, 86);
    rows = clamp(Math.floor(height / cellH), 34, 54);
    offsetX = (width - cols * cellW) * 0.5;
    offsetY = (height - rows * cellH) * 0.5;
    const totalCells = cols * rows;
    if (zBuf.length !== totalCells) {
      zBuf = new Float32Array(totalCells);
      chBuf = new Array(totalCells);
      colBuf = new Array(totalCells);
    }
    render();
  }

  let active = false;
  const ro = new ResizeObserver(() => { if (active && !paused) resize(); });
  ro.observe(canvas);
  const onVis = () => { if (active) sync(); };
  document.addEventListener('visibilitychange', onVis);

  return {
    start() {
      active = true;
      time = reduced.matches ? 6.5 : 0;
      paused = reduced.matches;
      resize();
      sync();
    },
    freeze() {
      paused = true;
      if (frame !== null) { cancelAnimationFrame(frame); frame = null; }
      last = 0;
    },
    stop() {
      active = false;
      this.freeze();
    },
    destroy() {
      this.stop();
      ro.disconnect();
      document.removeEventListener('visibilitychange', onVis);
    }
  };
  }

  function createLilies(canvas) {
const ctx = canvas && canvas.getContext('2d');
  if (!canvas || !ctx) return { start(){}, freeze(){}, stop(){}, destroy(){} };

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const TAU = Math.PI * 2;
  const RAMP = ' .,:;+*?%#&@';

  const off = document.createElement('canvas');
  const octx = off.getContext('2d', { willReadFrequently: true });

  let width = 1;
  let height = 1;
  let cols = 80;
  let rows = 60;
  let cellW = 6;
  let cellH = 8;
  let fontSize = 8;
  let offsetX = 0;
  let offsetY = 0;
  let jitterBuf = new Float32Array(0);

  let time = reduced.matches ? 9.5 : 0;
  let paused = reduced.matches;
  let last = 0;
  let frame = null;

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const smooth = (e0, e1, x) => {
    const t = clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  };
  const hash = (n) => {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  };

  // Bouquet architecture (normalized square 0..1 space, rendered aspect-true!)
  const stems = [
    { bx: 0.49, by: 0.94, cx: 0.34, cy: 0.66, tx: 0.25, ty: 0.44, growAt: 0.0, bloom: 'lily', bloomAt: 2.5, size: 0.145, rot: -0.35, tilt: 0.88, hue: 0, phase: 0.4 },
    { bx: 0.50, by: 0.94, cx: 0.43, cy: 0.58, tx: 0.38, ty: 0.27, growAt: 0.15, bloom: 'lily', bloomAt: 2.7, size: 0.155, rot: -0.15, tilt: 0.92, hue: 1, phase: 1.2 },
    { bx: 0.50, by: 0.94, cx: 0.51, cy: 0.52, tx: 0.51, ty: 0.20, growAt: 0.1, bloom: 'lily', bloomAt: 2.85, size: 0.152, rot: 0.1, tilt: 0.92, hue: 2, phase: 2.0 },
    { bx: 0.51, by: 0.94, cx: 0.61, cy: 0.56, tx: 0.68, ty: 0.32, growAt: 0.2, bloom: 'lily', bloomAt: 3.0, size: 0.155, rot: 0.38, tilt: 0.90, hue: 0, phase: 2.9 },
    { bx: 0.52, by: 0.94, cx: 0.66, cy: 0.68, tx: 0.76, ty: 0.50, growAt: 0.25, bloom: 'lily', bloomAt: 3.2, size: 0.148, rot: 0.55, tilt: 0.88, hue: 1, phase: 3.7 },
    { bx: 0.49, by: 0.94, cx: 0.47, cy: 0.68, tx: 0.47, ty: 0.47, growAt: 0.18, bloom: 'lily', bloomAt: 3.1, size: 0.165, rot: 0.05, tilt: 0.96, hue: 2, phase: 4.5 },
    { bx: 0.51, by: 0.94, cx: 0.58, cy: 0.72, tx: 0.61, ty: 0.56, growAt: 0.3, bloom: 'lily', bloomAt: 3.4, size: 0.145, rot: 0.28, tilt: 0.92, hue: 0, phase: 5.2 },
    { bx: 0.48, by: 0.94, cx: 0.38, cy: 0.75, tx: 0.34, ty: 0.60, growAt: 0.32, bloom: 'lily', bloomAt: 3.55, size: 0.138, rot: -0.42, tilt: 0.90, hue: 1, phase: 0.9 },

    { bx: 0.50, by: 0.94, cx: 0.45, cy: 0.48, tx: 0.43, ty: 0.14, growAt: 0.35, bloom: 'bud', bloomAt: 2.3, size: 0.055, rot: -0.25, tilt: 1, hue: 0, phase: 1.7 },
    { bx: 0.51, by: 0.94, cx: 0.57, cy: 0.48, tx: 0.61, ty: 0.17, growAt: 0.4, bloom: 'bud', bloomAt: 2.4, size: 0.058, rot: 0.32, tilt: 1, hue: 1, phase: 2.5 },
    { bx: 0.48, by: 0.94, cx: 0.32, cy: 0.60, tx: 0.22, ty: 0.33, growAt: 0.42, bloom: 'bud', bloomAt: 2.6, size: 0.052, rot: -0.58, tilt: 1, hue: 2, phase: 3.3 },
    { bx: 0.52, by: 0.94, cx: 0.70, cy: 0.60, tx: 0.80, ty: 0.39, growAt: 0.45, bloom: 'bud', bloomAt: 2.7, size: 0.054, rot: 0.62, tilt: 1, hue: 0, phase: 4.1 },
    { bx: 0.50, by: 0.94, cx: 0.54, cy: 0.62, tx: 0.56, ty: 0.36, growAt: 0.28, bloom: 'bud', bloomAt: 2.5, size: 0.05, rot: 0.18, tilt: 1, hue: 1, phase: 5.0 }
  ];

  const leaves = [];
  stems.forEach((s, si) => {
    const count = s.bloom === 'lily' ? 4 : 2;
    for (let i = 0; i < count; i++) {
      const u = 0.36 + (i / count) * 0.44 + hash(si * 13 + i) * 0.06;
      const side = (si + i) % 2 === 0 ? 1 : -1;
      leaves.push({
        stem: s,
        u: clamp(u, 0.18, 0.82),
        side,
        len: 0.12 + hash(si * 31 + i * 7) * 0.09,
        wid: 0.022 + hash(si * 19 + i * 5) * 0.014,
        angleOff: side * (0.45 + hash(si * 23 + i * 11) * 0.55),
        growAt: s.growAt + u * 1.15,
        shade: hash(si * 7 + i * 3)
      });
    }
  });

  const motes = Array.from({ length: 28 }, (_, i) => ({
    x: 0.12 + hash(i * 17 + 1) * 0.76,
    y: 0.10 + hash(i * 29 + 3) * 0.74,
    phase: hash(i * 41 + 7) * TAU,
    speed: 0.6 + hash(i * 53 + 9) * 0.9
  }));

  function quadPoint(s, u, sway) {
    const inv = 1 - u;
    return {
      x: inv * inv * s.bx + 2 * inv * u * (s.cx + sway * 0.4) + u * u * (s.tx + sway),
      y: inv * inv * s.by + 2 * inv * u * s.cy + u * u * (s.ty + Math.abs(sway) * 0.15)
    };
  }

  function quadTangent(s, u, sway) {
    const dx = 2 * (1 - u) * ((s.cx + sway * 0.4) - s.bx) + 2 * u * ((s.tx + sway) - (s.cx + sway * 0.4));
    const dy = 2 * (1 - u) * (s.cy - s.by) + 2 * u * ((s.ty + Math.abs(sway) * 0.15) - s.cy);
    return Math.atan2(dy, dx);
  }

  function drawStem(s, progress, sway, S) {
    if (progress <= 0.01) return;
    const steps = 18;
    octx.lineCap = 'round';
    octx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const p = quadPoint(s, (i / steps) * progress, sway);
      if (i === 0) octx.moveTo(p.x * S, p.y * S);
      else octx.lineTo(p.x * S, p.y * S);
    }
    const grad = octx.createLinearGradient(s.bx * S, s.by * S, (s.tx + sway) * S, s.ty * S);
    grad.addColorStop(0, '#2e5d1e');
    grad.addColorStop(0.55, '#599b2e');
    grad.addColorStop(1, '#8fd149');
    octx.strokeStyle = grad;
    octx.lineWidth = Math.max(1.2, S * 0.015);
    octx.stroke();
  }

  function drawLeaf(lf, grow, sway, S) {
    if (grow <= 0.02) return;
    const p = quadPoint(lf.stem, lf.u, sway);
    const tang = quadTangent(lf.stem, lf.u, sway);
    const ang = tang + lf.angleOff;
    const len = lf.len * grow * S;
    const wid = lf.wid * grow * S;

    octx.save();
    octx.translate(p.x * S, p.y * S);
    octx.rotate(ang);

    const g = octx.createLinearGradient(0, 0, len, 0);
    if (lf.shade > 0.5) {
      g.addColorStop(0, '#3a6e22');
      g.addColorStop(0.5, '#6eb634');
      g.addColorStop(1, '#a7e457');
    } else {
      g.addColorStop(0, '#2a5519');
      g.addColorStop(0.5, '#55962a');
      g.addColorStop(1, '#87cc42');
    }

    octx.fillStyle = g;
    octx.beginPath();
    octx.moveTo(0, 0);
    octx.quadraticCurveTo(len * 0.45, -wid, len, 0);
    octx.quadraticCurveTo(len * 0.45, wid, 0, 0);
    octx.fill();
    octx.restore();
  }

  function drawBud(x, y, size, rot, openAmt, S) {
    if (openAmt <= 0.02) return;
    const r = size * openAmt * S;
    octx.save();
    octx.translate(x, y);
    octx.rotate(rot);

    const g = octx.createLinearGradient(0, r * 0.4, 0, -r * 1.1);
    g.addColorStop(0, '#88c448');
    g.addColorStop(0.45, '#f2d9da');
    g.addColorStop(1, '#f489b4');

    octx.fillStyle = g;
    octx.beginPath();
    octx.moveTo(0, r * 0.3);
    octx.bezierCurveTo(-r * 0.52, -r * 0.1, -r * 0.35, -r * 0.9, 0, -r * 1.15);
    octx.bezierCurveTo(r * 0.35, -r * 0.9, r * 0.52, -r * 0.1, 0, r * 0.3);
    octx.fill();
    octx.restore();
  }

  function drawLily(x, y, size, rot, tilt, hueShift, openAmt, S) {
    if (openAmt <= 0.01) return;

    if (openAmt < 0.25) {
      drawBud(x, y, size * 0.6, rot, openAmt / 0.25, S);
      return;
    }

    const bloom = smooth(0.18, 1.0, openAmt);
    const R = size * (0.4 + 0.6 * bloom) * S;

    octx.save();
    octx.translate(x, y);
    octx.rotate(rot);
    octx.scale(1, tilt);

    const glow = octx.createRadialGradient(0, 0, R * 0.1, 0, 0, R * 1.15);
    glow.addColorStop(0, 'rgba(255, 130, 180, 0.28)');
    glow.addColorStop(1, 'rgba(255, 130, 180, 0)');
    octx.fillStyle = glow;
    octx.beginPath();
    octx.arc(0, 0, R * 1.15, 0, TAU);
    octx.fill();

    const palettes = [
      { deep: '#b81f62', mid: '#f265a0', edge: '#ffe6f0' },
      { deep: '#c72a6e', mid: '#ff7fb5', edge: '#fff0f6' },
      { deep: '#a81c58', mid: '#ea5996', edge: '#ffdbe9' }
    ];
    const pal = palettes[hueShift % palettes.length];

    for (let layer = 0; layer < 2; layer++) {
      const layerScale = layer === 0 ? 0.96 : 1.02;
      const offset = layer === 0 ? Math.PI / 6 : Math.PI / 6 + Math.PI / 3;

      for (let i = 0; i < 3; i++) {
        const ang = offset + (i * TAU) / 3;
        const pLen = R * layerScale * (0.72 + 0.28 * bloom);
        const pWid = R * (0.30 + 0.12 * bloom);

        octx.save();
        octx.rotate(ang);

        const grad = octx.createLinearGradient(0, 0, pLen, 0);
        grad.addColorStop(0, layer === 0 ? '#8c174a' : pal.deep);
        grad.addColorStop(0.28, pal.mid);
        grad.addColorStop(0.75, '#ffa6ca');
        grad.addColorStop(1, pal.edge);

        octx.fillStyle = grad;
        octx.beginPath();
        octx.moveTo(0, 0);
        octx.bezierCurveTo(pLen * 0.32, -pWid, pLen * 0.78, -pWid * 0.55, pLen, 0);
        octx.bezierCurveTo(pLen * 0.78, pWid * 0.55, pLen * 0.32, pWid, 0, 0);
        octx.fill();

        octx.strokeStyle = 'rgba(255, 225, 240, 0.58)';
        octx.lineWidth = Math.max(0.7, R * 0.055);
        octx.beginPath();
        octx.moveTo(pLen * 0.12, 0);
        octx.lineTo(pLen * 0.85, 0);
        octx.stroke();

        if (bloom > 0.45) {
          octx.fillStyle = '#750d39';
          for (let d = 0; d < 4; d++) {
            const dx = pLen * (0.22 + d * 0.11);
            const dy = (d % 2 === 0 ? 1 : -1) * pWid * 0.16;
            octx.beginPath();
            octx.arc(dx, dy, Math.max(0.55, R * 0.045), 0, TAU);
            octx.fill();
          }
        }
        octx.restore();
      }
    }

    if (bloom > 0.35) {
      const stScale = smooth(0.35, 0.9, bloom);
      octx.fillStyle = '#d5f296';
      octx.beginPath();
      octx.arc(0, 0, Math.max(0.9, R * 0.11 * stScale), 0, TAU);
      octx.fill();

      for (let i = 0; i < 6; i++) {
        const a = (i * TAU) / 6 + 0.25;
        const sl = R * 0.42 * stScale;
        const sx = Math.cos(a) * sl;
        const sy = Math.sin(a) * sl;

        octx.strokeStyle = '#f5f0c8';
        octx.lineWidth = Math.max(0.6, R * 0.04);
        octx.beginPath();
        octx.moveTo(0, 0);
        octx.lineTo(sx, sy);
        octx.stroke();

        octx.fillStyle = '#d97b29';
        octx.beginPath();
        octx.ellipse(sx, sy, Math.max(0.9, R * 0.085), Math.max(0.6, R * 0.045), a + 0.8, 0, TAU);
        octx.fill();
      }
    }

    octx.restore();
  }

  function drawBee(t, S) {
    // Appears right after blooms open (~4.6s) and orbits clearly around the upper perimeter
    const appear = smooth(4.5, 5.4, t);
    if (appear <= 0.01) return;

    const bt = t - 4.5;
    const bx = (0.50 + Math.cos(bt * 0.72) * 0.36 + Math.sin(bt * 1.45) * 0.05) * S;
    const by = (0.28 + Math.sin(bt * 0.72) * 0.16 - Math.cos(bt * 1.3) * 0.05) * S;
    const vx = -Math.sin(bt * 0.72) * 0.36 * 0.72 + Math.cos(bt * 1.45) * 0.05 * 1.45;
    const facing = vx >= 0 ? 1 : -1;

    const r = Math.max(2.6, S * 0.046) * appear;
    const flap = Math.sin(t * 36) * 0.38;

    octx.save();
    octx.translate(bx, by);
    octx.scale(facing, 1);

    // Bright translucent fluttering wings
    octx.fillStyle = 'rgba(245, 250, 255, 0.94)';
    octx.save();
    octx.translate(-r * 0.12, -r * 0.72);
    octx.rotate(-0.45 + flap);
    octx.beginPath();
    octx.ellipse(0, 0, r * 0.82, r * 0.40, 0, 0, TAU);
    octx.fill();
    octx.restore();

    octx.save();
    octx.translate(r * 0.25, -r * 0.62);
    octx.rotate(0.25 - flap);
    octx.beginPath();
    octx.ellipse(0, 0, r * 0.68, r * 0.34, 0, 0, TAU);
    octx.fill();
    octx.restore();

    // Vivid golden-yellow striped body
    octx.fillStyle = '#ffe047';
    octx.beginPath();
    octx.ellipse(0, 0, r * 1.05, r * 0.62, 0, 0, TAU);
    octx.fill();

    octx.fillStyle = '#1e140f';
    octx.fillRect(-r * 0.48, -r * 0.56, r * 0.28, r * 1.12);
    octx.fillRect(r * 0.06, -r * 0.56, r * 0.28, r * 1.12);

    octx.fillStyle = '#241811';
    octx.beginPath();
    octx.arc(r * 0.92, -r * 0.04, r * 0.38, 0, TAU);
    octx.fill();

    octx.restore();
  }

  function drawWrapBack(amt, S) {
    if (amt <= 0.01) return;
    octx.save();
    octx.globalAlpha = amt;
    octx.translate(0.5 * S, 0.75 * S);
    octx.scale(0.35 + 0.65 * amt, 0.25 + 0.75 * amt);
    octx.translate(-0.5 * S, -0.75 * S);

    // Kâğıt buket arkası: dış kenarları sıcak şampanya, içi koyu gölge (çiçekler net parlasın)
    const bg = octx.createRadialGradient(0.50 * S, 0.42 * S, 0.08 * S, 0.50 * S, 0.45 * S, 0.42 * S);
    bg.addColorStop(0, 'rgba(32, 18, 28, 0.35)');
    bg.addColorStop(0.58, 'rgba(92, 66, 62, 0.52)');
    bg.addColorStop(0.84, '#c7a48e');
    bg.addColorStop(1, '#f2d9c2');
    octx.fillStyle = bg;

    octx.beginPath();
    octx.moveTo(0.42 * S, 0.75 * S);
    octx.lineTo(0.11 * S, 0.40 * S);
    octx.quadraticCurveTo(0.16 * S, 0.20 * S, 0.36 * S, 0.18 * S);
    octx.quadraticCurveTo(0.50 * S, 0.10 * S, 0.64 * S, 0.18 * S);
    octx.quadraticCurveTo(0.84 * S, 0.20 * S, 0.89 * S, 0.40 * S);
    octx.lineTo(0.58 * S, 0.75 * S);
    octx.closePath();
    octx.fill();

    // Belirgin kâğıt üst kenarı
    octx.strokeStyle = '#fae4cf';
    octx.lineWidth = Math.max(1.3, S * 0.016);
    octx.stroke();
    octx.restore();
  }

  function drawWrapFront(amt, S) {
    if (amt <= 0.01) return;
    octx.save();
    octx.globalAlpha = amt;
    octx.translate(0.5 * S, 0.75 * S);
    octx.scale(0.35 + 0.65 * amt, 0.25 + 0.75 * amt);
    octx.translate(-0.5 * S, -0.75 * S);

    // Alt sap tutacağı (kurdele altı daralan etek)
    const skirtG = octx.createLinearGradient(0.38 * S, 0.76 * S, 0.62 * S, 0.96 * S);
    skirtG.addColorStop(0, '#c29b82');
    skirtG.addColorStop(0.5, '#f0d7c0');
    skirtG.addColorStop(1, '#a67f6a');
    octx.fillStyle = skirtG;
    octx.beginPath();
    octx.moveTo(0.43 * S, 0.75 * S);
    octx.lineTo(0.57 * S, 0.75 * S);
    octx.lineTo(0.60 * S, 0.94 * S);
    octx.quadraticCurveTo(0.50 * S, 0.97 * S, 0.40 * S, 0.94 * S);
    octx.closePath();
    octx.fill();

    // Sol ön çapraz kâğıt kanadı
    const leftG = octx.createLinearGradient(0.16 * S, 0.50 * S, 0.55 * S, 0.76 * S);
    leftG.addColorStop(0, '#e8cbb2');
    leftG.addColorStop(0.6, '#c7a089');
    leftG.addColorStop(1, '#8c695b');
    octx.fillStyle = leftG;
    octx.beginPath();
    octx.moveTo(0.16 * S, 0.50 * S);
    octx.lineTo(0.57 * S, 0.75 * S);
    octx.lineTo(0.42 * S, 0.76 * S);
    octx.closePath();
    octx.fill();

    // Sağ ön çapraz kâğıt kanadı (net V katlama)
    const rightG = octx.createLinearGradient(0.84 * S, 0.50 * S, 0.42 * S, 0.76 * S);
    rightG.addColorStop(0, '#fae4cf');
    rightG.addColorStop(0.55, '#debca3');
    rightG.addColorStop(1, '#a37c6b');
    octx.fillStyle = rightG;
    octx.beginPath();
    octx.moveTo(0.84 * S, 0.50 * S);
    octx.lineTo(0.42 * S, 0.76 * S);
    octx.lineTo(0.58 * S, 0.76 * S);
    octx.closePath();
    octx.fill();

    // Katlanma çizgisi gölgesi + parlak üst şerit
    octx.strokeStyle = '#3b242c';
    octx.lineWidth = Math.max(1.2, S * 0.014);
    octx.beginPath();
    octx.moveTo(0.84 * S, 0.50 * S);
    octx.lineTo(0.42 * S, 0.76 * S);
    octx.stroke();

    octx.strokeStyle = '#fff1e2';
    octx.lineWidth = Math.max(1.0, S * 0.011);
    octx.beginPath();
    octx.moveTo(0.16 * S, 0.50 * S);
    octx.lineTo(0.55 * S, 0.74 * S);
    octx.stroke();

    octx.restore();
  }

  function drawRibbon(amt, t, S) {
    if (amt <= 0.01) return;
    const flutter = reduced.matches ? 0 : Math.sin(t * 1.5) * 0.014;
    octx.save();
    octx.globalAlpha = amt;
    octx.translate(0.50 * S, 0.75 * S);
    octx.scale(0.4 + 0.6 * amt, 0.4 + 0.6 * amt);

    // Koyu gölge altlığı (kurdele kâğıttan kesin ayrılsın)
    octx.fillStyle = '#2a0d1c';
    octx.beginPath();
    octx.ellipse(0, 0.005 * S, 0.13 * S, 0.042 * S, 0, 0, TAU);
    octx.fill();

    // Dışa doğru açılan iki uzun saten kurdele kuyruğu
    octx.strokeStyle = '#ff3d7f';
    octx.lineCap = 'round';
    octx.lineWidth = Math.max(2.2, S * 0.032);
    octx.beginPath();
    octx.moveTo(-0.02 * S, 0.01 * S);
    octx.quadraticCurveTo((-0.14 + flutter) * S, 0.09 * S, (-0.18 + flutter * 1.5) * S, 0.19 * S);
    octx.stroke();

    octx.beginPath();
    octx.moveTo(0.02 * S, 0.01 * S);
    octx.quadraticCurveTo((0.14 + flutter) * S, 0.09 * S, (0.18 + flutter * 1.5) * S, 0.19 * S);
    octx.stroke();

    // Bel bandı (eski Safari uyumlu güvenli yuvarlatılmış dikdörtgen)
    octx.fillStyle = '#ff5490';
    octx.beginPath();
    if (octx.roundRect) {
      octx.roundRect(-0.095 * S, -0.026 * S, 0.19 * S, 0.052 * S, 0.02 * S);
    } else {
      octx.rect(-0.095 * S, -0.026 * S, 0.19 * S, 0.052 * S);
    }
    octx.fill();

    // Geniş, belirgin sol & sağ fiyonk kanatları (belden dışarı taşar)
    octx.fillStyle = '#ff4788';
    octx.beginPath();
    octx.moveTo(0, 0);
    octx.bezierCurveTo(-0.07 * S, -0.095 * S, -0.22 * S, -0.065 * S, -0.20 * S, 0.015 * S);
    octx.bezierCurveTo(-0.18 * S, 0.08 * S, -0.055 * S, 0.05 * S, 0, 0.01 * S);
    octx.fill();

    octx.beginPath();
    octx.moveTo(0, 0);
    octx.bezierCurveTo(0.07 * S, -0.095 * S, 0.22 * S, -0.065 * S, 0.20 * S, 0.015 * S);
    octx.bezierCurveTo(0.18 * S, 0.08 * S, 0.055 * S, 0.05 * S, 0, 0.01 * S);
    octx.fill();

    // Parlak saten iç vurgusu & düğüm
    octx.fillStyle = '#ffd1e3';
    octx.beginPath();
    octx.arc(0, 0, Math.max(2.0, S * 0.032), 0, TAU);
    octx.fill();

    octx.restore();
  }

  function render() {
    octx.clearRect(0, 0, cols, rows);

    // Aspect-compensated transform so normalized 0..1 square renders perfectly round on monospace cells!
    const S = rows;
    const aspectX = cellH / cellW; // >1 since chars are taller than wide
    const oxOff = (cols - S * aspectX) * 0.5;

    octx.save();
    octx.translate(oxOff, 0);
    octx.scale(aspectX, 1);

    const swayAmp = reduced.matches ? 0 : 0.014;
    // 1) Önce buket kâğıdı ve kurdele yumuşakça oluşur, sonra saplar & çiçekler içinden yükselir
    const wrapAmt = smooth(0.05, 1.45, time);
    const ribAmt = smooth(0.85, 1.85, time);
    const flowerT = Math.max(0, time - 1.25);

    drawWrapBack(wrapAmt, S);

    for (const s of stems) {
      const grow = smooth(s.growAt, s.growAt + 1.8, flowerT);
      const sway = Math.sin(time * 1.05 + s.phase) * swayAmp * grow;
      drawStem(s, grow, sway, S);
    }

    for (const lf of leaves) {
      const stemGrow = smooth(lf.stem.growAt, lf.stem.growAt + 1.8, flowerT);
      if (stemGrow < lf.u) continue;
      const leafGrow = smooth(lf.growAt, lf.growAt + 1.1, flowerT);
      const sway = Math.sin(time * 1.05 + lf.stem.phase) * swayAmp * stemGrow;
      drawLeaf(lf, leafGrow, sway, S);
    }

    drawWrapFront(wrapAmt, S);
    drawRibbon(ribAmt, time, S);

    for (const s of stems) {
      if (s.bloom !== 'bud') continue;
      const stemGrow = smooth(s.growAt, s.growAt + 1.8, flowerT);
      if (stemGrow < 0.85) continue;
      const openAmt = smooth(s.bloomAt, s.bloomAt + 1.2, flowerT);
      const sway = Math.sin(time * 1.05 + s.phase) * swayAmp * stemGrow;
      const tip = quadPoint(s, 1, sway);
      drawBud(tip.x * S, tip.y * S, s.size, s.rot + sway * 3, openAmt, S);
    }

    for (const s of stems) {
      if (s.bloom !== 'lily') continue;
      const stemGrow = smooth(s.growAt, s.growAt + 1.8, flowerT);
      if (stemGrow < 0.82) continue;
      const openAmt = smooth(s.bloomAt, s.bloomAt + 2.0, flowerT);
      const sway = Math.sin(time * 1.05 + s.phase) * swayAmp * stemGrow;
      const tip = quadPoint(s, 1, sway);
      drawLily(tip.x * S, tip.y * S, s.size, s.rot + sway * 2.5, s.tilt, s.hue, openAmt, S);
    }

    drawBee(flowerT, S);
    octx.restore();

    const data = octx.getImageData(0, 0, cols, rows).data;
    ctx.clearRect(0, 0, width, height);
    ctx.font = `bold ${fontSize}px Menlo, Consolas, "DejaVu Sans Mono", monospace`;
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';

    const rampMax = RAMP.length - 1;
    let prevStyle = '';
    for (let y = 0; y < rows; y++) {
      const py = offsetY + y * cellH;
      const rowOff = y * cols;
      for (let x = 0; x < cols; x++) {
        const cIdx = rowOff + x;
        const idx = cIdx * 4;
        const a = data[idx + 3];
        if (a < 22) continue;

        const r = data[idx];
        const g = data[idx + 1];
        const b = data[idx + 2];
        const lum = ((0.299 * r + 0.587 * g + 0.114 * b) / 255) * (a / 255);
        const ci = clamp(Math.round((lum + jitterBuf[cIdx]) * rampMax), 1, rampMax);

        const br = Math.min(255, Math.round(r * 1.12 + 10));
        const bg = Math.min(255, Math.round(g * 1.12 + 10));
        const bb = Math.min(255, Math.round(b * 1.12 + 10));

        const style = `rgb(${br},${bg},${bb})`;
        if (style !== prevStyle) {
          ctx.fillStyle = style;
          prevStyle = style;
        }
        ctx.fillText(RAMP[ci], offsetX + x * cellW, py);
      }
    }

    if (time > 2.0) {
      const moteAlpha = smooth(2.0, 3.8, time);
      for (let i = 0; i < motes.length; i++) {
        const m = motes[i];
        const tw = (Math.sin(time * m.speed * 2 + m.phase) + 1) * 0.5;
        if (tw < 0.32) continue;
        const mx = offsetX + (m.x + Math.sin(time * 0.4 + m.phase) * 0.02) * cols * cellW;
        const my = offsetY + (m.y + Math.cos(time * 0.35 + m.phase) * 0.02) * rows * cellH;
        ctx.fillStyle = i % 3 === 0
          ? `rgba(255, 210, 232, ${(tw * 0.68 * moteAlpha).toFixed(2)})`
          : `rgba(218, 245, 162, ${(tw * 0.52 * moteAlpha).toFixed(2)})`;
        ctx.fillText(tw > 0.78 ? '*' : '·', mx, my);
      }
    }
  }

  function tick(now) {
    frame = null;
    if (paused || document.hidden) {
      last = 0;
      return;
    }
    if (last && now - last < 32) {
      frame = requestAnimationFrame(tick);
      return;
    }
    if (last) {
      time += Math.min((now - last) / 1000, 0.06);
    }
    last = now;
    render();
    frame = requestAnimationFrame(tick);
  }

  function sync() {
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
    last = 0;
    
    if (!paused && !document.hidden) {
      frame = requestAnimationFrame(tick);
    }
  }

  function resize() {
    const box = canvas.getBoundingClientRect();
    const dpr = 1;
    width = Math.max(1, box.width);
    height = Math.max(1, box.height);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    fontSize = clamp(Math.floor(Math.min(width / 56, height / 46)), 9, 12);
    ctx.font = `bold ${fontSize}px Menlo, Consolas, "DejaVu Sans Mono", monospace`;
    cellW = ctx.measureText('M').width || fontSize * 0.6;
    cellH = fontSize;

    cols = clamp(Math.floor(width / cellW), 44, 84);
    rows = clamp(Math.floor(height / cellH), 36, 56);
    offsetX = (width - cols * cellW) * 0.5;
    offsetY = (height - rows * cellH) * 0.5;

    off.width = cols;
    off.height = rows;
    jitterBuf = new Float32Array(cols * rows);
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        jitterBuf[y * cols + x] = (hash(x * 37 + y * 91) - 0.5) * 0.12;
      }
    }
    render();
  }

  let active = false;
  const ro = new ResizeObserver(() => { if (active && !paused) resize(); });
  ro.observe(canvas);
  const onVis = () => { if (active) sync(); };
  document.addEventListener('visibilitychange', onVis);

  return {
    start() {
      active = true;
      time = reduced.matches ? 9.5 : 0;
      paused = reduced.matches;
      resize();
      sync();
    },
    freeze() {
      paused = true;
      if (frame !== null) { cancelAnimationFrame(frame); frame = null; }
      last = 0;
    },
    stop() {
      active = false;
      this.freeze();
    },
    destroy() {
      this.stop();
      ro.disconnect();
      document.removeEventListener('visibilitychange', onVis);
    }
  };
  }

  return { createRing, createLilies };
})();
