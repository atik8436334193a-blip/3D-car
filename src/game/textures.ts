import * as THREE from 'three';

export interface ProceduralTexturePack {
  asphaltMap: THREE.CanvasTexture;
  asphaltRoughness: THREE.CanvasTexture;
  asphaltBump: THREE.CanvasTexture;
  asphaltNormal: THREE.CanvasTexture;
  highwayMap: THREE.CanvasTexture;
  circuitMap: THREE.CanvasTexture;
  curbMap: THREE.CanvasTexture;
  runwayMap: THREE.CanvasTexture;
  skyscraperMaps: THREE.CanvasTexture[];
  skyscraperEmissive: THREE.CanvasTexture[];
  concreteMap: THREE.CanvasTexture;
  grassMap: THREE.CanvasTexture;
  sandMap: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  glowSprite: THREE.CanvasTexture;
  garageFloorMap: THREE.CanvasTexture;
  carbonBump: THREE.CanvasTexture;
  leatherMap: THREE.CanvasTexture;
  leatherRoughness: THREE.CanvasTexture;
  leatherBump: THREE.CanvasTexture;
  tireNormal: THREE.CanvasTexture;
  palmFrondMap: THREE.CanvasTexture;
  palmFrondAlpha: THREE.CanvasTexture;
  miamiIblEquirect: THREE.CanvasTexture;
  sunbeamAlpha: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function configureTex(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTexturePack {
  const aniso = Math.min(Math.max(maxAnisotropy, 1), 8);
  const all: THREE.Texture[] = [];
  const track = <T extends THREE.Texture>(t: T): T => {
    all.push(t);
    return t;
  };

  // 1. Asphalt Road Albedo
  const [asphC, asphCtx] = makeCanvas(512, 512);
  const randA = seededRand(42);
  asphCtx.fillStyle = '#1b1f27';
  asphCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 16000; i++) {
    const x = randA() * 512;
    const y = randA() * 512;
    const v = 22 + Math.floor(randA() * 24);
    asphCtx.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
    asphCtx.fillRect(x, y, 2, 2);
  }
  // Subtle tire wear bands
  asphCtx.fillStyle = 'rgba(10, 12, 16, 0.28)';
  asphCtx.fillRect(92, 0, 62, 512);
  asphCtx.fillRect(358, 0, 62, 512);
  // Crisp shoulder lines
  asphCtx.fillStyle = 'rgba(226, 232, 240, 0.72)';
  asphCtx.fillRect(22, 0, 10, 512);
  asphCtx.fillRect(480, 0, 10, 512);
  // Center dashed line
  asphCtx.fillStyle = '#38bdf8';
  for (let y = 16; y < 512; y += 96) {
    asphCtx.fillRect(250, y, 12, 52);
  }
  const asphaltMap = track(configureTex(asphC, true, aniso, 1, 1));

  // 2. Asphalt Roughness
  const [asphRC, asphRCtx] = makeCanvas(256, 256);
  const randR = seededRand(101);
  asphRCtx.fillStyle = '#a8a8a8';
  asphRCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 6000; i++) {
    const v = 130 + Math.floor(randR() * 80);
    asphRCtx.fillStyle = `rgb(${v},${v},${v})`;
    asphRCtx.fillRect(randR() * 256, randR() * 256, 3, 3);
  }
  // Slightly smoother tire tracks
  asphRCtx.fillStyle = 'rgba(80, 80, 80, 0.5)';
  asphRCtx.fillRect(46, 0, 32, 256);
  asphRCtx.fillRect(178, 0, 32, 256);
  const asphaltRoughness = track(configureTex(asphRC, false, aniso, 1, 1));

