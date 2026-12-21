/* MUA-TUM : scène 3D pilotée par le défilement.
   Un colis en carton réaliste (relief, ruban MUA-TUM, étiquette) et un téléphone qui montre l'app.
   Objets et caméra pilotés par le défilement, technique inspirée de la démo Codrops « Cinematic 3D Scroll » (licence MIT). */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const MT = window.MT || { p: { hero: 0, mani: 0, feat: 0, steps: 0 }, mx: 0, my: 0 };
const canvas = document.getElementById('scene');

const GREEN = '#90C162', GREEN_D = '#2E5214', INK = '#171717';
let SYMBOL = null; // symbole MUA-TUM (img/symbole.png)
let CARTON = null; // vraie photo de carton (Pexels, img/carton.jpg)
function stamp(g, x, y, size, alpha) { if (!SYMBOL) return; g.save(); g.globalAlpha = alpha; g.drawImage(SYMBOL, x - size / 2, y - size / 2, size, size); g.restore(); }
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const seg = (p, a, b) => clamp((p - a) / (b - a), 0, 1);
const ease = t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const lerp = (a, b, t) => a + (b - a) * t;
const FONT = '"Inter Tight","Inter",system-ui,Arial,sans-serif';

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
} catch (e) { canvas.style.display = 'none'; MT.sceneReady = true; throw e; }
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = false;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(renderer), .04).texture;
scene.environmentIntensity = .38;
scene.add(new THREE.HemisphereLight(0xfff8ee, 0x5f7f45, .3));

const camera = new THREE.PerspectiveCamera(28, 1, .1, 100);
const key = new THREE.DirectionalLight(0xfff1de, 3.6);
key.position.set(1.5, 10, 3.5);
const front = new THREE.DirectionalLight(0xffffff, .9); front.position.set(-3, 2, 8); scene.add(front);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 25 });
key.shadow.radius = 8; key.shadow.bias = -.0004; key.shadow.normalBias = .02;
scene.add(key);
const rim = new THREE.DirectionalLight(0xdfffee, 1.1); rim.position.set(-5, 3, -4); scene.add(rim);

/* ---------- textures dessinées ---------- */
function cv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function colorTex(c) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
function dataTex(c) { const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t; }
let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

function normalFromHeight(hc, strength) {
  const w = hc.width, h = hc.height;
  const src = hc.getContext('2d').getImageData(0, 0, w, h).data;
  const [nc, ng] = cv(w, h);
  const out = ng.createImageData(w, h), d = out.data;
  const H = (x, y) => src[(Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))) * 4] / 255;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (H(x - 1, y) - H(x + 1, y)) * strength, dy = (H(x, y - 1) - H(x, y + 1)) * strength;
    const l = Math.hypot(dx, dy, 1), i = (y * w + x) * 4;
    d[i] = (dx / l * .5 + .5) * 255; d[i + 1] = (-dy / l * .5 + .5) * 255; d[i + 2] = (1 / l * .5 + .5) * 255; d[i + 3] = 255;
  }
  ng.putImageData(out, 0, 0);
  return nc;
}

function logoMark(g, x, y, r, fillC, arrowC) {
  g.fillStyle = fillC; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  g.strokeStyle = arrowC; g.lineWidth = r * .2; g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(x - r * .44, y); g.lineTo(x + r * .32, y); g.stroke();
  g.beginPath(); g.moveTo(x + .02 * r, y - r * .34); g.lineTo(x + r * .36, y); g.lineTo(x + .02 * r, y + r * .34); g.stroke();
}

