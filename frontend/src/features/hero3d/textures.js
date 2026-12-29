import * as THREE from 'three';

function addMicroBrushing(ctx, w, h, strength = 0.04) {
  for (let y = 0; y < h; y += 2) {
    const v = Math.random() > 0.5 ? 255 : 0;
    ctx.fillStyle = `rgba(${v},${v},${v},${(Math.random() * strength).toFixed(3)})`;
    ctx.fillRect(0, y, w, 1);
  }
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawLotusCrest(ctx, cx, cy, scale, strokeStyle, fillStyle, lineWidth = 4) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.strokeStyle = strokeStyle;
  ctx.fillStyle = fillStyle;
  ctx.lineWidth = lineWidth;

  // Center petal
  ctx.beginPath();
  ctx.moveTo(0, -48);
  ctx.quadraticCurveTo(22, -16, 0, 26);
  ctx.quadraticCurveTo(-22, -16, 0, -48);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Inner angled petals
  [-0.55, 0.55].forEach((ang) => {
    ctx.save();
    ctx.rotate(ang);
    ctx.beginPath();
    ctx.moveTo(0, -42);
    ctx.quadraticCurveTo(18, -12, 0, 24);
    ctx.quadraticCurveTo(-18, -12, 0, -42);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  });

  // Outer sweeping petals
  [-1.02, 1.02].forEach((ang) => {
    ctx.save();
    ctx.rotate(ang);
    ctx.beginPath();
    ctx.moveTo(0, -34);
    ctx.quadraticCurveTo(14, -8, 0, 22);
    ctx.quadraticCurveTo(-14, -8, 0, -34);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  });

  // Ornamental lotus base arc
  ctx.beginPath();
  ctx.moveTo(-44, 30);
  ctx.quadraticCurveTo(0, 44, 44, 30);
  ctx.stroke();
  ctx.restore();
}

/**
 * Generates ultra-crisp 1024x1792 minted color, bump, AND roughness maps
 * for authentic MMTC-PAMP style 24K Gold & 999 Silver bullion biscuits.
 * Background = brushed satin matte; raised mint engraving = mirror-gloss catchlights!
 */
