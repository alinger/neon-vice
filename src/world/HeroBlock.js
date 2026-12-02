import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { makeSignTexture, neonMaterial, NEON, makeGlowSprite } from './Neon.js';
import heroPropsUrl from '../../assets/models/hero-props.glb?url';

/* ------------------------------------------------------------------
   Hero block: a hand-detailed slice of Ocean Drive at the spawn.
   Four street-front buildings with recessed windows, awnings, fire
   escapes, roof plant, sidewalk props, puddles and storefront light.
   The rest of the city stays procedural; this block is the visual
   benchmark for the realistic asset pass.
------------------------------------------------------------------- */

const FRONT_X = -22.5;
const DEPTH = 15;
const CENTER_X = FRONT_X - DEPTH / 2;

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvasTexture(w, h, draw, repeatX = 1, repeatY = 1) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  return tex;
}

function makeStuccoTexture() {
  return canvasTexture(512, 512, (g, w, h) => {
    g.fillStyle = '#d9c6b8';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 3200; i++) {
      const v = 180 + Math.random() * 55;
      g.fillStyle = `rgba(${v},${v * 0.92},${v * 0.84},${0.05 + Math.random() * 0.12})`;
      g.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 5, 1 + Math.random() * 3);
    }
    for (let i = 0; i < 10; i++) {
      const x = Math.random() * w;
      const y = Math.random() * h;
      const grd = g.createLinearGradient(x, y, x, y + 40 + Math.random() * 120);
      grd.addColorStop(0, 'rgba(48,30,26,0.16)');
      grd.addColorStop(1, 'rgba(48,30,26,0)');
      g.fillStyle = grd;
      g.fillRect(x, y, 1 + Math.random() * 5, 60 + Math.random() * 120);
    }
  }, 3, 4);
}

function makeBrickTexture() {
  return canvasTexture(512, 512, (g, w, h) => {
    g.fillStyle = '#5b3b35';
    g.fillRect(0, 0, w, h);
    const bh = 22, bw = 58;
    for (let row = 0; row < h / bh; row++) {
      for (let col = -1; col < w / bw; col++) {
        const x = col * bw + (row % 2 ? bw / 2 : 0);
        const y = row * bh;
        const v = 78 + Math.random() * 34;
        g.fillStyle = `rgb(${v + 30},${v * 0.58},${v * 0.47})`;
        g.fillRect(x + 2, y + 2, bw - 4, bh - 4);
        g.strokeStyle = 'rgba(28,18,16,0.42)';
        g.lineWidth = 1;
        g.strokeRect(x + 1, y + 1, bw - 2, bh - 2);
      }
    }
    for (let i = 0; i < 900; i++) {
      g.fillStyle = `rgba(30,18,16,${0.04 + Math.random() * 0.18})`;
      g.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 7, 1 + Math.random() * 4);
    }
  }, 7, 5);
}

function makeStripeTexture() {
  return canvasTexture(256, 128, (g, w, h) => {
    for (let i = 0; i < 8; i++) {
      g.fillStyle = i % 2 ? '#e8d6c4' : '#c92f72';
      g.fillRect((i * w) / 8, 0, w / 8 + 1, h);
    }
    g.fillStyle = 'rgba(255,255,255,0.14)';
    for (let i = 0; i < 8; i++) g.fillRect((i * w) / 8, 0, 4, h);
    g.fillStyle = 'rgba(20,8,14,0.22)';
    g.fillRect(0, h - 16, w, 16);
  }, 1, 1);
}

function makePosterTexture(title, sub, color) {
  return canvasTexture(256, 384, (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#140b22');
    grad.addColorStop(1, '#3a1437');
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = color;
    g.lineWidth = 4;
    g.strokeRect(10, 10, w - 20, h - 20);
    g.fillStyle = color;
    g.font = 'bold 42px sans-serif';
    g.textAlign = 'center';
    g.fillText(title, w / 2, 120);
    g.font = '16px sans-serif';
    g.fillStyle = '#f4e6d4';
    g.fillText(sub, w / 2, 156);
    g.globalAlpha = 0.7;
    g.fillStyle = '#1b0d2b';
    g.beginPath();
    g.arc(w / 2, h - 92, 52, 0, Math.PI * 2);
    g.fill();
    g.globalAlpha = 1;
    g.strokeStyle = '#ffcf8a';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(w / 2, h - 92, 46, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = '#ffcf8a';
    g.font = 'bold 14px sans-serif';
    g.fillText('OCEAN DRIVE', w / 2, h - 88);
    for (let i = 0; i < 80; i++) {
      g.fillStyle = `rgba(255,255,255,${Math.random() * 0.28})`;
      g.fillRect(Math.random() * w, h * 0.58 + Math.random() * h * 0.35, 1, 1);
    }
  }, 1, 1);
}

function flatBox(w, h, d, x, y, z, ry = 0, rz = 0) {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rz) g.rotateZ(rz);
  if (ry) g.rotateY(ry);
  g.translate(x, y, z);
  return g;
}

function cylinderGeo(r1, r2, h, x, y, z, seg = 10) {
  const g = new THREE.CylinderGeometry(r1, r2, h, seg);
  g.translate(x, y, z);
  return g;
}

function makeStoreGlassTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, 512);
  grd.addColorStop(0, '#0a1620');
  grd.addColorStop(0.42, '#081016');
  grd.addColorStop(0.6, '#1b100a');
  grd.addColorStop(1, '#0c0705');
  g.fillStyle = grd;
  g.fillRect(0, 0, 512, 512);
  // warm interior glow and shelving behind the glass
  const glow = g.createRadialGradient(256, 300, 20, 256, 310, 250);
  glow.addColorStop(0, 'rgba(255,168,96,0.42)');
  glow.addColorStop(0.55, 'rgba(255,120,60,0.18)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = glow;
  g.fillRect(0, 130, 512, 382);
  g.fillStyle = 'rgba(8,5,4,0.55)';
  g.fillRect(0, 360, 512, 152);
  for (let i = 0; i < 5; i++) {
    g.fillStyle = 'rgba(255,196,132,0.22)';
    g.fillRect(32 + i * 96, 310, 54, 5);
    g.fillStyle = 'rgba(12,7,5,0.55)';
    g.fillRect(28 + i * 96, 322, 62, 34);
  }
  // faint suspended lamps
  for (let i = 0; i < 3; i++) {
    const x = 100 + i * 156;
    const lg = g.createRadialGradient(x, 155, 2, x, 155, 28);
    lg.addColorStop(0, 'rgba(255,214,160,0.9)');
    lg.addColorStop(1, 'rgba(255,150,70,0)');
    g.fillStyle = lg;
    g.beginPath(); g.arc(x, 155, 30, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(255,200,140,0.3)';
    g.lineWidth = 2; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 145); g.stroke();
  }
  // reflected neon streaks on the glass
  const streaks = ['rgba(255,84,160,0.22)', 'rgba(58,214,255,0.25)', 'rgba(255,172,86,0.16)'];
  for (let i = 0; i < 8; i++) {
    g.strokeStyle = streaks[i % streaks.length];
    g.lineWidth = 2 + Math.random() * 5;
    g.beginPath();
    const x = Math.random() * 512;
    g.moveTo(x, 0);
    g.lineTo(x - 70 - Math.random() * 70, 512);
    g.stroke();
  }
  // glass sheen at the top
  const sheen = g.createLinearGradient(0, 0, 0, 170);
  sheen.addColorStop(0, 'rgba(150,210,235,0.18)');
  sheen.addColorStop(1, 'rgba(150,210,235,0)');
  g.fillStyle = sheen;
  g.fillRect(0, 0, 512, 170);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function makeInteriorTexture() {
  return canvasTexture(512, 256, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, '#4a2a16');
    grd.addColorStop(0.42, '#2a160d');
    grd.addColorStop(1, '#120a07');
    g.fillStyle = grd;
    g.fillRect(0, 0, w, h);
    // back wall panel divisions
    g.strokeStyle = 'rgba(10,6,4,0.65)';
    g.lineWidth = 4;
    for (let i = 1; i < 6; i++) {
      g.beginPath(); g.moveTo(i * w / 6, 0); g.lineTo(i * w / 6, h * 0.8); g.stroke();
    }
    // counters and shelves
    g.fillStyle = 'rgba(12,7,5,0.7)';
    g.fillRect(0, h * 0.62, w, h * 0.38);
    for (let i = 0; i < 7; i++) {
      g.fillStyle = 'rgba(255,170,100,0.16)';
      g.fillRect(20 + i * 70, h * 0.44, 40, 6);
      g.fillStyle = 'rgba(8,5,4,0.6)';
      g.fillRect(18 + i * 70, h * 0.48, 44, 22);
    }
    // hanging pendant lights
    for (let i = 0; i < 4; i++) {
      const x = 60 + i * 130;
      g.fillStyle = 'rgba(255,196,128,0.9)';
      g.beginPath(); g.arc(x, h * 0.18, 9, 0, Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(255,196,128,0.35)';
      g.lineWidth = 2; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h * 0.15); g.stroke();
    }
  });
}

function makeChalkboardTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 384;
  const g = c.getContext('2d');
  g.fillStyle = '#1d2521';
  g.fillRect(0, 0, 256, 384);
  g.strokeStyle = '#8b6a45';
  g.lineWidth = 10;
  g.strokeRect(8, 8, 240, 368);
  g.textAlign = 'center';
  g.fillStyle = '#e9ddc3';
  g.font = 'bold 42px Georgia, serif';
  g.fillText('CAFE', 128, 92);
  g.font = '22px Georgia, serif';
  g.fillText('OPEN LATE', 128, 132);
  g.strokeStyle = 'rgba(233,221,195,0.5)';
  g.lineWidth = 2;
  g.beginPath(); g.moveTo(50, 156); g.lineTo(206, 156); g.stroke();
  g.font = '19px Georgia, serif';
  g.fillStyle = '#d9c9a9';
  g.fillText('ESPRESSO', 128, 198);
  g.fillText('COLD BREW', 128, 226);
  g.fillText('NIGHT PLATE', 128, 254);
  g.font = 'italic 18px Georgia, serif';
  g.fillStyle = '#b9a98c';
  g.fillText('since 1987', 128, 330);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function makeGrimeTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 512;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 256, 512);
  // soot and dirt along the base of the wall
  const base = g.createLinearGradient(0, 360, 0, 512);
  base.addColorStop(0, 'rgba(18,12,10,0)');
  base.addColorStop(0.55, 'rgba(18,12,10,0.18)');
  base.addColorStop(1, 'rgba(12,8,7,0.42)');
  g.fillStyle = base;
  g.fillRect(0, 360, 256, 152);
  // vertical rain streaks
  for (let i = 0; i < 46; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 220;
    const h = 120 + Math.random() * 250;
    const a = 0.025 + Math.random() * 0.09;
    const grad = g.createLinearGradient(x, y, x, y + h);
    grad.addColorStop(0, `rgba(20,14,12,${a})`);
    grad.addColorStop(1, 'rgba(20,14,12,0)');
    g.fillStyle = grad;
    g.fillRect(x, y, 1 + Math.random() * 4, h);
  }
  // corner grime
  const left = g.createLinearGradient(0, 0, 54, 0);
  left.addColorStop(0, 'rgba(14,10,8,0.25)');
  left.addColorStop(1, 'rgba(14,10,8,0)');
  g.fillStyle = left;
  g.fillRect(0, 0, 54, 512);
  const right = g.createLinearGradient(256, 0, 202, 0);
  right.addColorStop(0, 'rgba(14,10,8,0.25)');
  right.addColorStop(1, 'rgba(14,10,8,0)');
  g.fillStyle = right;
  g.fillRect(202, 0, 54, 512);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  return tex;
}

function makeManholeTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 256, 256);
  const grd = g.createRadialGradient(112, 100, 8, 128, 128, 118);
  grd.addColorStop(0, '#4a4646');
  grd.addColorStop(0.65, '#2f2c30');
  grd.addColorStop(1, '#1a181c');
  g.fillStyle = grd;
  g.beginPath(); g.arc(128, 128, 116, 0, Math.PI * 2); g.fill();
  // raised rim
  g.strokeStyle = 'rgba(190,180,170,0.55)';
  g.lineWidth = 7;
  g.beginPath(); g.arc(128, 128, 108, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = 'rgba(0,0,0,0.7)';
  g.lineWidth = 3;
  g.beginPath(); g.arc(128, 128, 96, 0, Math.PI * 2); g.stroke();
  // diamond tread pattern
  g.save();
  g.translate(128, 128);
  g.rotate(Math.PI / 4);
  for (let i = -6; i <= 6; i++) {
    for (let j = -6; j <= 6; j++) {
      const x = i * 18 + (j % 2 ? 9 : 0);
      const y = j * 15;
      if (Math.hypot(x, y) > 84) continue;
      g.strokeStyle = 'rgba(196,184,168,0.22)';
      g.lineWidth = 2;
      g.strokeRect(x - 5, y - 4, 10, 8);
    }
  }
  g.restore();
  // rust and wear
  for (let i = 0; i < 90; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = Math.random() * 100;
    g.fillStyle = `rgba(${90 + Math.random() * 40},${40 + Math.random() * 24},22,${0.06 + Math.random() * 0.18})`;
    g.fillRect(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, 2 + Math.random() * 5, 2 + Math.random() * 4);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function makeDrainTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 256, 128);
  g.fillStyle = '#17161a';
  g.fillRect(8, 8, 240, 112);
  g.strokeStyle = '#514a48';
  g.lineWidth = 4;
  g.strokeRect(8, 8, 240, 112);
  g.fillStyle = '#09090c';
  for (let x = 22; x < 240; x += 18) {
    g.fillRect(x, 20, 8, 88);
  }
  g.strokeStyle = 'rgba(150,132,112,0.35)';
  g.lineWidth = 2;
  g.strokeRect(14, 14, 228, 100);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function makeBushTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 256, 256);
  for (let i = 0; i < 260; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = Math.sqrt(Math.random()) * 98;
    const x = 128 + Math.cos(a) * r;
    const y = 132 + Math.sin(a) * r * 0.82;
    const len = 7 + Math.random() * 15;
    const wid = 3 + Math.random() * 5;
    const hue = 118 + Math.random() * 42;
    const light = 18 + Math.random() * 20;
    g.save();
    g.translate(x, y);
    g.rotate(a + Math.PI / 2 + (Math.random() - 0.5) * 0.8);
    g.fillStyle = `hsla(${hue},${34 + Math.random() * 22}%,${light}%,${0.7 + Math.random() * 0.3})`;
    g.beginPath();
    g.ellipse(0, 0, wid, len, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = 'rgba(8,24,16,0.35)';
    g.lineWidth = 1;
    g.beginPath(); g.moveTo(0, -len * 0.8); g.lineTo(0, len * 0.8); g.stroke();
    g.restore();
  }
  // a few brighter tips catch the street light
  for (let i = 0; i < 45; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = Math.sqrt(Math.random()) * 88;
    g.fillStyle = `hsla(${122 + Math.random() * 30},42%,${30 + Math.random() * 18}%,0.55)`;
    g.beginPath();
    g.ellipse(128 + Math.cos(a) * r, 122 + Math.sin(a) * r * 0.78, 2 + Math.random() * 5, 5 + Math.random() * 9, a, 0, Math.PI * 2);
    g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function makeConcreteTexture() {
  return canvasTexture(512, 512, (g, w, h) => {
    g.fillStyle = '#6d6664';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 6000; i++) {
      const v = 70 + Math.random() * 55;
      g.fillStyle = `rgba(${v},${v * 0.97},${v * 0.94},${0.03 + Math.random() * 0.1})`;
      g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 4, 1 + Math.random() * 2);
    }
    g.strokeStyle = 'rgba(28,24,24,0.5)';
    g.lineWidth = 2;
    for (let i = 0; i <= 4; i++) {
      g.beginPath(); g.moveTo(i * 128, 0); g.lineTo(i * 128, h); g.stroke();
      g.beginPath(); g.moveTo(0, i * 128); g.lineTo(w, i * 128); g.stroke();
    }
    for (let i = 0; i < 14; i++) {
      g.strokeStyle = `rgba(22,18,18,${0.15 + Math.random() * 0.3})`;
      g.lineWidth = 1;
      g.beginPath();
      let x = Math.random() * w, y = Math.random() * h;
      g.moveTo(x, y);
      for (let k = 0; k < 4; k++) {
        x += (Math.random() - 0.5) * 60;
        y += (Math.random() - 0.5) * 60;
        g.lineTo(x, y);
      }
      g.stroke();
    }
    for (let i = 0; i < 12; i++) {
      g.fillStyle = `rgba(30,24,22,${0.04 + Math.random() * 0.12})`;
      g.beginPath();
      g.ellipse(Math.random() * w, Math.random() * h, 10 + Math.random() * 40, 6 + Math.random() * 22, Math.random(), 0, Math.PI * 2);
      g.fill();
    }
  }, 2, 16);
}

function makeLitWindowTexture(warm = true) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  const top = warm ? '#ffd2a2' : '#b8f1ff';
  const mid = warm ? '#ff9a58' : '#39b8d8';
  const bottom = warm ? '#3a180d' : '#0b2b36';
  const grd = g.createLinearGradient(0, 0, 0, 256);
  grd.addColorStop(0, top);
  grd.addColorStop(0.35, mid);
  grd.addColorStop(1, bottom);
  g.fillStyle = grd;
  g.fillRect(0, 0, 256, 256);
  // venetian blind slats
  g.fillStyle = 'rgba(20,12,8,0.22)';
  for (let y = 18; y < 210; y += 15) g.fillRect(0, y, 256, 2);
  // curtains / drapes at the sides
  g.fillStyle = warm ? 'rgba(74,32,18,0.55)' : 'rgba(10,36,46,0.55)';
  g.beginPath(); g.moveTo(0, 0); g.lineTo(56, 0); g.lineTo(38, 256); g.lineTo(0, 256); g.fill();
  g.beginPath(); g.moveTo(256, 0); g.lineTo(206, 0); g.lineTo(226, 256); g.lineTo(256, 256); g.fill();
  // room silhouettes: a chair / table / plant
  g.fillStyle = 'rgba(12,8,6,0.42)';
  g.fillRect(92, 170, 72, 8);
  g.fillRect(100, 178, 7, 52);
  g.fillRect(150, 178, 7, 52);
  g.fillRect(40, 150, 22, 50);
  g.beginPath(); g.arc(204, 145, 22, 0, Math.PI * 2); g.fill();
  // glass sheen
  const sheen = g.createLinearGradient(0, 0, 256, 120);
  sheen.addColorStop(0, 'rgba(255,255,255,0.16)');
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = sheen;
  g.fillRect(0, 0, 256, 120);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function makeWindowTexture() {
  return canvasTexture(256, 256, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, '#1a2e38');
    grd.addColorStop(0.55, '#0a151b');
    grd.addColorStop(1, '#050b10');
    g.fillStyle = grd;
    g.fillRect(0, 0, w, h);
    // reflected neon streaks in the glass
    const colors = ['rgba(255,92,168,0.2)', 'rgba(67,217,255,0.22)', 'rgba(255,180,92,0.14)'];
    for (let i = 0; i < 9; i++) {
      g.strokeStyle = colors[i % colors.length];
      g.lineWidth = 1 + Math.random() * 3;
      g.beginPath();
      const x = Math.random() * w;
      g.moveTo(x, 0);
      g.lineTo(x - 30 - Math.random() * 40, h);
      g.stroke();
    }
    // faint interior silhouettes
    g.fillStyle = 'rgba(2,6,9,0.55)';
    g.fillRect(0, h * 0.62, w, h * 0.38);
    for (let i = 0; i < 4; i++) g.fillRect(20 + i * 58, h * 0.42, 26, h * 0.3);
  });
}

function makeAwningGeometry(width, z, frontX = FRONT_X) {
  const g = new THREE.BufferGeometry();
  const half = width / 2;
  const positions = [
    frontX, 4.42, z - half,
    frontX, 4.42, z + half,
    frontX + 1.95, 4.02, z + half,
    frontX + 1.95, 4.02, z - half,
  ];
  const uvs = [0, 0, 1, 0, 1, 1, 0, 1];
  const normals = [];
  for (let i = 0; i < 4; i++) normals.push(0, 1, 0);
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  return g;
}