/* Une face de carton : couleur, rugosité et relief dessinés ensemble. */
function cardboardFace(kind, w, h) {
  const [cc, c] = cv(w, h), [rc, r] = cv(w, h), [hc, hg] = cv(w, h);
  r.fillStyle = 'rgb(228,228,228)'; r.fillRect(0, 0, w, h);
  hg.fillStyle = 'rgb(128,128,128)'; hg.fillRect(0, 0, w, h);
  const V = { side: 1, top: 2, bottom: 3, front: 0, back: 4 }[kind] || 0;
  if (CARTON) { // photo réelle de carton : couleur et relief viennent de la même image
    const sw = CARTON.width, sh = CARTON.height, ar = w / h;
    let cw = sw, ch = sw / ar; if (ch > sh) { ch = sh; cw = sh * ar; }
    const ox = [0, .35, .7, .15, .55][V] * (sw - cw), oy = [.25, .8, .45, 1, .05][V] * (sh - ch);
    const draw = g => { g.save(); if (V % 2) { g.translate(w, 0); g.scale(-1, 1); } g.drawImage(CARTON, ox, oy, cw, ch, 0, 0, w, h); g.restore(); };
    draw(c);
    c.save(); c.globalCompositeOperation = 'soft-light'; c.fillStyle = 'rgba(226,168,96,.35)'; c.fillRect(0, 0, w, h); c.restore();
    hg.save(); hg.filter = 'grayscale(1) contrast(1.9)'; draw(hg); hg.restore();
    hg.save(); hg.globalAlpha = .55; hg.fillStyle = 'rgb(128,128,128)'; hg.fillRect(0, 0, w, h); hg.restore();
  } else {
    c.fillStyle = '#B98C52'; c.fillRect(0, 0, w, h);
  }
  const fl = Math.max(6, Math.round(Math.max(w, h) / 140)); // cannelures très légères sous la surface
  hg.save(); hg.globalAlpha = .35;
  for (let x = 0; x < w; x += fl) {
    const g = hg.createLinearGradient(x, 0, x + fl, 0);
    g.addColorStop(0, '#787878'); g.addColorStop(.5, '#8a8a8a'); g.addColorStop(1, '#787878');
    hg.fillStyle = g; hg.fillRect(x, 0, fl, h);
  }
  hg.restore();
  const vg = c.createRadialGradient(w / 2, h / 2, Math.min(w, h) * .3, w / 2, h / 2, Math.hypot(w, h) * .56);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(70,40,15,.12)');
  c.fillStyle = vg; c.fillRect(0, 0, w, h);

  // bords écrasés et usés : bandes sombres, liseré clair, relief plus bas
  const e = Math.max(8, Math.min(w, h) * .03);
  const edge = (x0, y0, x1, y1, rx, ry, rw, rh) => {
    const g = c.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, 'rgba(70,42,15,.32)'); g.addColorStop(.22, 'rgba(255,232,196,.08)'); g.addColorStop(1, 'rgba(85,50,18,0)');
    c.fillStyle = g; c.fillRect(rx, ry, rw, rh);
    const hgr = hg.createLinearGradient(x0, y0, x1, y1);
    hgr.addColorStop(0, 'rgba(70,70,70,.9)'); hgr.addColorStop(1, 'rgba(128,128,128,0)');
    hg.fillStyle = hgr; hg.fillRect(rx, ry, rw, rh);
  };
  edge(0, 0, e, 0, 0, 0, e, h); edge(w, 0, w - e, 0, w - e, 0, e, h);
  edge(0, 0, 0, e, 0, 0, w, e); edge(0, h, 0, h - e, 0, h - e, w, e);
  for (let i = 0; i < 40; i++) { // petites éraflures sur les arêtes
    const side = rnd() * 4 | 0, t = rnd();
    const x = side === 0 ? rnd() * e : side === 1 ? w - rnd() * e : t * w;
    const y = side === 2 ? rnd() * e : side === 3 ? h - rnd() * e : t * h;
    c.fillStyle = `rgba(${rnd() < .5 ? '240,215,170' : '90,55,22'},${.15 + rnd() * .25})`;
    c.beginPath(); c.ellipse(x, y, 2 + rnd() * 7, 1 + rnd() * 3, rnd() * 3, 0, 7); c.fill();
  }
  if (kind !== 'top') { // ombre douce vers le bas
    const g = c.createLinearGradient(0, h * .6, 0, h);
    g.addColorStop(0, 'rgba(40,22,8,0)'); g.addColorStop(1, 'rgba(40,22,8,.2)');
    c.fillStyle = g; c.fillRect(0, h * .6, w, h * .4);
  }
  if (false) { // pli léger
    hg.strokeStyle = 'rgba(95,95,95,.7)'; hg.lineWidth = 3;
    hg.beginPath(); hg.moveTo(w * .1, h * .95); hg.quadraticCurveTo(w * .35, h * .7, w * .32, h * .45); hg.stroke();
    c.strokeStyle = 'rgba(90,55,20,.12)'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(w * .1, h * .95); c.quadraticCurveTo(w * .35, h * .7, w * .32, h * .45); c.stroke();
  }

  // ruban adhésif imprimé MUA-TUM (brillant, légèrement en relief)
  const tape = (x, y, tw, th, vertical, cutEnd) => {
    c.save();
    c.beginPath(); // bout coupé en dents de scie, comme un vrai dévidoir
    if (vertical && cutEnd) {
      const tooth = tw / 14; c.moveTo(x, y); c.lineTo(x + tw, y); c.lineTo(x + tw, y + th);
      for (let k = 14; k >= 0; k--) c.lineTo(x + k * tooth, y + th - (k % 2 ? tooth * .7 : 0));
      c.closePath();
    } else c.rect(x, y, tw, th);
    c.save(); c.shadowColor = 'rgba(40,25,10,.28)'; c.shadowBlur = 3; c.fillStyle = 'rgba(138,190,93,.94)'; c.fill(); c.restore();
    c.clip();
    const sh = c.createLinearGradient(x, y, vertical ? x + tw : x, vertical ? y : y + th);
    sh.addColorStop(0, 'rgba(255,255,255,.22)'); sh.addColorStop(.12, 'rgba(255,255,255,.04)'); sh.addColorStop(.88, 'rgba(0,0,0,.02)'); sh.addColorStop(1, 'rgba(0,0,0,.18)');
    c.fillStyle = sh; c.fillRect(x, y, tw, th);
    for (let k = 0; k < 9; k++) { // petits plis du ruban
      const t0 = rnd(), a = .05 + rnd() * .09;
      c.strokeStyle = `rgba(255,255,255,${a})`; c.lineWidth = 1 + rnd() * 1.5;
      c.beginPath();
      if (vertical) { const yy = y + t0 * th; c.moveTo(x, yy); c.lineTo(x + tw, yy + (rnd() - .5) * tw * .4); }
      else { const xx = x + t0 * tw; c.moveTo(xx, y); c.lineTo(xx + (rnd() - .5) * th * .4, y + th); }
      c.stroke();
    }
    c.translate(x + tw / 2, y + th / 2); if (vertical) c.rotate(-Math.PI / 2);
    const len = vertical ? th : tw, size = (vertical ? tw : th) * .3;
    c.fillStyle = 'rgba(255,255,255,.9)'; c.font = `800 ${size}px ${FONT}`; c.textBaseline = 'middle';
    const unit = 'MUA-TUM   •   ', uw = c.measureText(unit).width;
    for (let p = -len / 2 - uw * .3; p < len / 2 + uw; p += uw) c.fillText(unit, p, 0);
    c.restore();
    r.fillStyle = 'rgb(70,70,70)'; r.fillRect(x, y, tw, th);
    hg.fillStyle = 'rgb(146,146,146)'; hg.fillRect(x, y, tw, th);
  };

  if (kind === 'top') {
    hg.fillStyle = 'rgb(70,70,70)'; hg.fillRect(0, h / 2 - 2, w, 4); // jointure des rabats
    tape(0, h * .5 - h * .13, w, h * .26, false);
  }
  if (kind === 'side') {
    const tw = w * .26;
    tape(w / 2 - tw / 2, 0, tw, h * .3, true, true);
    stamp(c, w * .5, h * .67, h * .36, .9);
  }
  if (kind === 'front' || kind === 'back') {
    c.save(); c.globalAlpha = .9; // marquage tamponné, encre verte
    stamp(c, w * .085, h * .15, h * .17, 1);
    c.fillStyle = GREEN_D; c.font = `800 ${h * .085}px ${FONT}`; c.textBaseline = 'middle';
    c.fillText('MUA-TUM', w * .085 + h * .095, h * .155);
    c.font = `600 ${h * .038}px ${FONT}`; c.fillText('Vos colis, sans détour.', w * .05, h * .26);
    c.strokeStyle = 'rgba(40,25,10,.82)'; c.lineWidth = h * .013; c.lineCap = 'round'; c.lineJoin = 'round';
    for (let k = 0; k < 2; k++) {
      const x = w * .07 + k * h * .075, y = h * .7;
      c.beginPath(); c.moveTo(x, y + h * .14); c.lineTo(x, y); c.moveTo(x - h * .032, y + h * .038); c.lineTo(x, y); c.lineTo(x + h * .032, y + h * .038); c.stroke();
    }
    c.fillStyle = 'rgba(40,25,10,.82)'; c.fillRect(w * .05, h * .87, h * .18, h * .013);
    c.restore();
  }
  if (kind === 'front') { // étiquette d'expédition
    const lx = w * .5, ly = h * .14, lw = w * .43, lh = h * .7;
    c.save(); c.shadowColor = 'rgba(0,0,0,.2)'; c.shadowBlur = 10; c.shadowOffsetY = 3; c.fillStyle = '#FBFAF6'; c.fillRect(lx, ly, lw, lh); c.restore();
    const p = lw * .07;
    c.fillStyle = GREEN; c.fillRect(lx, ly, lw, lh * .17);
    c.fillStyle = '#fff'; c.beginPath(); c.arc(lx + p + lh * .05, ly + lh * .085, lh * .058, 0, 7); c.fill();
    stamp(c, lx + p + lh * .05, ly + lh * .085, lh * .1, 1);
    c.fillStyle = INK; c.font = `800 ${lh * .075}px ${FONT}`; c.textBaseline = 'middle';
    c.fillText('MUA-TUM', lx + p + lh * .125, ly + lh * .088);
    c.textBaseline = 'alphabetic';
    c.fillStyle = '#7A847E'; c.font = `600 ${lh * .036}px ${FONT}`;
    c.fillText('DÉPART', lx + p, ly + lh * .26); c.fillText('ARRIVÉE', lx + p, ly + lh * .42);
    c.fillStyle = INK; c.font = `700 ${lh * .055}px ${FONT}`;
    c.fillText('Votre porte', lx + p, ly + lh * .32); c.fillText('La sienne', lx + p, ly + lh * .48);
    c.fillStyle = '#E3E8E4'; c.fillRect(lx + p, ly + lh * .53, lw - 2 * p, 2);
    let bx = lx + p; const by = ly + lh * .59, bh = lh * .24;
    while (bx < lx + lw - p - 6) { const bw = [2, 2, 3, 5][rnd() * 4 | 0]; c.fillStyle = INK; c.fillRect(bx, by, bw, bh); bx += bw + 2 + (rnd() * 3 | 0); }
    c.font = `600 ${lh * .036}px ${FONT}`; c.fillText('MT 2027 0214 75', lx + p, ly + lh * .92);
    r.fillStyle = 'rgb(140,140,140)'; r.fillRect(lx, ly, lw, lh);
    hg.fillStyle = 'rgb(140,140,140)'; hg.fillRect(lx, ly, lw, lh);
  }

  return { map: colorTex(cc), roughnessMap: dataTex(rc), normalMap: dataTex(normalFromHeight(hc, 2.6)) };
}