export function createBullionBarTextures(variant = 'gold') {
  const isSilver = variant === 'silver';
  const w = 1024;
  const h = 1792;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = w;
  colorCanvas.height = h;
  const c = colorCanvas.getContext('2d');

  // Rich pure bullion metallic tone (NOT muddy brass!)
  const grad = c.createLinearGradient(0, 0, w, h);
  if (isSilver) {
    grad.addColorStop(0, '#f4f7fb');
    grad.addColorStop(0.28, '#dce3ec');
    grad.addColorStop(0.54, '#ffffff');
    grad.addColorStop(0.8, '#bfc9d6');
    grad.addColorStop(1, '#eef2f7');
  } else {
    grad.addColorStop(0, '#ffe894');
    grad.addColorStop(0.24, '#f7c845');
    grad.addColorStop(0.5, '#fff0ad');
    grad.addColorStop(0.76, '#d99a1e');
    grad.addColorStop(1, '#ffdc70');
  }
  c.fillStyle = grad;
  c.fillRect(0, 0, w, h);
  addMicroBrushing(c, w, h, 0.032);

  // Subtle sunburst vignette inside mint field
  const sheen = c.createRadialGradient(w * 0.42, h * 0.32, 40, w / 2, h / 2, w * 0.85);
  sheen.addColorStop(0, isSilver ? 'rgba(255,255,255,0.34)' : 'rgba(255,250,210,0.38)');
  sheen.addColorStop(1, isSilver ? 'rgba(71,85,105,0.18)' : 'rgba(130,78,6,0.22)');
  c.fillStyle = sheen;
  c.fillRect(0, 0, w, h);

  const deepInk = isSilver ? 'rgba(51,65,85,0.52)' : 'rgba(112,68,5,0.54)';
  const brightEdge = isSilver ? 'rgba(255,255,255,0.92)' : 'rgba(255,250,214,0.92)';

  // Double precision mint border
  drawRoundedRect(c, 82, 96, w - 164, h - 192, 92);
  c.strokeStyle = deepInk;
  c.lineWidth = 10;
  c.stroke();

  drawRoundedRect(c, 108, 122, w - 216, h - 244, 72);
  c.strokeStyle = brightEdge;
  c.lineWidth = 5;
  c.stroke();

  // Corner mint diamonds
  [
    [172, 186],
    [w - 172, 186],
    [172, h - 186],
    [w - 172, h - 186],
  ].forEach(([dx, dy]) => {
    c.save();
    c.translate(dx, dy);
    c.rotate(Math.PI / 4);
    c.fillStyle = brightEdge;
    c.fillRect(-10, -10, 20, 20);
    c.strokeStyle = deepInk;
    c.lineWidth = 3;
    c.strokeRect(-10, -10, 20, 20);
    c.restore();
  });

  // Top emblem: royal lotus crest
  drawLotusCrest(
    c,
    w / 2,
    340,
    1.65,
    deepInk,
    isSilver ? 'rgba(248,250,252,0.55)' : 'rgba(255,244,185,0.62)',
    5
  );

  // Embossed mint typography (bright relief center + crisp engraved shadow rim)
  const drawMintText = (text, x, y, font, spacing = 0) => {
    c.font = font;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    if ('letterSpacing' in c) c.letterSpacing = `${spacing}px`;

    // Bottom-right dark recessed rim
    c.fillStyle = deepInk;
    c.fillText(text, x + 5, y + 5);
    // Top-left crisp highlight bevel
    c.fillStyle = brightEdge;
    c.fillText(text, x - 2, y - 2);
    // Polished metal face
    c.fillStyle = isSilver ? '#f1f5f9' : '#ffe68b';
    c.fillText(text, x, y);
  };

  drawMintText(isSilver ? 'MJ' : 'श्री', w / 2, 545, '700 186px Georgia, serif', 0);

  // Fine engraved divider with center jewel diamond
  c.strokeStyle = deepInk;
  c.lineWidth = 4;
  c.beginPath();
  c.moveTo(230, 680);
  c.lineTo(w / 2 - 36, 680);
  c.moveTo(w / 2 + 36, 680);
  c.lineTo(w - 230, 680);
  c.stroke();

  c.save();
  c.translate(w / 2, 680);
  c.rotate(Math.PI / 4);
  c.fillStyle = brightEdge;
  c.fillRect(-13, -13, 26, 26);
  c.strokeStyle = deepInk;
  c.lineWidth = 3;
  c.strokeRect(-13, -13, 26, 26);
  c.restore();

  drawMintText(
    isSilver ? 'FINE SILVER' : 'FINE GOLD',
    w / 2,
    812,
    '700 72px Inter, Arial, sans-serif',
    10
  );
  drawMintText(isSilver ? '999' : '999.9', w / 2, 1020, '800 205px Georgia, serif', 4);
  drawMintText(
    isSilver ? '100 GRAM' : '24K · 100g',
    w / 2,
    1205,
    '700 66px Inter, Arial, sans-serif',
    9
  );
  drawMintText('MJ JEWELLERS', w / 2, 1368, '700 42px Inter, Arial, sans-serif', 8);

  // Assay serial number line (authentic Swiss/Indian bullion touch!)
  c.font = '600 30px monospace';
  if ('letterSpacing' in c) c.letterSpacing = '6px';
  c.fillStyle = deepInk;
  c.fillText(isSilver ? 'AG-999-001' : 'AU-999-001', w / 2, 1515);

  // --- Bump map (white = raised mirror stamp, dark = brushed field) ---
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const b = bumpCanvas.getContext('2d');
  b.fillStyle = '#555555';
  b.fillRect(0, 0, w, h);
  addMicroBrushing(b, w, h, 0.06);

  drawRoundedRect(b, 82, 96, w - 164, h - 192, 92);
  b.strokeStyle = '#ffffff';
  b.lineWidth = 18;
  b.stroke();

  drawLotusCrest(b, w / 2, 340, 1.65, '#ffffff', '#e8e8e8', 6);

  const stampWhite = (text, x, y, font, spacing = 0) => {
    b.font = font;
    b.textAlign = 'center';
    b.textBaseline = 'middle';
    if ('letterSpacing' in b) b.letterSpacing = `${spacing}px`;
    b.fillStyle = '#ffffff';
    b.fillText(text, x, y);
  };

  stampWhite(isSilver ? 'MJ' : 'श्री', w / 2, 545, '700 186px Georgia, serif', 0);
  stampWhite(isSilver ? 'FINE SILVER' : 'FINE GOLD', w / 2, 812, '700 72px Inter, Arial, sans-serif', 10);
  stampWhite(isSilver ? '999' : '999.9', w / 2, 1020, '800 205px Georgia, serif', 4);
  stampWhite(isSilver ? '100 GRAM' : '24K · 100g', w / 2, 1205, '700 66px Inter, Arial, sans-serif', 9);
  stampWhite('MJ JEWELLERS', w / 2, 1368, '700 42px Inter, Arial, sans-serif', 8);

  // --- Roughness map (dark = mirror shiny raised letters, lighter = satin brushed field!) ---
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = w;
  roughCanvas.height = h;
  const r = roughCanvas.getContext('2d');
  r.fillStyle = '#484848'; // satin ~0.28 roughness
  r.fillRect(0, 0, w, h);

  // Mirror-gloss raised border & relief text (~0.06 roughness)
  drawRoundedRect(r, 82, 96, w - 164, h - 192, 92);
  r.strokeStyle = '#0e0e0e';
  r.lineWidth = 20;
  r.stroke();

  drawLotusCrest(r, w / 2, 340, 1.65, '#101010', '#161616', 6);
  const stampGloss = (text, x, y, font, spacing = 0) => {
    r.font = font;
    r.textAlign = 'center';
    r.textBaseline = 'middle';
    if ('letterSpacing' in r) r.letterSpacing = `${spacing}px`;
    r.fillStyle = '#0d0d0d';
    r.fillText(text, x, y);
  };
  stampGloss(isSilver ? 'MJ' : 'श्री', w / 2, 545, '700 186px Georgia, serif', 0);
  stampGloss(isSilver ? 'FINE SILVER' : 'FINE GOLD', w / 2, 812, '700 72px Inter, Arial, sans-serif', 10);
  stampGloss(isSilver ? '999' : '999.9', w / 2, 1020, '800 205px Georgia, serif', 4);
  stampGloss(isSilver ? '100 GRAM' : '24K · 100g', w / 2, 1205, '700 66px Inter, Arial, sans-serif', 9);
  stampGloss('MJ JEWELLERS', w / 2, 1368, '700 42px Inter, Arial, sans-serif', 8);

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 16;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.anisotropy = 16;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.anisotropy = 16;

  return { map, bumpMap, roughnessMap };
}