  // 3. Asphalt Bump
  const [asphBC, asphBCtx] = makeCanvas(256, 256);
  const randB = seededRand(77);
  asphBCtx.fillStyle = '#808080';
  asphBCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 9000; i++) {
    const v = 90 + Math.floor(randB() * 90);
    asphBCtx.fillStyle = `rgb(${v},${v},${v})`;
    asphBCtx.fillRect(randB() * 256, randB() * 256, 2, 2);
  }
  const asphaltBump = track(configureTex(asphBC, false, aniso, 1, 1));

  // 4. Highway 4-lane texture with glowing cyan shoulders
  const [hwyC, hwyCtx] = makeCanvas(512, 512);
  hwyCtx.drawImage(asphC, 0, 0);
  hwyCtx.fillStyle = '#181d25';
  hwyCtx.fillRect(240, 0, 32, 512);
  // Amber center median lines
  hwyCtx.fillStyle = '#f59e0b';
  hwyCtx.fillRect(236, 0, 6, 512);
  hwyCtx.fillRect(270, 0, 6, 512);
  // Lane dashes
  hwyCtx.fillStyle = 'rgba(241, 245, 249, 0.78)';
  for (let y = 12; y < 512; y += 84) {
    hwyCtx.fillRect(126, y, 7, 44);
    hwyCtx.fillRect(380, y, 7, 44);
  }
  // Futuristic glowing edge strips
  hwyCtx.fillStyle = '#22d3ee';
  hwyCtx.fillRect(14, 0, 8, 512);
  hwyCtx.fillRect(490, 0, 8, 512);
  const highwayMap = track(configureTex(hwyC, true, aniso, 1, 1));

  // 5. Circuit track texture
  const [cirC, cirCtx] = makeCanvas(512, 512);
  cirCtx.fillStyle = '#191d24';
  cirCtx.fillRect(0, 0, 512, 512);
  const randC = seededRand(555);
  for (let i = 0; i < 12000; i++) {
    const v = 22 + Math.floor(randC() * 20);
    cirCtx.fillStyle = `rgb(${v},${v},${v + 4})`;
    cirCtx.fillRect(randC() * 512, randC() * 512, 2, 2);
  }
  cirCtx.fillStyle = 'rgba(248, 250, 252, 0.85)';
  cirCtx.fillRect(28, 0, 10, 512);
  cirCtx.fillRect(474, 0, 10, 512);
  for (let y = 0; y < 512; y += 64) {
    cirCtx.fillStyle = (y / 64) % 2 === 0 ? '#ef4444' : '#f8fafc';
    cirCtx.fillRect(0, y, 26, 64);
    cirCtx.fillRect(486, y, 26, 64);
  }
  const circuitMap = track(configureTex(cirC, true, aniso, 1, 1));

  // 6. Curb texture
  const [curbC, curbCtx] = makeCanvas(128, 256);
  for (let y = 0; y < 256; y += 64) {
    curbCtx.fillStyle = (y / 64) % 2 === 0 ? '#dc2626' : '#f1f5f9';
    curbCtx.fillRect(0, y, 128, 64);
  }
  const curbMap = track(configureTex(curbC, true, aniso, 1, 1));

  // 7. Airport runway texture
  const [rwyC, rwyCtx] = makeCanvas(512, 512);
  rwyCtx.fillStyle = '#202630';
  rwyCtx.fillRect(0, 0, 512, 512);
  const randRw = seededRand(88);
  for (let i = 0; i < 8000; i++) {
    const v = 30 + Math.floor(randRw() * 20);
    rwyCtx.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
    rwyCtx.fillRect(randRw() * 512, randRw() * 512, 3, 3);
  }
  rwyCtx.fillStyle = '#f8fafc';
  rwyCtx.fillRect(28, 0, 12, 512);
  rwyCtx.fillRect(472, 0, 12, 512);
  for (let y = 24; y < 512; y += 128) {
    rwyCtx.fillRect(246, y, 20, 72);
  }
  const runwayMap = track(configureTex(rwyC, true, aniso, 1, 1));

  // 8. Skyscraper facade atlases (3 distinct architectural styles + emissive masks)
  const skyscraperMaps: THREE.CanvasTexture[] = [];
  const skyscraperEmissive: THREE.CanvasTexture[] = [];
  const palettes = [
    { wall: '#101826', mullion: '#1e293b', glowA: '#38bdf8', glowB: '#fef3c7', glowC: '#06b6d4' },
    { wall: '#141923', mullion: '#263042', glowA: '#60a5fa', glowB: '#e0f2fe', glowC: '#a855f7' },
    { wall: '#12151f', mullion: '#232938', glowA: '#f59e0b', glowB: '#bae6fd', glowC: '#0ea5e9' },
  ];

  palettes.forEach((pal, idx) => {
    const [bC, bCtx] = makeCanvas(256, 512);
    const [eC, eCtx] = makeCanvas(256, 512);
    const rand = seededRand(200 + idx * 31);
    bCtx.fillStyle = pal.wall;
    bCtx.fillRect(0, 0, 256, 512);
    eCtx.fillStyle = '#000000';
    eCtx.fillRect(0, 0, 256, 512);

    const cols = idx === 1 ? 8 : 6;
    const rows = idx === 2 ? 24 : 20;
    const cw = 256 / cols;
    const rh = 512 / rows;

    for (let r = 0; r < rows; r++) {
      const floorLitBias = rand() < 0.2 ? 0.8 : 0.35;
      for (let c = 0; c < cols; c++) {
        const px = c * cw + 4;
        const py = r * rh + 4;
        const pw = cw - 8;
        const ph = rh - 8;
        bCtx.fillStyle = '#0b1220';
        bCtx.fillRect(px, py, pw, ph);

        const lit = rand() < floorLitBias;
        if (lit) {
          const pick = rand();
          const col = pick < 0.55 ? pal.glowA : pick < 0.85 ? pal.glowB : pal.glowC;
          bCtx.fillStyle = col;
          bCtx.globalAlpha = 0.55 + rand() * 0.35;
          bCtx.fillRect(px + 1, py + 1, pw - 2, ph - 2);
          bCtx.globalAlpha = 1;

          eCtx.fillStyle = col;
          eCtx.globalAlpha = 0.45 + rand() * 0.45;
          eCtx.fillRect(px + 1, py + 1, pw - 2, ph - 2);
          eCtx.globalAlpha = 1;
        }
      }
      // Horizontal floor spandrel
      bCtx.fillStyle = pal.mullion;
      bCtx.fillRect(0, r * rh, 256, 3);
    }

    // Accent light cornice strip near top
    bCtx.fillStyle = pal.glowA;
    bCtx.fillRect(0, 8, 256, 6);
    eCtx.fillStyle = pal.glowA;
    eCtx.fillRect(0, 8, 256, 6);

    skyscraperMaps.push(track(configureTex(bC, true, aniso, 1, 1)));
    skyscraperEmissive.push(track(configureTex(eC, true, aniso, 1, 1)));
  });

  // 9. Concrete grid
  const [conC, conCtx] = makeCanvas(256, 256);
  const randCn = seededRand(303);
  conCtx.fillStyle = '#2c3543';
  conCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4000; i++) {
    const v = 38 + Math.floor(randCn() * 20);
    conCtx.fillStyle = `rgb(${v},${v + 5},${v + 12})`;
    conCtx.fillRect(randCn() * 256, randCn() * 256, 3, 3);
  }
  conCtx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
  conCtx.lineWidth = 2;
  for (let p = 0; p <= 256; p += 64) {
    conCtx.beginPath();
    conCtx.moveTo(p, 0);
    conCtx.lineTo(p, 256);
    conCtx.stroke();
    conCtx.beginPath();
    conCtx.moveTo(0, p);
    conCtx.lineTo(256, p);
    conCtx.stroke();
  }
  const concreteMap = track(configureTex(conC, true, aniso, 1, 1));

  // 10. Grass / parkland ground
  const [grC, grCtx] = makeCanvas(256, 256);
  const randG = seededRand(404);
  grCtx.fillStyle = '#1d3228';
  grCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 7000; i++) {
    const g = 42 + Math.floor(randG() * 28);
    grCtx.fillStyle = `rgb(${Math.floor(g * 0.55)},${g},${Math.floor(g * 0.65)})`;
    grCtx.fillRect(randG() * 256, randG() * 256, 3, 3);
  }
  const grassMap = track(configureTex(grC, true, aniso, 12, 12));

  // 11. Beach sand
  const [sdC, sdCtx] = makeCanvas(256, 256);
  const randS = seededRand(505);
  sdCtx.fillStyle = '#b99d73';
  sdCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 7000; i++) {
    const v = 165 + Math.floor(randS() * 35);
    sdCtx.fillStyle = `rgb(${v},${Math.floor(v * 0.85)},${Math.floor(v * 0.62)})`;
    sdCtx.fillRect(randS() * 256, randS() * 256, 3, 3);
  }
  const sandMap = track(configureTex(sdC, true, aniso, 4, 4));

  // 12. Soft radial contact shadow
  const [shC, shCtx] = makeCanvas(128, 128);
  const sGrad = shCtx.createRadialGradient(64, 64, 8, 64, 64, 62);
  sGrad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  sGrad.addColorStop(0.55, 'rgba(0, 0, 0, 0.36)');
  sGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  shCtx.fillStyle = sGrad;
  shCtx.fillRect(0, 0, 128, 128);
  const contactShadow = track(configureTex(shC, true, 1, 1, 1));
  contactShadow.wrapS = THREE.ClampToEdgeWrapping;
  contactShadow.wrapT = THREE.ClampToEdgeWrapping;

  // 13. Glow sprite for headlights/sparks/boost
  const [glC, glCtx] = makeCanvas(64, 64);
  const gGrad = glCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
  gGrad.addColorStop(0, 'rgba(255,255,255,1)');
  gGrad.addColorStop(0.35, 'rgba(180,240,255,0.6)');
  gGrad.addColorStop(1, 'rgba(0,0,0,0)');
  glCtx.fillStyle = gGrad;
  glCtx.fillRect(0, 0, 64, 64);
  const glowSprite = track(configureTex(glC, true, 1, 1, 1));
  glowSprite.wrapS = THREE.ClampToEdgeWrapping;
  glowSprite.wrapT = THREE.ClampToEdgeWrapping;

  // 14. Garage polished floor
  const [gfC, gfCtx] = makeCanvas(512, 512);
  gfCtx.fillStyle = '#0e1420';
  gfCtx.fillRect(0, 0, 512, 512);
  gfCtx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
  gfCtx.lineWidth = 2;
  for (let i = 0; i <= 512; i += 64) {
    gfCtx.beginPath();
    gfCtx.moveTo(i, 0);
    gfCtx.lineTo(i, 512);
    gfCtx.stroke();
    gfCtx.beginPath();
    gfCtx.moveTo(0, i);
    gfCtx.lineTo(512, i);
    gfCtx.stroke();
  }
  const garageFloorMap = track(configureTex(gfC, true, aniso, 6, 6));

  // 15. Carbon weave bump
  const [cbC, cbCtx] = makeCanvas(64, 64);
  cbCtx.fillStyle = '#555';
  cbCtx.fillRect(0, 0, 64, 64);
  cbCtx.fillStyle = '#aaa';
  for (let y = 0; y < 64; y += 8) {
    for (let x = 0; x < 64; x += 8) {
      if (((x + y) / 8) % 2 === 0) {
        cbCtx.fillRect(x, y, 6, 4);
      } else {
        cbCtx.fillRect(x + 2, y + 4, 6, 4);
      }
    }
  }
  const carbonBump = track(configureTex(cbC, false, aniso, 6, 6));

  // Helper: convert grayscale height canvas into a tangent-space normal map (Sobel)
  const heightToNormalCanvas = (hCanvas: HTMLCanvasElement, strength: number): HTMLCanvasElement => {
    const w = hCanvas.width;
    const h = hCanvas.height;
    const hCtx = hCanvas.getContext('2d')!;
    const src = hCtx.getImageData(0, 0, w, h).data;
    const [nC, nCtx] = makeCanvas(w, h);
    const dst = nCtx.createImageData(w, h);
    const sample = (x: number, y: number): number => {
      const wx = ((x % w) + w) % w;
      const wy = ((y % h) + h) % h;
      return src[(wy * w + wx) * 4] / 255;
    };
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const tl = sample(x - 1, y - 1);
        const t = sample(x, y - 1);
        const tr = sample(x + 1, y - 1);
        const l = sample(x - 1, y);
        const r = sample(x + 1, y);
        const bl = sample(x - 1, y + 1);
        const b = sample(x, y + 1);
        const br = sample(x + 1, y + 1);
        const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
        const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
        const nz = 1.0;
        const inv = 1 / Math.sqrt(dx * dx + dy * dy + nz * nz);
        const idx = (y * w + x) * 4;
        dst.data[idx] = Math.round((-dx * inv * 0.5 + 0.5) * 255);
        dst.data[idx + 1] = Math.round((-dy * inv * 0.5 + 0.5) * 255);
        dst.data[idx + 2] = Math.round((nz * inv * 0.5 + 0.5) * 255);
        dst.data[idx + 3] = 255;
      }
    }
    nCtx.putImageData(dst, 0, 0);
    return nC;
  };

  // 16. Cracked Asphalt Normal Map (aggregate relief + branching cracks)
  const [crkC, crkCtx] = makeCanvas(256, 256);
  const randCr = seededRand(901);
  crkCtx.fillStyle = '#9a9a9a';
  crkCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 10000; i++) {
    const v = 115 + Math.floor(randCr() * 75);
    crkCtx.fillStyle = `rgb(${v},${v},${v})`;
    crkCtx.fillRect(randCr() * 256, randCr() * 256, 2, 2);
  }
  // Draw sharp jagged cracks carved deep into heightfield
  crkCtx.lineCap = 'round';
  for (let c = 0; c < 14; c++) {
    let cx = randCr() * 256;
    let cy = randCr() * 256;
    let ang = randCr() * Math.PI * 2;
    crkCtx.strokeStyle = '#151515';
    crkCtx.lineWidth = 1.6 + randCr() * 1.4;
    crkCtx.beginPath();
    crkCtx.moveTo(cx, cy);
    for (let s = 0; s < 10; s++) {
      ang += (randCr() - 0.5) * 0.95;
      cx += Math.cos(ang) * (8 + randCr() * 12);
      cy += Math.sin(ang) * (8 + randCr() * 12);
      crkCtx.lineTo(cx, cy);
      if (randCr() < 0.35) {
        crkCtx.stroke();
        crkCtx.beginPath();
        crkCtx.moveTo(cx, cy);
        const bAng = ang + (randCr() < 0.5 ? 0.7 : -0.7);
        crkCtx.lineWidth = 1.0;
        crkCtx.lineTo(cx + Math.cos(bAng) * 14, cy + Math.sin(bAng) * 14);
        crkCtx.stroke();
        crkCtx.beginPath();
        crkCtx.moveTo(cx, cy);
        crkCtx.lineWidth = 1.8;
      }
    }
    crkCtx.stroke();
  }
  const asphaltNormal = track(configureTex(heightToNormalCanvas(crkC, 2.8), false, aniso, 1, 1));

  // 17. Interior Leather PBR (pebbled dark saddle/charcoal hide)
  const [ltC, ltCtx] = makeCanvas(128, 128);
  const [ltRC, ltRCtx] = makeCanvas(128, 128);
  const [ltBC, ltBCtx] = makeCanvas(128, 128);
  const randL = seededRand(612);
  ltCtx.fillStyle = '#1e1918';
  ltCtx.fillRect(0, 0, 128, 128);
  ltRCtx.fillStyle = '#b4b4b4';
  ltRCtx.fillRect(0, 0, 128, 128);
  ltBCtx.fillStyle = '#707070';
  ltBCtx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 1600; i++) {
    const px = randL() * 128;
    const py = randL() * 128;
    const rad = 1.4 + randL() * 1.4;
    const tint = 28 + Math.floor(randL() * 18);
    ltCtx.fillStyle = `rgb(${tint + 6},${tint + 1},${tint})`;
    ltCtx.beginPath();
    ltCtx.arc(px, py, rad, 0, Math.PI * 2);
    ltCtx.fill();

    const rVal = 155 + Math.floor(randL() * 55);
    ltRCtx.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
    ltRCtx.beginPath();
    ltRCtx.arc(px, py, rad, 0, Math.PI * 2);
    ltRCtx.fill();

    const bVal = 120 + Math.floor(randL() * 90);
    ltBCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
    ltBCtx.beginPath();
    ltBCtx.arc(px, py, rad * 0.9, 0, Math.PI * 2);
    ltBCtx.fill();
  }
  const leatherMap = track(configureTex(ltC, true, aniso, 3, 3));
  const leatherRoughness = track(configureTex(ltRC, false, aniso, 3, 3));
  const leatherBump = track(configureTex(ltBC, false, aniso, 3, 3));

  // 18. Grooved Rubber Tire Tread Normal Map
  const [trC, trCtx] = makeCanvas(128, 128);
  trCtx.fillStyle = '#d0d0d0';
  trCtx.fillRect(0, 0, 128, 128);
  // Longitudinal water channels
  trCtx.fillStyle = '#202020';
  [26, 54, 74, 102].forEach((gx) => {
    trCtx.fillRect(gx - 3, 0, 6, 128);
  });
  // Angled sipes
  trCtx.strokeStyle = '#303030';
  trCtx.lineWidth = 3;
  for (let y = -16; y < 144; y += 14) {
    trCtx.beginPath();
    trCtx.moveTo(0, y);
    trCtx.lineTo(24, y + 8);
    trCtx.moveTo(128, y);
    trCtx.lineTo(104, y + 8);
    trCtx.moveTo(56, y + 4);
    trCtx.lineTo(72, y + 10);
    trCtx.stroke();
  }
  const tireNormal = track(configureTex(heightToNormalCanvas(trC, 2.4), false, aniso, 1, 5));

  // 19. Alpha-Mapped Palm Frond (crisp cutout leaflets)
  const [pfC, pfCtx] = makeCanvas(256, 512);
  const [pfA, pfACtx] = makeCanvas(256, 512);
  pfCtx.fillStyle = '#1d4f32';
  pfCtx.fillRect(0, 0, 256, 512);
  pfACtx.fillStyle = '#000000';
  pfACtx.fillRect(0, 0, 256, 512);

  // Central rachis stem
  pfCtx.fillStyle = '#5c7a38';
  pfCtx.fillRect(124, 0, 8, 512);
  pfACtx.fillStyle = '#ffffff';
  pfACtx.fillRect(124, 0, 8, 512);

  const leafletCount = 24;
  for (let i = 0; i < leafletCount; i++) {
    const t = i / (leafletCount - 1);
    const y = 38 + t * 452;
    const span = Math.sin(t * Math.PI * 0.92 + 0.14) * 116;
    const droop = 22 + t * 28;
    [-1, 1].forEach((side) => {
      const tipX = 128 + side * span;
      const tipY = y - droop;
      const g = 74 + Math.floor((1 - t) * 44) + ((i % 3) * 8);
      pfCtx.fillStyle = `rgb(${Math.floor(g * 0.42)}, ${g}, ${Math.floor(g * 0.34)})`;
      pfCtx.beginPath();
      pfCtx.moveTo(128, y + 6);
      pfCtx.quadraticCurveTo(128 + side * span * 0.48, y - droop * 0.55 - 8, tipX, tipY);
      pfCtx.quadraticCurveTo(128 + side * span * 0.52, y - droop * 0.25 + 9, 128, y - 5);
      pfCtx.closePath();
      pfCtx.fill();

      pfACtx.fillStyle = '#ffffff';
      pfACtx.beginPath();
      pfACtx.moveTo(128, y + 6);
      pfACtx.quadraticCurveTo(128 + side * span * 0.48, y - droop * 0.55 - 8, tipX, tipY);
      pfACtx.quadraticCurveTo(128 + side * span * 0.52, y - droop * 0.25 + 9, 128, y - 5);
      pfACtx.closePath();
      pfACtx.fill();
    });
  }
  const palmFrondMap = track(configureTex(pfC, true, aniso, 1, 1));
  palmFrondMap.wrapS = THREE.ClampToEdgeWrapping;
  palmFrondMap.wrapT = THREE.ClampToEdgeWrapping;
  const palmFrondAlpha = track(configureTex(pfA, false, aniso, 1, 1));
  palmFrondAlpha.wrapS = THREE.ClampToEdgeWrapping;
  palmFrondAlpha.wrapT = THREE.ClampToEdgeWrapping;

  // 20. Miami Morning Equirectangular Image-Based Lighting (IBL) Map
  const [iblC, iblCtx] = makeCanvas(512, 256);
  const skyGrad = iblCtx.createLinearGradient(0, 0, 0, 256);
  skyGrad.addColorStop(0.0, '#0ea5e9'); // Crisp morning zenith cyan-blue
  skyGrad.addColorStop(0.28, '#67e8f9'); // Turquoise Miami atmosphere
  skyGrad.addColorStop(0.46, '#fde68a'); // Warm golden morning mist
  skyGrad.addColorStop(0.51, '#fb923c'); // Peach horizon band
  skyGrad.addColorStop(0.54, '#1e3a5f'); // Distant ocean bounce
  skyGrad.addColorStop(0.75, '#0f2537'); // Wet asphalt reflection floor
  skyGrad.addColorStop(1.0, '#0a1220');
  iblCtx.fillStyle = skyGrad;
  iblCtx.fillRect(0, 0, 512, 256);
  // Warm low Miami sun disk for specular clearcoat reflections
  const sunG = iblCtx.createRadialGradient(340, 108, 4, 340, 108, 66);
  sunG.addColorStop(0, 'rgba(255, 252, 230, 1)');
  sunG.addColorStop(0.22, 'rgba(255, 214, 140, 0.92)');
  sunG.addColorStop(0.6, 'rgba(251, 146, 60, 0.25)');
  sunG.addColorStop(1, 'rgba(251, 146, 60, 0)');
  iblCtx.fillStyle = sunG;
  iblCtx.fillRect(260, 30, 160, 160);
  // Soft morning cloud streaks reflecting across hoods & glass
  iblCtx.fillStyle = 'rgba(255, 247, 237, 0.34)';
  for (let i = 0; i < 14; i++) {
    iblCtx.beginPath();
    iblCtx.ellipse((i * 41 + 20) % 512, 58 + (i % 4) * 14, 34 + (i % 3) * 14, 5, 0, 0, Math.PI * 2);
    iblCtx.fill();
  }
  const miamiIblEquirect = track(configureTex(iblC, true, 1, 1, 1));
  miamiIblEquirect.mapping = THREE.EquirectangularReflectionMapping;
  miamiIblEquirect.wrapS = THREE.RepeatWrapping;
  miamiIblEquirect.wrapT = THREE.ClampToEdgeWrapping;

  // 21. Volumetric Sunbeam Soft Gradient Alpha Map
  const [sbC, sbCtx] = makeCanvas(128, 256);
  const sbVert = sbCtx.createLinearGradient(0, 0, 0, 256);
  sbVert.addColorStop(0.0, 'rgba(255,255,255,0)');
  sbVert.addColorStop(0.18, 'rgba(255,255,255,0.68)');
  sbVert.addColorStop(0.68, 'rgba(255,255,255,0.28)');
  sbVert.addColorStop(1.0, 'rgba(255,255,255,0)');
  sbCtx.fillStyle = sbVert;
  sbCtx.fillRect(0, 0, 128, 256);
  sbCtx.globalCompositeOperation = 'destination-in';
  const sbHoriz = sbCtx.createLinearGradient(0, 0, 128, 0);
  sbHoriz.addColorStop(0.0, 'rgba(255,255,255,0)');
  sbHoriz.addColorStop(0.45, 'rgba(255,255,255,1)');
  sbHoriz.addColorStop(0.55, 'rgba(255,255,255,1)');
  sbHoriz.addColorStop(1.0, 'rgba(255,255,255,0)');
  sbCtx.fillStyle = sbHoriz;
  sbCtx.fillRect(0, 0, 128, 256);
  const sunbeamAlpha = track(configureTex(sbC, true, 1, 1, 1));
  sunbeamAlpha.wrapS = THREE.ClampToEdgeWrapping;
  sunbeamAlpha.wrapT = THREE.ClampToEdgeWrapping;

  return {
    asphaltMap,
    asphaltRoughness,
    asphaltBump,
    asphaltNormal,
    highwayMap,
    circuitMap,
    curbMap,
    runwayMap,
    skyscraperMaps,
    skyscraperEmissive,
    concreteMap,
    grassMap,
    sandMap,
    contactShadow,
    glowSprite,
    garageFloorMap,
    carbonBump,
    leatherMap,
    leatherRoughness,
    leatherBump,
    tireNormal,
    palmFrondMap,
    palmFrondAlpha,
    miamiIblEquirect,
    sunbeamAlpha,
    dispose: () => {
      all.forEach((t) => t.dispose());
    },
  };
}