function makePuddle(x, z, sx, sz, rot) {
  const shape = new THREE.Shape();
  const n = 18;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const r = 0.72 + Math.sin(a * 4 + rot) * 0.14 + Math.sin(a * 7 + rot * 2) * 0.08;
    const px = Math.cos(a) * r * sx;
    const py = Math.sin(a) * r * sz;
    if (i === 0) shape.moveTo(px, py); else shape.lineTo(px, py);
  }
  const g = new THREE.ShapeGeometry(shape);
  g.rotateX(-Math.PI / 2);
  g.translate(x, 0.055, z);
  return g;
}

export function buildHeroBlock(root, { colliders = [] } = {}) {
  const rnd = mulberry32(20261130);
  const detailRnd = mulberry32(20261201);
  const group = new THREE.Group();
  group.name = 'hero-block';
  root.add(group);

  const stucco = makeStuccoTexture();
  const brick = makeBrickTexture();
  const stripes = makeStripeTexture();
  const windowTex = makeWindowTexture();
  const interiorTex = makeInteriorTexture();
  const storeGlassTex = makeStoreGlassTexture();
  const litWarmTex = makeLitWindowTexture(true);
  const litCoolTex = makeLitWindowTexture(false);
  const grimeTex = makeGrimeTexture();

  const wallMat = new THREE.MeshStandardMaterial({
    map: stucco, bumpMap: stucco, bumpScale: 0.05, color: 0xc6a98a, roughness: 0.93, metalness: 0.03,
  });
  const brickMat = new THREE.MeshStandardMaterial({
    map: brick, bumpMap: brick, bumpScale: 0.04, color: 0x9a6a58, roughness: 0.94, metalness: 0.025,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x2b2a33, roughness: 0.55, metalness: 0.32 });
  const creamMat = new THREE.MeshStandardMaterial({ color: 0xb49a78, roughness: 0.78, metalness: 0.04 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x241f2c, roughness: 0.64, metalness: 0.16 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x262a33, roughness: 0.55, metalness: 0.42, envMapIntensity: 0.6 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0c2028, metalness: 0.22, roughness: 0.14, clearcoat: 0.85, clearcoatRoughness: 0.12,
    transparent: true, opacity: 0.46, envMapIntensity: 1.15, side: THREE.DoubleSide,
  });
  const litWarm = new THREE.MeshStandardMaterial({
    map: litWarmTex, color: 0xffe0c4, emissive: 0xff8a4e, emissiveMap: litWarmTex,
    emissiveIntensity: 0.9, roughness: 0.4, metalness: 0.08,
  });
  const litCool = new THREE.MeshStandardMaterial({
    map: litCoolTex, color: 0xc8f4ff, emissive: 0x31b9dd, emissiveMap: litCoolTex,
    emissiveIntensity: 0.65, roughness: 0.35, metalness: 0.12,
  });
  const interiorMat = new THREE.MeshStandardMaterial({
    map: interiorTex, color: 0xf4d8c2, roughness: 0.68, emissive: 0xff8a4e,
    emissiveMap: interiorTex, emissiveIntensity: 0.62,
  });
  const darkWindowMat = new THREE.MeshStandardMaterial({
    map: windowTex, color: 0xd6e8f2, roughness: 0.18, metalness: 0.48, envMapIntensity: 1.45,
    emissive: 0x1b3a4a, emissiveIntensity: 0.55,
  });
  const storeGlassMat = new THREE.MeshStandardMaterial({
    map: storeGlassTex, roughness: 0.1, metalness: 0.55, envMapIntensity: 1.2,
    emissive: 0xffa06a, emissiveMap: storeGlassTex, emissiveIntensity: 0.22,
  });
  const awningMat = new THREE.MeshStandardMaterial({ map: stripes, color: 0xcbb7a4, roughness: 0.8, metalness: 0.02, side: THREE.DoubleSide });
  const grimeMat = new THREE.MeshBasicMaterial({
    map: grimeTex, transparent: true, opacity: 0.8, depthWrite: false,
    side: THREE.DoubleSide, toneMapped: false,
  });
  const neonCyan = neonMaterial(NEON.cyan, 2.2);
  const neonPink = neonMaterial(NEON.magenta, 2.0);
  const neonAmber = neonMaterial(NEON.amber, 2.2);

  const bags = {
    wall: [], brick: [], trim: [], cream: [], dark: [], metal: [], glass: [], darkWindow: [], storeGlass: [], litWarm: [], litCool: [], interior: [], awning: [], curb: [], cyan: [], pink: [], amber: [],
  };

  const push = (key, geo) => bags[key].push(geo);
  const box = (key, w, h, d, x, y, z, ry = 0, rz = 0) => push(key, flatBox(w, h, d, x, y, z, ry, rz));

  const windowBays = (z0, z1, floors, height, style) => {
    const w = z1 - z0;
    const count = Math.max(2, Math.round(w / 3.1));
    const bay = w / count;
    for (let f = 0; f < floors; f++) {
      const y = 6.1 + f * 3.15;
      if (y > height - 1.7) break;
      for (let i = 0; i < count; i++) {
        const z = z0 + bay * (i + 0.5);
        const lit = rnd() > 0.35;
        const key = lit ? (rnd() > 0.35 ? 'litWarm' : 'litCool') : 'darkWindow';
        box(key, 0.045, 1.75, 1.35, FRONT_X + 0.04, y, z);
        box('trim', 0.14, 0.1, 1.62, FRONT_X + 0.1, y + 0.94, z);
        box('trim', 0.14, 0.1, 1.62, FRONT_X + 0.1, y - 0.94, z);
        box('trim', 0.14, 1.95, 0.1, FRONT_X + 0.1, y, z - 0.72);
        box('trim', 0.14, 1.95, 0.1, FRONT_X + 0.1, y, z + 0.72);
        box('trim', 0.12, 0.05, 1.7, FRONT_X + 0.05, y - 1.02, z);
        if (style === 'brick' && f === 0) {
          // iron security bars on the first brick floor
          box('metal', 0.05, 1.7, 0.05, FRONT_X + 0.2, y, z - 0.45);
          box('metal', 0.05, 1.7, 0.05, FRONT_X + 0.2, y, z + 0.45);
          box('metal', 0.05, 0.05, 1.1, FRONT_X + 0.2, y + 0.55, z);
        }
        // A few window air-conditioners break up the flat facade at eye level.
        if (f > 0 && detailRnd() > 0.42) {
          const acY = y - 0.66;
          const acZ = z + (detailRnd() - 0.5) * 0.18;
          box('metal', 0.54, 0.36, 0.64, FRONT_X + 0.32, acY, acZ);
          box('dark', 0.02, 0.27, 0.48, FRONT_X + 0.6, acY, acZ);
          box('metal', 0.05, 0.52, 0.05, FRONT_X + 0.14, acY - 0.25, acZ - 0.29);
          box('metal', 0.05, 0.52, 0.05, FRONT_X + 0.14, acY - 0.25, acZ + 0.29);
        }
      }
    }
  };

  const storefront = (z0, z1, height, style) => {
    const w = z1 - z0;
    const bays = Math.max(2, Math.round(w / 5.2));
    const bay = w / bays;
    for (let i = 0; i < bays; i++) {
      const z = z0 + bay * (i + 0.5);
      const door = i === bays - 1 && style !== 'arcade';
      if (door) {
        box('dark', 0.1, 2.75, 1.15, FRONT_X + 0.03, 1.55, z);
        box('cream', 0.14, 0.12, 1.35, FRONT_X + 0.14, 3.02, z);
        box('cream', 0.14, 2.9, 0.1, FRONT_X + 0.14, 1.55, z - 0.62);
        box('cream', 0.14, 2.9, 0.1, FRONT_X + 0.14, 1.55, z + 0.62);
        box('metal', 0.08, 0.08, 0.36, FRONT_X + 0.2, 1.6, z + 0.38);
        // small step
        box('cream', 1.2, 0.12, 1.45, FRONT_X + 0.45, 0.07, z);
      } else {
        box('storeGlass', 0.06, 2.95, bay - 0.55, FRONT_X + 0.03, 2.0, z);
        box('metal', 0.06, 2.9, 0.055, FRONT_X + 0.1, 1.98, z - bay / 4);
        box('metal', 0.06, 2.9, 0.055, FRONT_X + 0.1, 1.98, z + bay / 4);
        box('metal', 0.06, 0.055, bay - 0.75, FRONT_X + 0.1, 2.88, z);
        box('trim', 0.16, 0.12, bay - 0.4, FRONT_X + 0.12, 3.55, z);
        box('trim', 0.16, 0.1, bay - 0.4, FRONT_X + 0.12, 0.42, z);
        box('trim', 0.16, 3.2, 0.12, FRONT_X + 0.12, 2.0, z - bay / 2 + 0.2);
        box('trim', 0.16, 3.2, 0.12, FRONT_X + 0.12, 2.0, z + bay / 2 - 0.2);
        // a warm interior strip behind the glass
        box('litWarm', 0.03, 0.16, bay - 0.8, FRONT_X + 0.07, 3.15, z);
        // individual striped awning over each storefront bay
        if (style !== 'arcade') {
          const aw = Math.max(2.6, bay - 1.25);
          const canopy = new THREE.Mesh(makeAwningGeometry(aw, z), awningMat);
          canopy.castShadow = false;
          canopy.receiveShadow = true;
          canopy.position.y = 0.02;
          group.add(canopy);
          box('awning', 0.04, 0.48, aw, FRONT_X + 1.92, 3.86, z);
          box('metal', 0.05, 0.05, aw, FRONT_X + 1.9, 3.6, z);
        }
      }
    }
    // top fascia / sign band
    box('dark', 0.34, 1.0, w - 0.6, FRONT_X + 0.05, 4.95, (z0 + z1) / 2);
    box('trim', 0.15, 0.07, w, FRONT_X + 0.04, 5.5, (z0 + z1) / 2);
    // a thin neon edge keeps the deep sign band from reading as a black void
    if (style === 'deco') box('pink', 0.035, 0.035, w - 0.7, FRONT_X + 0.23, 5.47, (z0 + z1) / 2);
    return { w, bay };
  };

  const fireEscape = (z, height) => {
    const levels = Math.min(3, Math.max(1, Math.floor((height - 4) / 3.2)));
    for (let l = 0; l < levels; l++) {
      const y = 5.8 + l * 3.15;
      box('metal', 1.25, 0.08, 3.4, FRONT_X + 0.68, y, z);
      box('metal', 0.08, 0.95, 3.4, FRONT_X + 1.28, y + 0.5, z);
      box('metal', 0.08, 0.95, 0.08, FRONT_X + 1.28, y + 0.5, z - 1.65);
      box('metal', 0.08, 0.95, 0.08, FRONT_X + 1.28, y + 0.5, z + 1.65);
      for (let i = -1; i <= 1; i++) box('metal', 0.05, 0.75, 0.05, FRONT_X + 1.28, y + 0.36, z + i * 0.7);
      // ladder segment between levels
      if (l < levels - 1) {
        box('metal', 0.06, 3.4, 0.06, FRONT_X + 1.0, y + 1.65, z - 1.0, 0, -0.12);
        box('metal', 0.06, 3.4, 0.06, FRONT_X + 1.0, y + 1.65, z + 1.0, 0, -0.12);
      }
    }
  };

  const roofline = (z0, z1, h, style) => {
    const w = z1 - z0;
    const cz = (z0 + z1) / 2;
    box('cream', 0.75, 0.36, w + 0.5, FRONT_X + 0.1, h + 0.1, cz);
    box('wall', 0.38, 0.95, w, FRONT_X + 0.05, h + 0.62, cz);
    if (style === 'deco') {
      box('cream', 0.5, 0.55, w * 0.52, FRONT_X + 0.12, h + 1.12, cz);
      box('cream', 0.5, 0.35, w * 0.3, FRONT_X + 0.12, h + 1.55, cz);
    }
    // rooftop AC / vents
    for (let i = 0; i < 2; i++) {
      const z = z0 + w * (0.3 + i * 0.4);
      box('metal', 1.45, 0.72, 1.05, CENTER_X + 2.2, h + 0.5, z);
      box('metal', 0.18, 0.18, 0.18, CENTER_X + 2.2, h + 0.92, z + 0.3);
    }
    // water tank on the brick block
    if (style === 'brick') {
      push('metal', cylinderGeo(0.8, 0.8, 1.6, CENTER_X + 3.3, h + 2.2, cz - 1.5, 10));
      box('metal', 0.1, 2.4, 0.1, CENTER_X + 3.3, h + 1.1, cz - 2.1);
      box('metal', 0.1, 2.4, 0.1, CENTER_X + 3.3, h + 1.1, cz - 0.9);
    }
  };

  const module = (z0, z1, h, style) => {
    const w = z1 - z0;
    const cz = (z0 + z1) / 2;
    box(style === 'brick' ? 'brick' : 'wall', DEPTH, h, w, CENTER_X, h / 2, cz);
    // baked-in dirt / contact darkening on the facade
    const grime = new THREE.Mesh(new THREE.PlaneGeometry(w, h), grimeMat);
    grime.rotation.y = Math.PI / 2;
    grime.position.set(FRONT_X + 0.012, h / 2, cz);
    grime.renderOrder = 1;
    group.add(grime);
    // plinth and pilasters
    box('dark', 0.5, 0.55, w + 0.2, FRONT_X + 0.1, 0.27, cz);
    const bays = Math.max(2, Math.round(w / 5.2));
    for (let i = 0; i <= bays; i++) {
      const z = z0 + (w / bays) * i;
      box('cream', 0.42, h - 0.8, 0.38, FRONT_X + 0.1, 5.2 + (h - 5.6) / 2, z);
    }
    // plinth caps
    box('cream', 0.5, 0.22, 0.58, FRONT_X + 0.1, 4.9, z0 + 0.3);
    box('cream', 0.5, 0.22, 0.58, FRONT_X + 0.1, 4.9, z1 - 0.3);
    // horizontal string courses break up the flat facade
    for (const y of [6.0, 9.1, 12.2]) {
      if (y < h - 1.1) box('trim', 0.1, 0.04, w, FRONT_X + 0.03, y - 1.15, cz);
    }
    windowBays(z0 + 2.0, z1 - 2.0, Math.floor((h - 5) / 3.15), h, style);
    storefront(z0 + 1.0, z1 - 1.0, h, style);
    roofline(z0, z1, h, style);
    if (style === 'brick') fireEscape(cz + w * 0.12, h);
    // drain pipes
    push('metal', cylinderGeo(0.075, 0.075, h - 0.7, FRONT_X + 0.22, (h - 0.7) / 2 + 0.35, z0 + 0.5, 8));
    push('metal', cylinderGeo(0.075, 0.075, h - 0.7, FRONT_X + 0.22, (h - 0.7) / 2 + 0.35, z1 - 0.5, 8));
    // wall sconces
    box('amber', 0.18, 0.6, 0.32, FRONT_X + 0.16, 3.55, z0 + w * 0.28);
    box('amber', 0.18, 0.6, 0.32, FRONT_X + 0.16, 3.55, z0 + w * 0.72);
    colliders.push({
      motion: 'static',
      shape: {
        kind: 'box',
        halfExtents: new THREE.Vector3(DEPTH / 2, h / 2, w / 2),
        position: new THREE.Vector3(CENTER_X, h / 2, cz),
      },
    });
  };

  // four modules along the west side of Ocean Drive
  module(-232, -208, 13.2, 'deco');
  module(-206, -180, 11.4, 'brick');
  module(-178, -156, 9.2, 'deco');
  module(-154, -138, 14.2, 'arcade');

  // concrete sidewalk slab with seams and curb for the hero block
  const sidewalkTex = makeConcreteTexture();
  const sidewalkMat = new THREE.MeshStandardMaterial({
    map: sidewalkTex, bumpMap: sidewalkTex, bumpScale: 0.025, color: 0xb0a29c, roughness: 0.86, metalness: 0.04,
  });
  const curbMat = new THREE.MeshStandardMaterial({
    map: sidewalkTex, bumpMap: sidewalkTex, bumpScale: 0.02, color: 0x453c36, roughness: 0.95, metalness: 0.01,
  });
  const walkGeo = new THREE.PlaneGeometry(9.2, 96);
  walkGeo.rotateX(-Math.PI / 2);
  const walk = new THREE.Mesh(walkGeo, sidewalkMat);
  walk.position.set(-17.9, 0.048, -185);
  walk.receiveShadow = true;
  walk.name = 'hero-sidewalk';
  group.add(walk);
  box('curb', 0.34, 0.18, 96, -13.2, 0.075, -185);

  // utility covers and storm drains break up the long concrete run
  const manholeMat = new THREE.MeshStandardMaterial({
    map: makeManholeTexture(), alphaTest: 0.3, roughness: 0.58, metalness: 0.46,
    polygonOffset: true, polygonOffsetFactor: -1,
  });
  const manholeGeo = new THREE.PlaneGeometry(1.35, 1.35);
  manholeGeo.rotateX(-Math.PI / 2);
  for (const [x, z, y, rot] of [
    [-17.0, -216.5, 0.058, 0.3],
    [-15.0, -173.5, 0.058, 1.1],
    [-8.2, -197.0, 0.016, 0.7],
  ]) {
    const cover = new THREE.Mesh(manholeGeo, manholeMat);
    cover.position.set(x, y, z);
    cover.rotation.y = rot;
    cover.receiveShadow = true;
    group.add(cover);
  }

  const drainMat = new THREE.MeshStandardMaterial({
    map: makeDrainTexture(), alphaTest: 0.28, roughness: 0.52, metalness: 0.62,
    polygonOffset: true, polygonOffsetFactor: -1,
  });
  const drainGeo = new THREE.PlaneGeometry(0.95, 0.44);
  drainGeo.rotateX(-Math.PI / 2);
  for (const z of [-207.5, -179.5, -151.5]) {
    const drain = new THREE.Mesh(drainGeo, drainMat);
    drain.position.set(-13.45, 0.061, z);
    drain.receiveShadow = true;
    group.add(drain);
  }

  // merge facade geometry by material to keep draw calls low
  const matByKey = {
    wall: wallMat, brick: brickMat, trim: trimMat, cream: creamMat, dark: darkMat,
    metal: metalMat, glass: glassMat, darkWindow: darkWindowMat, storeGlass: storeGlassMat, litWarm, litCool, interior: interiorMat, awning: awningMat, curb: curbMat,
    cyan: neonCyan, pink: neonPink, amber: neonAmber,
  };
  for (const [key, geos] of Object.entries(bags)) {
    if (!geos.length) continue;
    const mesh = new THREE.Mesh(mergeGeometries(geos, false), matByKey[key]);
    mesh.name = `hero-${key}`;
    mesh.castShadow = key !== 'glass' && key !== 'darkWindow' && key !== 'storeGlass' && key !== 'litWarm' && key !== 'litCool' && key !== 'interior';
    mesh.receiveShadow = key !== 'glass';
    group.add(mesh);
  }

  // vertical blade sign on the arcade
  const arcadeSign = new THREE.Mesh(
    new THREE.PlaneGeometry(2.5, 8.5),
    new THREE.MeshBasicMaterial({
      map: makeSignTexture('ARCADE', { vertical: true, sub: 'TOKEN · PLAY', color: '#2ce7ff' }),
      transparent: true, side: THREE.DoubleSide, depthWrite: false, toneMapped: false,
      color: new THREE.Color(1.8, 1.8, 1.8),
    }),
  );
  arcadeSign.position.set(FRONT_X + 0.95, 8.2, -146);
  arcadeSign.rotation.y = Math.PI / 2;
  arcadeSign.renderOrder = 4;
  group.add(arcadeSign);
  const signBacking = new THREE.Mesh(new THREE.BoxGeometry(0.45, 8.8, 2.9), darkMat);
  signBacking.position.set(FRONT_X + 0.45, 8.2, -146);
  signBacking.castShadow = true;
  group.add(signBacking);

  // horizontal sign over the diner
  const dinerSign = new THREE.Mesh(
    new THREE.PlaneGeometry(6.6, 2.0),
    new THREE.MeshBasicMaterial({
      map: makeSignTexture('CAFE', { sub: 'OPEN ALL NIGHT', color: '#ffb45c' }),
      transparent: true, side: THREE.DoubleSide, depthWrite: false, toneMapped: false,
      color: new THREE.Color(1.6, 1.6, 1.6),
    }),
  );
  dinerSign.position.set(FRONT_X + 0.52, 5.0, -167);
  dinerSign.rotation.y = Math.PI / 2;
  group.add(dinerSign);
  const dinerHalo = new THREE.Mesh(
    new THREE.PlaneGeometry(8.2, 3.4),
    new THREE.MeshBasicMaterial({
      map: makeGlowSprite('#ffb45c', 128), transparent: true, opacity: 0.11,
      blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
    }),
  );
  dinerHalo.position.set(FRONT_X + 0.38, 5.0, -167);
  dinerHalo.rotation.y = Math.PI / 2;
  dinerHalo.renderOrder = 3;
  group.add(dinerHalo);

  // hotel side sign on the brick block
  const motelSign = new THREE.Mesh(
    new THREE.PlaneGeometry(5.8, 1.7),
    new THREE.MeshBasicMaterial({
      map: makeSignTexture('PALMS', { sub: 'ROOMS · 24H', color: '#ff3f9e' }),
      transparent: true, side: THREE.DoubleSide, depthWrite: false, toneMapped: false,
      color: new THREE.Color(1.5, 1.5, 1.5),
    }),
  );
  motelSign.position.set(FRONT_X + 0.52, 5.1, -193);
  motelSign.rotation.y = Math.PI / 2;
  group.add(motelSign);

  // posters and small glowing notice boards
  const posterMats = [
    makePosterTexture('AFTER', 'DARK · 18+', '#ff3f9e'),
    makePosterTexture('VICE', 'BEACH CLUB', '#2ce7ff'),
    makePosterTexture('NIGHT', 'SHIFT · HIRING', '#ffb45c'),
  ].map((tex) => new THREE.MeshStandardMaterial({ map: tex, roughness: 0.42, metalness: 0.1, emissive: 0x120a18, emissiveIntensity: 0.4 }));
  const posterSpots = [
    [FRONT_X + 0.02, 7.2, -213, 1.15, 1.7],
    [FRONT_X + 0.02, 8.0, -201, 1.15, 1.7],
    [FRONT_X + 0.02, 7.0, -171, 1.15, 1.7],
    [FRONT_X + 0.02, 7.8, -160, 1.15, 1.7],
  ];
  posterSpots.forEach((p, i) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(p[3], p[4]), posterMats[i % posterMats.length]);
    mesh.position.set(p[0], p[1], p[2]);
    mesh.rotation.y = Math.PI / 2;
    group.add(mesh);
  });

  // sidewalk props -------------------------------------------------
  // The close-range props (bench / hydrant / trash can / street lamp) are a
  // small Blender-modelled GLB pack, instanced asynchronously below.
  const bollardMat = new THREE.MeshStandardMaterial({ color: 0xa98530, roughness: 0.46, metalness: 0.5 });
  for (let z = -226; z <= -146; z += 14) {
    const bollard = new THREE.Mesh(cylinderGeo(0.09, 0.12, 0.95, 0, 0, 0, 8), bollardMat);
    bollard.position.set(-14.9, 0.48, z);
    bollard.castShadow = true;
    group.add(bollard);
  }

  // The neon crates, trash-bag pile and A-frame board are now owned by
  // DestructibleSystem so every one of them can be shot apart.

  const planterMat = new THREE.MeshStandardMaterial({ color: 0x3b3d40, roughness: 0.66, metalness: 0.2 });
  const bushMat = new THREE.MeshStandardMaterial({
    map: makeBushTexture(), transparent: true, alphaTest: 0.16, side: THREE.DoubleSide,
    roughness: 0.86, metalness: 0.02, color: 0xd9e6d6, depthWrite: true,
  });
  const bushCoreMat = new THREE.MeshStandardMaterial({ color: 0x1d2d22, roughness: 0.95, metalness: 0.01 });
  const bushParts = [];
  const coreParts = [];
  for (const z of [-221, -198, -169]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.55, 0.75), planterMat);
    p.position.set(-16.8, 0.28, z);
    p.castShadow = p.receiveShadow = true;
    group.add(p);
    // a dark inner clump keeps the silhouette solid when cards are seen
    // edge-on or mip-mapped down in the distance
    const core = new THREE.IcosahedronGeometry(0.5, 1);
    core.scale(0.95, 0.62, 0.78);
    core.translate(-16.8, 0.7, z);
    coreParts.push(core);
    // crossed leaf cards instead of a pile of icosahedra: fuller silhouette,
    // one merged draw call and much less faceting in close-up.
    for (let i = 0; i < 10; i++) {
      const angle = (i / 10) * Math.PI;
      const g = new THREE.PlaneGeometry(0.95 + detailRnd() * 0.3, 0.62 + detailRnd() * 0.28);
      g.rotateY(angle + (detailRnd() - 0.5) * 0.24);
      g.rotateX((detailRnd() - 0.5) * 0.1);
      g.translate(
        -16.8 + (detailRnd() - 0.5) * 0.18,
        0.76 + detailRnd() * 0.18,
        z + (detailRnd() - 0.5) * 0.16,
      );
      bushParts.push(g);
    }
    const top = new THREE.PlaneGeometry(0.88, 0.66);
    top.rotateX(-Math.PI / 2);
    top.translate(-16.8, 0.97, z);
    bushParts.push(top);
  }
  const bushCore = new THREE.Mesh(mergeGeometries(coreParts, false), bushCoreMat);
  bushCore.name = 'hero-planter-core';
  bushCore.castShadow = false;
  bushCore.receiveShadow = true;
  group.add(bushCore);
  const bush = new THREE.Mesh(mergeGeometries(bushParts, false), bushMat);
  bush.name = 'hero-planter-foliage';
  bush.castShadow = false;
  bush.receiveShadow = true;
  group.add(bush);

  // wet road puddles with clearcoat + environment reflection
  const puddleMat = new THREE.MeshPhysicalMaterial({
    color: 0x120c1d, metalness: 0.16, roughness: 0.035, clearcoat: 1, clearcoatRoughness: 0.03,
    transparent: true, opacity: 0.72, envMapIntensity: 2.3, depthWrite: false,
  });
  const puddles = [
    [-9.5, -222, 3.4, 1.4, 0.4], [-6.8, -198, 2.4, 1.0, 1.1], [-11.8, -176, 3.8, 1.2, 0.8],
    [-7.2, -154, 2.2, 1.7, 2.0], [-16.9, -189, 2.0, 0.7, 0.2], [-15.8, -160, 2.6, 0.8, 1.6],
  ];
  for (const [x, z, sx, sz, rot] of puddles) {
    const mesh = new THREE.Mesh(makePuddle(x, z, sx, sz, rot), puddleMat);
    mesh.receiveShadow = true;
    mesh.renderOrder = 2;
    group.add(mesh);
  }

  // storefront light spill: cheap warm rectangles on the pavement
  const spillMat = new THREE.MeshBasicMaterial({
    map: makeGlowSprite('#ff9a64', 128), transparent: true, opacity: 0.34,
    blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
  });
  for (const z of [-220, -194, -168, -146]) {
    const spill = new THREE.Mesh(new THREE.PlaneGeometry(14, 9), spillMat);
    spill.rotation.x = -Math.PI / 2;
    spill.position.set(-18.5, 0.06, z);
    group.add(spill);
  }

  // long, low neon reflections on the damp sidewalk in front of the signs
  for (const [z, color, opacity] of [[-193, '#ff3f9e', 0.22], [-167, '#ffb45c', 0.18], [-146, '#2ce7ff', 0.18]]) {
    const mat = new THREE.MeshBasicMaterial({
      map: makeGlowSprite(color, 128), transparent: true, opacity,
      blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
    });
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 10), mat);
    glow.rotation.x = -Math.PI / 2;
    glow.position.set(-18.4, 0.064, z);
    glow.renderOrder = 3;
    group.add(glow);
  }

  // the same neon bleeds a little further onto the wet asphalt
  for (const [z, color, opacity] of [[-193, '#ff3f9e', 0.09], [-167, '#ffb45c', 0.075], [-146, '#2ce7ff', 0.075], [-196.5, '#ffb070', 0.06]]) {
    const mat = new THREE.MeshBasicMaterial({
      map: makeGlowSprite(color, 128), transparent: true, opacity,
      blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
    });
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 15), mat);
    glow.rotation.x = -Math.PI / 2;
    glow.position.set(-11.7, 0.013, z);
    glow.renderOrder = 3;
    group.add(glow);
  }

  // broad, low pools of storefront light across the empty lanes
  for (const [x, z, color, opacity, w, d] of [
    [-6.2, -216, '#ffb070', 0.052, 7.5, 3.6],
    [-8.6, -186, '#2ce7ff', 0.045, 6.2, 3.0],
    [-5.8, -158, '#ff3f9e', 0.04, 5.8, 2.8],
  ]) {
    const mat = new THREE.MeshBasicMaterial({
      map: makeGlowSprite(color, 128), transparent: true, opacity,
      blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
    });
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
    glow.rotation.x = -Math.PI / 2;
    glow.position.set(x, 0.012, z);
    glow.renderOrder = 3;
    group.add(glow);
  }

  // a few real lights so the hero facade and the player read at night
  for (const [x, y, z, color, intensity, dist] of [
    [-19.5, 4.2, -192, 0xffc4a0, 4.2, 12],
    [-19.5, 4.2, -164, 0xffb070, 4.8, 12],
    [-18.8, 3.4, -211, 0xffc4a0, 7.5, 9],
  ]) {
    const light = new THREE.PointLight(color, intensity, dist, 2);
    light.position.set(x, y, z);
    group.add(light);
  }

  // Close-range street furniture from the Blender prop pack. The pack is
  // instanced (shared geometry/materials) and loaded asynchronously so the
  // rest of the block can render immediately.
  colliders.push(
    {
      motion: 'static',
      shape: {
        kind: 'box',
        halfExtents: new THREE.Vector3(0.32, 0.47, 0.98),
        position: new THREE.Vector3(-16.35, 0.47, -211),
      },
    },
    {
      motion: 'static',
      shape: {
        kind: 'box',
        halfExtents: new THREE.Vector3(0.2, 0.34, 0.2),
        position: new THREE.Vector3(-16.4, 0.34, -205),
      },
    },
    {
      motion: 'static',
      shape: {
        kind: 'box',
        halfExtents: new THREE.Vector3(0.33, 0.5, 0.33),
        position: new THREE.Vector3(-15.8, 0.5, -176.5),
      },
    },
    {
      motion: 'static',
      shape: {
        kind: 'box',
        halfExtents: new THREE.Vector3(0.22, 0.12, 0.22),
        position: new THREE.Vector3(-17.6, 0.12, -196.5),
      },
    },
  );

  const propRoot = new THREE.Group();
  propRoot.name = 'hero-prop-pack';
  group.add(propRoot);

  new GLTFLoader().load(heroPropsUrl, (gltf) => {
    const sources = {};
    for (const name of ['Bench', 'Hydrant', 'TrashCan', 'StreetLamp']) {
      const found = gltf.scene.getObjectByName(name);
      if (found) sources[name] = found;
    }
    const place = (name, x, z, rotY = 0) => {
      const src = sources[name];
      if (!src) return;
      const obj = src.clone(true);
      obj.position.set(x, 0.05, z);
      obj.rotation.y = rotY;
      obj.traverse((o) => {
        if (!o.isMesh) return;
        o.castShadow = true;
        o.receiveShadow = true;
        if (name === 'Bench') {
          // a duller cast-iron response so the frame does not collapse into
          // a black silhouette against the night pavement
          if (Array.isArray(o.material)) o.material = o.material.map((m) => m?.clone() ?? m);
          else if (o.material) o.material = o.material.clone();
        }
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of mats) {
          if (!m) continue;
          if (name === 'Bench' && m.name === 'CastIron') {
            m.color.set(0x4a4c52);
            m.metalness = 0.26;
            m.roughness = 0.56;
          }
          m.envMapIntensity = 1.15;
          if (m.map) m.map.anisotropy = 8;
          m.needsUpdate = true;
        }
      });
      propRoot.add(obj);
    };

    place('Bench', -16.35, -211, -Math.PI / 2);
    place('Hydrant', -16.4, -205);
    place('TrashCan', -15.8, -176.5);
    place('StreetLamp', -17.6, -196.5);

    // warm bulb + local pool for the lamp head
    const bulb = new THREE.PointLight(0xffb070, 7.5, 10, 2);
    bulb.position.set(-16.4, 4.0, -196.5);
    propRoot.add(bulb);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: makeGlowSprite('#ffbd7a', 128),
      color: 0xffffff, transparent: true, opacity: 0.8,
      blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
    }));
    halo.position.set(-16.4, 3.98, -196.5);
    halo.scale.set(2.0, 2.0, 1);
    propRoot.add(halo);
  }, undefined, (err) => {
    console.warn('[NEON VICE] hero prop pack failed to load', err);
  });

  return { group, frontX: FRONT_X, modules: 4 };
}