/* ---------- colis ---------- */
const BX = 2.4, BY = 1.55, BZ = 1.6;
const parcel = new THREE.Group(); scene.add(parcel);
function makeParcel() {
  const geo = new RoundedBoxGeometry(BX, BY, BZ, 4, .028);
  const px = 500;
  const f = {
    side: cardboardFace('side', BZ * px | 0, BY * px | 0),
    top: cardboardFace('top', BX * px | 0, BZ * px | 0),
    bottom: cardboardFace('bottom', BX * px | 0, BZ * px | 0),
    front: cardboardFace('front', BX * px | 0, BY * px | 0),
    back: cardboardFace('back', BX * px | 0, BY * px | 0),
  };
  const mk = t => new THREE.MeshPhysicalMaterial({
    map: t.map, roughnessMap: t.roughnessMap, normalMap: t.normalMap, normalScale: new THREE.Vector2(.9, .9),
    roughness: 1, metalness: 0, sheen: .22, sheenRoughness: .9, sheenColor: new THREE.Color('#f1d7ad'), envMapIntensity: .8,
  });
  const mesh = new THREE.Mesh(geo, [mk(f.side), mk(f.side), mk(f.top), mk(f.bottom), mk(f.front), mk(f.back)]);
  mesh.castShadow = true; mesh.receiveShadow = true;
  parcel.add(mesh);
}

