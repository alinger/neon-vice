import * as THREE from 'three';

/* ------------------------------------------------------------------
   Canvas-based textures for the city. Everything is generated at
   runtime so the built game stays a single self-contained HTML file.
------------------------------------------------------------------- */

export function makeWindowTexture(variant = 0) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const g = c.getContext('2d');
  const palettes = [
    ['#2ce7ff', '#ff4fa3', '#ffcf7a'],
    ['#7af7ff', '#c46bff', '#ff9d5c'],
    ['#57ffd0', '#ff3f87', '#ffe6a0'],
    ['#6fa8ff', '#ff6ad5', '#ffb347'],
  ];
  const pal = palettes[variant % palettes.length];
  g.fillStyle = '#151022';
  g.fillRect(0, 0, 256, 512);
  // faint concrete bands
  g.fillStyle = 'rgba(255,255,255,0.06)';
  for (let y = 0; y < 512; y += 64) g.fillRect(0, y, 256, 2);
  // vertical pilasters
  g.fillStyle = 'rgba(255,255,255,0.045)';
  for (let x = 0; x < 256; x += 42) g.fillRect(x, 0, 3, 512);

  const cols = 6;
  const rows = 12;
  const cw = 30;
  const ch = 24;
  const gx = (256 - cols * cw) / (cols + 1);
  const gy = (512 - rows * ch) / (rows + 1);
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const lit = Math.random();
      const x = gx + col * (cw + gx);
      const y = gy + r * (ch + gy);
      if (lit < 0.62) {
        const color = pal[Math.floor(Math.random() * pal.length)];
        g.fillStyle = color;
        g.globalAlpha = 0.35 + Math.random() * 0.65;
        g.fillRect(x, y, cw, ch - 6);
        g.globalAlpha = 1;
        g.fillStyle = 'rgba(255,255,255,0.6)';
        g.fillRect(x + 2, y + 2, cw - 4, 2);
      } else {
        g.fillStyle = '#14101f';
        g.fillRect(x, y, cw, ch - 6);
      }
      // sill shadow
      g.fillStyle = 'rgba(0,0,0,0.45)';
      g.fillRect(x - 3, y + ch - 7, cw + 6, 4);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

export function makeSignTexture(text, opts = {}) {
  const vertical = opts.vertical || false;
  const color = opts.color || '#2ce7ff';
  const sub = opts.sub || '';
  const c = document.createElement('canvas');
  c.width = vertical ? 192 : 640;
  c.height = vertical ? 640 : 256;
  const g = c.getContext('2d');
  g.clearRect(0, 0, c.width, c.height);

  // backing panel
  g.fillStyle = 'rgba(8,6,16,0.55)';
  g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = color;
  g.lineWidth = 8;
  g.shadowColor = color;
  g.shadowBlur = 26;
  g.strokeRect(10, 10, c.width - 20, c.height - 20);

  g.fillStyle = color;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.shadowColor = color;
  g.shadowBlur = 34;
  if (vertical) {
    const chars = [...text].slice(0, 4);
    const step = Math.min(150, (c.height - 80) / chars.length);
    g.font = 'bold 112px "Arial Black", "Microsoft YaHei", sans-serif';
    chars.forEach((ch, i) => {
      const y = 70 + step * (i + 0.5);
      g.fillText(ch, c.width / 2, y);
      g.strokeStyle = 'rgba(255,255,255,0.8)';
      g.lineWidth = 2;
      g.strokeText(ch, c.width / 2, y);
    });
  } else {
    let size = 116;
    g.font = `bold ${size}px "Arial Black", "Microsoft YaHei", sans-serif`;
    while (g.measureText(text).width > c.width - 90 && size > 56) {
      size -= 6;
      g.font = `bold ${size}px "Arial Black", "Microsoft YaHei", sans-serif`;
    }
    g.fillText(text, c.width / 2, sub ? c.height / 2 - 24 : c.height / 2);
    if (sub) {
      g.font = '500 30px "Segoe UI", "Microsoft YaHei", sans-serif';
      g.shadowBlur = 12;
      g.fillStyle = '#ffffff';
      g.fillText(sub, c.width / 2, c.height / 2 + 54);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function speckle(g, w, h, count, alpha = 0.18) {
  for (let i = 0; i < count; i++) {
    const v = Math.random();
    g.fillStyle = `rgba(${v > 0.6 ? 255 : 0},${v > 0.6 ? 255 : 0},${v > 0.6 ? 255 : 0},${alpha * Math.random()})`;
    g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2);
  }
}

export function makeAsphaltTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#121018';
  g.fillRect(0, 0, 512, 512);
  speckle(g, 512, 512, 2600, 0.22);
  // subtle wet streaks
  g.strokeStyle = 'rgba(90,60,120,0.10)';
  g.lineWidth = 1;
  for (let i = 0; i < 22; i++) {
    g.beginPath();
    g.moveTo(Math.random() * 512, 0);
    g.lineTo(Math.random() * 512, 512);
    g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(60, 60);
  tex.anisotropy = 8;
  return tex;
}

export function makeSidewalkTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#2b2736';
  g.fillRect(0, 0, 512, 512);
  g.strokeStyle = 'rgba(5,4,10,0.55)';
  g.lineWidth = 3;
  for (let i = 0; i <= 4; i++) {
    g.beginPath(); g.moveTo(i * 128, 0); g.lineTo(i * 128, 512); g.stroke();
    g.beginPath(); g.moveTo(0, i * 128); g.lineTo(512, i * 128); g.stroke();
  }
  speckle(g, 512, 512, 900, 0.12);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

export function makeSandTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#5c4a58';
  g.fillRect(0, 0, 256, 256);
  speckle(g, 256, 256, 1400, 0.25);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(10, 10);
  return tex;
}

export function makeGlowSprite(color = '#2ce7ff', size = 128) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, color);
  grad.addColorStop(0.25, color);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export const NEON = {
  cyan: 0x2ce7ff,
  magenta: 0xff3f9e,
  violet: 0xa66bff,
  amber: 0xffb45c,
  mint: 0x5affd0,
  red: 0xff4056,
};

export function neonMaterial(color, intensity = 2.4, opts = {}) {
  const m = new THREE.MeshBasicMaterial({
    color: new THREE.Color(color).multiplyScalar(intensity),
    toneMapped: false,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1,
    blending: opts.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    depthWrite: opts.depthWrite ?? true,
    side: opts.side ?? THREE.FrontSide,
  });
  return m;
}