/**
 * Generates seamless machined reeded/milled coin edge texture (real coin grooves!).
 */
export function createCoinEdgeBumpMap() {
  const w = 1024;
  const h = 64;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#181818';
  ctx.fillRect(0, 0, w, h);

  const grooves = 112;
  const step = w / grooves;
  for (let i = 0; i < grooves; i++) {
    const g = ctx.createLinearGradient(i * step, 0, (i + 1) * step, 0);
    g.addColorStop(0, '#101010');
    g.addColorStop(0.45, '#f5f5f5');
    g.addColorStop(0.55, '#ffffff');
    g.addColorStop(1, '#101010');
    ctx.fillStyle = g;
    ctx.fillRect(i * step, 0, step, h);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Generates ultra-crisp 1024x1024 minted sovereign coin textures with sunburst guilloche,
 * beaded perimeter, lotus crest, and separate satin/mirror roughness map.
 */
export function createCoinTextures({ variant = 'gold', mainText = '24K', subText = '999 FINE' } = {}) {
  const isSilver = variant === 'silver';
  const size = 1024;
  const cx = size / 2;
  const cy = size / 2;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const c = colorCanvas.getContext('2d');

  // Rich radial specular metal base
  const rGrad = c.createRadialGradient(cx * 0.72, cy * 0.66, 36, cx, cy, size * 0.52);
  if (isSilver) {
    rGrad.addColorStop(0, '#ffffff');
    rGrad.addColorStop(0.38, '#e8eef5');
    rGrad.addColorStop(0.75, '#a8b5c6');
    rGrad.addColorStop(1, '#64748b');
  } else {
    rGrad.addColorStop(0, '#fff7cb');
    rGrad.addColorStop(0.34, '#fbd663');
    rGrad.addColorStop(0.72, '#d1921a');
    rGrad.addColorStop(1, '#8c5705');
  }
  c.fillStyle = rGrad;
  c.fillRect(0, 0, size, size);

  const deepInk = isSilver ? 'rgba(30,41,59,0.52)' : 'rgba(98,56,4,0.54)';
  const brightEdge = isSilver ? 'rgba(255,255,255,0.92)' : 'rgba(255,248,205,0.92)';

  // Subtle mint sunburst rays inside the coin field
  c.save();
  c.translate(cx, cy);
  for (let i = 0; i < 72; i++) {
    c.rotate((Math.PI * 2) / 72);
    c.fillStyle = i % 2 === 0
      ? (isSilver ? 'rgba(255,255,255,0.08)' : 'rgba(255,248,205,0.09)')
      : 'rgba(0,0,0,0.025)';
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(14, -430);
    c.lineTo(-14, -430);
    c.closePath();
    c.fill();
  }
  c.restore();

  // Concentric minted rings
  c.strokeStyle = brightEdge;
  c.lineWidth = 10;
  c.beginPath();
  c.arc(cx, cy, 444, 0, Math.PI * 2);
  c.stroke();

  c.strokeStyle = deepInk;
  c.lineWidth = 6;
  c.beginPath();
  c.arc(cx, cy, 420, 0, Math.PI * 2);
  c.stroke();

  // Beaded royal pearl border (64 crisp beads)
  const beadCount = 64;
  for (let i = 0; i < beadCount; i++) {
    const angle = (i / beadCount) * Math.PI * 2;
    const dx = cx + Math.cos(angle) * 468;
    const dy = cy + Math.sin(angle) * 468;
    c.beginPath();
    c.arc(dx, dy, 8.5, 0, Math.PI * 2);
    c.fillStyle = brightEdge;
    c.fill();
    c.strokeStyle = deepInk;
    c.lineWidth = 2;
    c.stroke();
  }

  // Mini lotus crown above text
  drawLotusCrest(
    c,
    cx,
    cy - 220,
    1.1,
    deepInk,
    isSilver ? 'rgba(255,255,255,0.58)' : 'rgba(255,245,190,0.6)',
    4
  );

  // Embossed center typography
  const isDeva = /[\u0900-\u097F]/.test(mainText);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = isDeva ? '700 320px Georgia, serif' : '800 225px Georgia, serif';
  c.fillStyle = deepInk;
  c.fillText(mainText, cx + 6, cy + 8 + 6);
  c.fillStyle = brightEdge;
  c.fillText(mainText, cx - 2, cy + 8 - 2);
  c.fillStyle = isSilver ? '#f8fafc' : '#ffe88a';
  c.fillText(mainText, cx, cy + 8);

  c.font = '700 58px Inter, Arial, sans-serif';
  if ('letterSpacing' in c) c.letterSpacing = '9px';
  c.fillStyle = deepInk;
  c.fillText(subText, cx + 3, cy + 195 + 3);
  c.fillStyle = brightEdge;
  c.fillText(subText, cx, cy + 195);

  // Bump map
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const b = bumpCanvas.getContext('2d');
  b.fillStyle = '#555555';
  b.fillRect(0, 0, size, size);

  b.strokeStyle = '#ffffff';
  b.lineWidth = 16;
  b.beginPath();
  b.arc(cx, cy, 444, 0, Math.PI * 2);
  b.stroke();

  for (let i = 0; i < beadCount; i++) {
    const angle = (i / beadCount) * Math.PI * 2;
    b.beginPath();
    b.arc(cx + Math.cos(angle) * 468, cy + Math.sin(angle) * 468, 9.5, 0, Math.PI * 2);
    b.fillStyle = '#ffffff';
    b.fill();
  }

  drawLotusCrest(b, cx, cy - 220, 1.1, '#ffffff', '#e8e8e8', 5);
  b.textAlign = 'center';
  b.textBaseline = 'middle';
  b.font = isDeva ? '700 320px Georgia, serif' : '800 225px Georgia, serif';
  b.fillStyle = '#ffffff';
  b.fillText(mainText, cx, cy + 8);
  b.font = '700 58px Inter, Arial, sans-serif';
  if ('letterSpacing' in b) b.letterSpacing = '9px';
  b.fillText(subText, cx, cy + 195);

  // Roughness map (dark = mirror shiny raised engraving)
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const r = roughCanvas.getContext('2d');
  r.fillStyle = '#4a4a4a';
  r.fillRect(0, 0, size, size);

  r.strokeStyle = '#0c0c0c';
  r.lineWidth = 20;
  r.beginPath();
  r.arc(cx, cy, 444, 0, Math.PI * 2);
  r.stroke();

  for (let i = 0; i < beadCount; i++) {
    const angle = (i / beadCount) * Math.PI * 2;
    r.beginPath();
    r.arc(cx + Math.cos(angle) * 468, cy + Math.sin(angle) * 468, 10, 0, Math.PI * 2);
    r.fillStyle = '#0a0a0a';
    r.fill();
  }

  drawLotusCrest(r, cx, cy - 220, 1.1, '#101010', '#141414', 5);
  r.textAlign = 'center';
  r.textBaseline = 'middle';
  r.font = isDeva ? '700 320px Georgia, serif' : '800 225px Georgia, serif';
  r.fillStyle = '#0a0a0a';
  r.fillText(mainText, cx, cy + 8);
  r.font = '700 58px Inter, Arial, sans-serif';
  if ('letterSpacing' in r) r.letterSpacing = '9px';
  r.fillText(subText, cx, cy + 195);

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 16;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.anisotropy = 16;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.anisotropy = 16;

  return { map, bumpMap, roughnessMap };
}

/**
 * Generates a sharp 4-point showroom diamond flare sprite for golden sparkle highlights.
 */
export function createDiamondFlareTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const c = size / 2;

  // Soft halo core
  const g = ctx.createRadialGradient(c, c, 0, c, c, c);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.18, 'rgba(255,245,200,0.8)');
  g.addColorStop(0.45, 'rgba(255,214,112,0.18)');
  g.addColorStop(1, 'rgba(255,214,112,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  // Crisp cross star rays
  ctx.save();
  ctx.translate(c, c);
  [0, Math.PI / 2].forEach((rot) => {
    ctx.save();
    ctx.rotate(rot);
    const rg = ctx.createLinearGradient(-c, 0, c, 0);
    rg.addColorStop(0, 'rgba(255,255,255,0)');
    rg.addColorStop(0.42, 'rgba(255,248,210,0.55)');
    rg.addColorStop(0.5, 'rgba(255,255,255,1)');
    rg.addColorStop(0.58, 'rgba(255,248,210,0.55)');
    rg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.ellipse(0, 0, c * 0.96, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