/* ---------- deux téléphones : app client et app Pro ---------- */
function roundedRect(w, h, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s;
}
function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

function mapBase(g, W, H, top, bottom) {
  g.fillStyle = '#E6ECE4'; g.fillRect(0, top, W, bottom - top);
  g.fillStyle = '#D6EAC4'; g.beginPath(); g.ellipse(W * .85, top + (bottom - top) * .3, W * .22, H * .07, .4, 0, 7); g.fill();
  g.fillStyle = '#CFE0EC'; g.beginPath(); g.ellipse(W * .05, top + (bottom - top) * .85, W * .25, H * .06, -.2, 0, 7); g.fill();
  g.strokeStyle = '#fff'; g.lineCap = 'round';
  const Y = v => top + v * (bottom - top);
  [[[0, .2], [1, .45]], [[0, .7], [1, .35]], [[.2, 0], [.46, 1]], [[.72, 0], [.6, 1]], [[0, .9], [1, .8]], [[.05, .45], [.4, .95]]]
    .forEach(([a, b], i) => { g.lineWidth = W * (i < 3 ? .04 : .022); g.beginPath(); g.moveTo(a[0] * W, Y(a[1])); g.lineTo(b[0] * W, Y(b[1])); g.stroke(); });
  return Y;
}
function statusBar(g, W, H, dark) {
  g.fillStyle = dark ? INK : '#fff'; g.font = `600 ${W * .045}px ${FONT}`; g.textBaseline = 'middle'; g.textAlign = 'left';
  g.fillText('9:41', W * .1, H * .035);
  rr(g, W * .78, H * .028, W * .11, H * .014, 6); g.fill();
  g.fillStyle = INK; rr(g, W * .35, H * .018, W * .3, H * .036, H * .018); g.fill();
}
function clientScreen(W, H) {
  const [c, g] = cv(W, H);
  g.fillStyle = '#F2F5F0'; g.fillRect(0, 0, W, H);
  const Y = mapBase(g, W, H, 0, H * .64);
  g.strokeStyle = GREEN_D; g.lineWidth = W * .024; g.lineJoin = 'round'; g.lineCap = 'round';
  g.beginPath(); g.moveTo(W * .24, Y(.78)); g.lineTo(W * .33, Y(.58)); g.lineTo(W * .55, Y(.53)); g.lineTo(W * .66, Y(.33)); g.lineTo(W * .79, Y(.23)); g.stroke();
  g.fillStyle = '#fff'; g.beginPath(); g.arc(W * .24, Y(.78), W * .04, 0, 7); g.fill(); g.lineWidth = W * .016; g.stroke();
  g.fillStyle = 'rgba(144,193,98,.35)'; g.beginPath(); g.arc(W * .55, Y(.53), W * .09, 0, 7); g.fill();
  g.fillStyle = GREEN; g.beginPath(); g.arc(W * .55, Y(.53), W * .045, 0, 7); g.fill();
  stamp(g, W * .55, Y(.53), W * .07, 1);
  g.fillStyle = INK; g.beginPath(); g.arc(W * .79, Y(.2), W * .035, 0, 7); g.fill();
  statusBar(g, W, H, true);
  g.fillStyle = '#fff'; rr(g, 0, H * .6, W, H * .44, W * .08); g.fill();
  g.fillStyle = '#D8DDD9'; rr(g, W * .42, H * .615, W * .16, H * .007, 4); g.fill();
  g.textBaseline = 'alphabetic'; g.textAlign = 'left';
  g.fillStyle = '#5F6862'; g.font = `500 ${W * .046}px ${FONT}`; g.fillText('Votre colis est en route', W * .08, H * .675);
  g.fillStyle = INK; g.font = `800 ${W * .086}px ${FONT}`; g.fillText('Arrivée vers 14 h 20', W * .08, H * .728);
  g.fillStyle = '#E6EAE7'; rr(g, W * .08, H * .752, W * .84, H * .012, 6); g.fill();
  g.fillStyle = GREEN; rr(g, W * .08, H * .752, W * .58, H * .012, 6); g.fill();
  g.fillStyle = '#F1F4EF'; rr(g, W * .08, H * .785, W * .84, H * .095, W * .04); g.fill();
  g.fillStyle = '#6B4B36'; g.beginPath(); g.arc(W * .17, H * .832, W * .055, 0, 7); g.fill();
  g.fillStyle = INK; g.font = `700 ${W * .05}px ${FONT}`; g.fillText('Votre livreur', W * .26, H * .826);
  g.fillStyle = '#5F6862'; g.font = `500 ${W * .04}px ${FONT}`; g.fillText('Identifié · à moto', W * .26, H * .855);
  g.fillStyle = GREEN; rr(g, W * .08, H * .9, W * .84, H * .062, H * .031); g.fill();
  g.fillStyle = INK; g.font = `700 ${W * .05}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Suivre en direct', W * .5, H * .931);
  return colorTex(c);
}
function proScreen(W, H) {
  const [c, g] = cv(W, H);
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
  // en-tête vert de l'app Pro
  g.fillStyle = GREEN; g.fillRect(0, 0, W, H * .2);
  statusBar(g, W, H, true);
  g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  g.fillStyle = INK; g.font = `500 ${W * .045}px ${FONT}`; g.fillText('MUA-TUM Pro', W * .08, H * .11);
  g.font = `800 ${W * .08}px ${FONT}`; g.fillText('Vous êtes en ligne', W * .08, H * .165);
  g.fillStyle = '#fff'; rr(g, W * .76, H * .125, W * .16, H * .04, H * .02); g.fill();
  g.fillStyle = GREEN_D; g.beginPath(); g.arc(W * .8, H * .145, W * .018, 0, 7); g.fill();
  const Y = mapBase(g, W, H, H * .2, H * .58);
  g.strokeStyle = INK; g.lineWidth = W * .02; g.lineJoin = 'round'; g.lineCap = 'round'; g.setLineDash([W * .03, W * .025]);
  g.beginPath(); g.moveTo(W * .3, Y(.8)); g.lineTo(W * .42, Y(.55)); g.lineTo(W * .62, Y(.45)); g.lineTo(W * .7, Y(.25)); g.stroke(); g.setLineDash([]);
  g.fillStyle = INK; g.beginPath(); g.arc(W * .3, Y(.8), W * .035, 0, 7); g.fill();
  g.fillStyle = GREEN; g.beginPath(); g.arc(W * .7, Y(.25), W * .05, 0, 7); g.fill(); stamp(g, W * .7, Y(.25), W * .075, 1);
  // carte de course
  g.fillStyle = '#fff'; rr(g, W * .05, H * .55, W * .9, H * .41, W * .06); g.fill();
  g.strokeStyle = '#E4E8E3'; g.lineWidth = 3; g.stroke();
  g.fillStyle = GREEN_D; g.font = `700 ${W * .042}px ${FONT}`; g.fillText('NOUVELLE COURSE', W * .11, H * .605);
  g.fillStyle = INK; g.font = `800 ${W * .085}px ${FONT}`; g.fillText('2,1 km · 1 colis', W * .11, H * .66);
  const row = (y, dot, t1, t2) => {
    g.fillStyle = dot; g.beginPath(); g.arc(W * .14, y, W * .025, 0, 7); g.fill();
    g.fillStyle = '#5F6862'; g.font = `500 ${W * .038}px ${FONT}`; g.fillText(t1, W * .2, y - H * .006);
    g.fillStyle = INK; g.font = `700 ${W * .047}px ${FONT}`; g.fillText(t2, W * .2, y + H * .022);
  };
  row(H * .715, INK, 'Récupération', 'Porte de l\'expéditeur');
  g.fillStyle = '#D8DDD9'; g.fillRect(W * .138, H * .73, 3, H * .04);
  row(H * .79, GREEN, 'Livraison', 'Porte du destinataire');
  g.fillStyle = INK; rr(g, W * .1, H * .86, W * .8, H * .065, H * .032); g.fill();
  g.fillStyle = '#fff'; g.font = `700 ${W * .05}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Accepter la course', W * .5, H * .893);
  return colorTex(c);
}
function makePhone(screenTex, bodyColor, metal) {
  const grp = new THREE.Group();
  const PW = 1.0, PH = 2.06, PR = .17, PD = .09;
  const body = new THREE.Mesh(
    new THREE.ExtrudeGeometry(roundedRect(PW, PH, PR), { depth: PD, bevelEnabled: true, bevelThickness: .035, bevelSize: .03, bevelSegments: 8, curveSegments: 24 }),
    new THREE.MeshPhysicalMaterial({ color: bodyColor, metalness: metal, roughness: .3, clearcoat: 1, clearcoatRoughness: .12 })
  );
  body.geometry.translate(0, 0, -PD / 2);
  body.castShadow = true; grp.add(body);
  const glass = new THREE.Mesh(new THREE.ShapeGeometry(roundedRect(PW - .01, PH - .01, PR - .01), 24),
    new THREE.MeshPhysicalMaterial({ color: '#030504', roughness: .04, metalness: 0, clearcoat: 1, clearcoatRoughness: .02 }));
  glass.position.z = PD / 2 + .036; grp.add(glass);
  const sw = PW - .085, sh = PH - .085;
  const sg = new THREE.ShapeGeometry(roundedRect(sw, sh, PR - .045), 24);
  const pos = sg.attributes.position, uv = sg.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / sw + .5, pos.getY(i) / sh + .5);
  const screen = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false }));
  screen.position.z = PD / 2 + .037; grp.add(screen);
  const [rc, rg] = cv(256, 512);
  const gr = rg.createLinearGradient(0, 0, 256, 512);
  gr.addColorStop(0, 'rgba(255,255,255,.2)'); gr.addColorStop(.33, 'rgba(255,255,255,.04)'); gr.addColorStop(.34, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  rg.fillStyle = gr; rg.fillRect(0, 0, 256, 512);
  const refl = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(rc), transparent: true, depthWrite: false, toneMapped: false }));
  refl.position.z = PD / 2 + .038; grp.add(refl);
  grp.visible = false;
  scene.add(grp);
  return grp;
}
let phoneC = null, phoneP = null;

/* ---------- sol qui reçoit l'ombre ---------- */
// ombre douce de contact (dégradé radial), plus naturelle qu'une ombre portée nette
const blobTex = (() => {
  const [c, g] = cv(256, 256);
  const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  gr.addColorStop(0, 'rgba(20,30,10,.55)'); gr.addColorStop(.45, 'rgba(20,30,10,.25)'); gr.addColorStop(1, 'rgba(20,30,10,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256); return new THREE.CanvasTexture(c);
})();
const ground = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 2.3), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, opacity: .8 }));
ground.rotation.x = -Math.PI / 2; scene.add(ground);

/* ---------- taille ---------- */
let narrow = false;
function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h; narrow = w / h < .8;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

/* ---------- boucle ---------- */
const clock = new THREE.Clock();
let mx = 0, my = 0;
const L = (a, b, t) => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), s: lerp(a.s, b.s, t), ry: lerp(a.ry, b.ry, t), rx: lerp(a.rx || 0, b.rx || 0, t) });
function render() {
  const t = clock.getElapsedTime();
  const P = MT.p, n = narrow;
  mx += (MT.mx - mx) * .05; my += (MT.my - my) * .05;
  camera.position.set(mx * .3, 1.1 - my * .2, n ? 17 : 12);
  camera.lookAt(0, 0, 0);

  // colis : positions clés selon la section
  const K = n ? [
    { x: 0, y: -.55, s: 1.02, ry: -.7, rx: .3 },
    { x: .3, y: -2.1, s: .66, ry: 1.1, rx: .12 },
    { x: .3, y: -2.2, s: .66, ry: Math.PI * 2 - .55, rx: .08 },
    { x: -2.2, y: 4.5, s: .4, ry: Math.PI * 2 + .6, rx: .3 },
  ] : [
    { x: 0, y: -.3, s: 1.0, ry: -.7, rx: .3 },
    { x: 2.35, y: -.25, s: .95, ry: 1.1, rx: .16 },
    { x: 2.5, y: -.15, s: .98, ry: Math.PI * 2 - .55, rx: .08 },
    { x: -4.5, y: 3.6, s: .5, ry: Math.PI * 2 + .8, rx: .3 },
  ];
  const eh = ease(seg(P.hero, .15, 1)), em = ease(seg(P.mani, 0, .45)), ex = ease(seg(P.feat, 0, .22));
  const ef = ease(seg(P.feat, .08, .32)), out = ease(seg(P.feat, .86, 1));
  const st = P.feat > 0 ? L(K[2], K[3], ex) : P.mani > 0 ? L(K[1], K[2], em) : L(K[0], K[1], eh);
  const float = Math.sin(t * 1.15) * .06;
  parcel.position.set(st.x, st.y + float, 0);
  parcel.scale.setScalar(st.s);
  parcel.rotation.set(st.rx + Math.sin(t * .7) * .02, st.ry + mx * .18 + t * .05 * (1 - eh), Math.sin(t * .9) * .025);
  parcel.visible = ex < .999;

  // téléphones : app client à gauche, app Pro à droite
  if (phoneC) {
    const on = P.feat > .05 && out < .999;
    phoneC.visible = phoneP.visible = on;
    const cx = n ? .68 : 1.15, s = n ? .98 : 1.08, py = n ? .05 : -.55;
    phoneC.position.set(lerp(-6, -cx, ef), py + Math.sin(t * 1.05) * .05 + out * 7, .4);
    phoneP.position.set(lerp(6, cx, ef), py - .08 + Math.sin(t * 1.05 + 1.6) * .05 + out * 7, .4);
    phoneC.scale.setScalar(s); phoneP.scale.setScalar(s);
    phoneC.rotation.set(-.05 - my * .04, lerp(1.2, .3, ef) + mx * .12, lerp(-.3, -.04, ef));
    phoneP.rotation.set(-.05 - my * .04, lerp(-1.2, -.3, ef) + mx * .12, lerp(.3, .04, ef));
  }

  ground.position.set(st.x, st.y - BY / 2 * st.s - .22, 0);
  ground.scale.setScalar(st.s * (1 - float * .8));
  ground.material.opacity = .55 * (1 - eh) * (1 - ex);

  const vis = 1 - out;
  canvas.style.opacity = vis;
  if (vis > .002) renderer.render(scene, camera);
  requestAnimationFrame(render);
}

(async () => {
  const sym = new Image();
  const symReady = new Promise(r => { sym.onload = () => { SYMBOL = sym; r(); }; sym.onerror = r; });
  sym.src = 'img/symbole.png';
  const cart = new Image();
  const cartReady = new Promise(r => { cart.onload = () => { CARTON = cart; r(); }; cart.onerror = r; });
  cart.src = 'img/carton.jpg';
  try {
    await Promise.race([
      Promise.all([symReady, cartReady, ...['800 60px', '700 40px', '600 28px', '500 28px'].map(f => document.fonts.load(`${f} "Inter Tight"`))]),
      new Promise(r => setTimeout(r, 4000)),
    ]);
  } catch (e) { /* police par défaut */ }
  makeParcel();
  phoneC = makePhone(clientScreen(720, 1480), '#1E2420', .85);
  phoneP = makePhone(proScreen(720, 1480), '#E9ECE8', .55);
  render();
  MT.sceneReady = true;
})();
