'use strict';
// Mundos em blocos ao redor do boneco (texturas e ceus proprios, gerados aqui).
// Unidade do estudio = 1 pixel de skin; um bloco = 16.
(function (G) {
  let seed = 1;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
  function noise(x, z) {
    const xi = Math.floor(x), zi = Math.floor(z), f = v => v * v * (3 - 2 * v), u = f(x - xi), w = f(z - zi);
    const a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1);
    return a + (b - a) * u + (c - a) * w + (a - b - c + d) * u * w;
  }

  // ---------- texturas 16x16 ----------
  const T = ['grass', 'grassSide', 'dirt', 'stone', 'sand', 'snow', 'snowSide', 'log', 'logTop', 'leaves', 'pine', 'cherry', 'water', 'lava', 'rack', 'obsidian', 'endstone', 'crystalC', 'crystalP', 'lantern', 'plank', 'tuft', 'flowerR', 'flowerY', 'flowerW', 'path', 'petal', 'ember', 'white', 'firefly', 'cactus', 'palm'];
  const BASE = { grass: '#5fae45', dirt: '#8a5f3c', stone: '#85878f', sand: '#e6d49c', snow: '#f2f7ff', log: '#6b4a2b', logTop: '#b08d57', leaves: '#3f8f36', pine: '#2c6150', cherry: '#f4a6c6', water: '#3a86d9', lava: '#ff6a14', rack: '#6e2a2a', obsidian: '#1d1430', endstone: '#d9dc9e', crystalC: '#5ce1ff', crystalP: '#b48bff', lantern: '#ffd673', plank: '#b98a52', path: '#a8a29a', petal: '#ffc4dc', ember: '#ffae3d', white: '#ffffff', firefly: '#e6ff8a', cactus: '#3f8a3c', palm: '#2f9d46' };

  function atlas() {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    seed = 99;
    const tone = (hex, k) => `rgb(${[1, 3, 5].map(i => Math.min(255, parseInt(hex.slice(i, i + 2), 16) * k)).join()})`;
    T.forEach((name, i) => {
      const ox = (i % 8) * 16, oy = Math.floor(i / 8) * 16;
      const px = (x, y, color) => { g.fillStyle = color; g.fillRect(ox + x, oy + y, 1, 1); };
      const fill = (hex, vary) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) px(x, y, tone(hex, 1 - vary / 2 + rnd() * vary)); };
      if (name === 'grassSide' || name === 'snowSide') {
        fill(BASE.dirt, 0.3);
        for (let x = 0; x < 16; x++) for (let y = 0, d = 3 + Math.floor(rnd() * 3); y < d; y++) px(x, y, tone(name === 'snowSide' ? BASE.snow : BASE.grass, 0.92 + rnd() * 0.14));
      } else if (name === 'tuft' || name.startsWith('flower')) {
        const stem = '#3f8a34';
        if (name === 'tuft') for (let x = 1; x < 15; x += 2) for (let y = 15, top = 5 + Math.floor(rnd() * 8); y > top; y--) px(x + (y < 9 && rnd() < 0.5 ? 1 : 0), y, tone('#6cbb4b', 0.8 + rnd() * 0.3));
        else {
          for (let y = 8; y < 16; y++) px(7, y, stem);
          px(6, 12, stem); px(8, 11, stem);
          const col = { flowerR: '#e8384f', flowerY: '#ffd23f', flowerW: '#ffffff' }[name];
          for (const [x, y] of [[6, 4], [7, 4], [8, 4], [5, 5], [6, 5], [7, 5], [8, 5], [9, 5], [5, 6], [6, 6], [8, 6], [9, 6], [6, 7], [7, 7], [8, 7]]) px(x, y, col);
          px(7, 6, name === 'flowerY' ? '#d98a1f' : '#ffe27a');
        }
      } else {
        const soft = ['snow', 'water', 'white', 'petal', 'ember', 'firefly'].includes(name);
        fill(BASE[name], soft ? 0.08 : 0.28);
        if (name === 'log') for (let x = 0; x < 16; x += 4) for (let y = 0; y < 16; y++) px(x + (rnd() < 0.3 ? 1 : 0), y, tone(BASE.log, 0.65));
        if (name === 'logTop') for (const r of [3, 6]) { g.strokeStyle = tone(BASE.log, 1); g.strokeRect(ox + 8 - r + 0.5, oy + 8 - r + 0.5, r * 2 - 1, r * 2 - 1); }
        if (['leaves', 'pine', 'cherry', 'palm'].includes(name)) for (let k = 0; k < 45; k++) px(Math.floor(rnd() * 16), Math.floor(rnd() * 16), tone(BASE[name], rnd() < 0.5 ? 0.62 : 1.3));
        if (name === 'water') for (let k = 0; k < 8; k++) { g.fillStyle = '#bfe6ff66'; g.fillRect(ox + Math.floor(rnd() * 11), oy + Math.floor(rnd() * 16), 5, 1); }
        if (name === 'lava') for (let k = 0; k < 30; k++) px(Math.floor(rnd() * 16), Math.floor(rnd() * 16), rnd() < 0.5 ? '#ffd23f' : '#c2320a');
        if (name === 'plank') for (let y = 3; y < 16; y += 4) for (let x = 0; x < 16; x++) px(x, y, tone(BASE.plank, 0.65));
        if (name === 'path' || name === 'stone') for (let k = 0; k < 6; k++) { g.fillStyle = tone(BASE[name], 0.75); g.fillRect(ox + Math.floor(rnd() * 12), oy + Math.floor(rnd() * 14), 4, 2); }
        if (name.startsWith('crystal')) for (let k = 0; k < 16; k++) { px(k, 15 - k, '#ffffff66'); px(Math.max(0, k - 5), 15 - k, '#00000033'); }
        if (name === 'lantern') { g.strokeStyle = '#4a3524'; g.lineWidth = 2; g.strokeRect(ox + 1, oy + 1, 14, 14); g.fillStyle = '#fff6c4'; g.fillRect(ox + 5, oy + 5, 6, 6); }
        if (name === 'cactus') for (let x = 2; x < 16; x += 5) for (let y = 0; y < 16; y += 3) px(x, y, '#dfe8a0');
      }
    });
    return c;
  }

  // ---------- mundo ----------
  const B = { grass: ['grass', 'grassSide', 'dirt'], snow: ['snow', 'snowSide', 'dirt'], log: ['logTop', 'log', 'logTop'] };
  const GLOW = ['lava', 'crystalC', 'crystalP', 'lantern'];
  function world() {
    const map = new Map(), plants = [], lights = [];
    const set = (x, y, z, id) => map.set(`${x},${y},${z}`, id);
    return { map, plants, lights, set, get: (x, y, z) => map.get(`${x},${y},${z}`), del: (x, y, z) => map.delete(`${x},${y},${z}`) };
  }
  const R = 22;
  // colunas de terreno; o topo do bloco y=-1 fica no chao (y=0)
  function terrain(w, top, under, amp, { flat = 8, water } = {}) {
    for (let x = -R; x <= R; x++) for (let z = -R; z <= R; z++) {
      const r = Math.hypot(x, z);
      if (r > R) continue;
      const rise = Math.min(1, Math.max(0, (r - flat) / 10));
      let h = Math.floor((noise(x / 6, z / 6) * 1.4 - 0.45) * amp * rise);
      if (water && water(x, z, r)) { for (let y = -4; y < -1; y++) w.set(x, y, z, under); w.set(x, -1, z, 'water'); continue; }
      h = Math.max(h, 0);
      for (let y = -3; y < h - 1; y++) w.set(x, y, z, under);
      w.set(x, h - 1, z, top);
    }
  }
  const height = (w, x, z) => { let y = 14; while (y > -5 && !w.get(x, y - 1, z)) y--; return y; };
  // pontos espalhados fora da area central
  function scatter(w, n, min, max, fn) {
    for (let i = 0, done = 0; done < n && i < n * 12; i++) {
      const a = rnd() * 6.283, r = min + rnd() * (max - min), x = Math.round(Math.cos(a) * r), z = Math.round(Math.sin(a) * r), y = height(w, x, z);
      if (w.get(x, y - 1, z) && w.get(x, y - 1, z) !== 'water' && !w.get(x, y, z)) { fn(x, y, z); done++; }
    }
  }
  function blob(w, cx, cy, cz, r, id) {
    for (let x = -r; x <= r; x++) for (let y = -r; y <= r; y++) for (let z = -r; z <= r; z++)
      if (x * x + y * y * 1.5 + z * z <= r * r + rnd() * 2 && !w.get(cx + x, cy + y, cz + z)) w.set(cx + x, cy + y, cz + z, id);
  }
  const tree = (leaf, r = 2) => w => (x, y, z) => { const h = 4 + Math.floor(rnd() * 2); for (let i = 0; i < h; i++) w.set(x, y + i, z, 'log'); blob(w, x, y + h, z, r, leaf); };
  const pine = w => (x, y, z) => {
    const h = 6 + Math.floor(rnd() * 3);
    for (let i = 0; i < h; i++) w.set(x, y + i, z, 'log');
    for (let i = 2; i <= h; i++) { const r = Math.max(0, Math.round((h - i) / 2.6) + (i % 2)); for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) if (a * a + b * b <= r * r + 1 && (a || b || i >= h)) w.set(x + a, y + i, z + b, 'pine'); }
    w.set(x, y + h + 1, z, 'snow');
  };
  const palm = w => (x, y, z) => {
    const h = 5 + Math.floor(rnd() * 2);
    for (let i = 0; i < h; i++) w.set(x, y + i, z, 'log');
    w.set(x, y + h, z, 'palm');
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let i = 1; i <= 3; i++) w.set(x + a * i, y + h - (i === 3 ? 1 : 0), z + b * i, 'palm');
  };
  const lamp = (w, color = '#ffb84d') => (x, y, z) => { w.set(x, y, z, 'plank'); w.set(x, y + 1, z, 'plank'); w.set(x, y + 2, z, 'lantern'); w.lights.push({ p: [x * 16 + 8, (y + 2) * 16 + 8, z * 16 + 8], size: 34, color }); };
  const plants = (w, n, kinds, min = 2.5, max = 15) => scatter(w, n, min, max, (x, y, z) => w.plants.push([x, y, z, kinds[Math.floor(rnd() * kinds.length)]]));
  const cluster = (w, id, color) => (x, y, z) => {
    for (const [a, b, h] of [[0, 0, 3], [1, 0, 1], [0, 1, 2]]) for (let i = 0; i < h; i++) w.set(x + a, y + i, z + b, id);
    w.lights.push({ p: [x * 16 + 12, y * 16 + 28, z * 16 + 12], size: 60, color });
  };

  // ---------- ceus (panorama 2048x1024, horizonte na linha 620) ----------
  const W = 2048, H = 1024, HZ = 620;
  function sky(g, { colors, fog, sun, stars, clouds, mountains, nebula }) {
    const l = g.createLinearGradient(0, 0, 0, HZ);
    colors.forEach((c, i) => l.addColorStop(i / (colors.length - 1), c));
    g.fillStyle = l; g.fillRect(0, 0, W, HZ);
    g.fillStyle = fog; g.fillRect(0, HZ, W, H - HZ);
    const disc = (x, y, r, c0, c1) => { const d = g.createRadialGradient(x, y, 0, x, y, r); d.addColorStop(0, c0); d.addColorStop(1, c1); g.fillStyle = d; g.fillRect(x - r, y - r, r * 2, r * 2); };
    if (nebula) for (let i = 0; i < 26; i++) { const c = nebula[i % nebula.length]; disc(200 + rnd() * 1650, rnd() * 800, 90 + rnd() * 220, c + '44', c + '00'); }
    for (let i = 0; i < (stars || 0); i++) { const s = rnd() < 0.03 ? 4 : rnd() < 0.2 ? 2.5 : 1.4; g.fillStyle = `rgba(255,255,255,${0.35 + rnd() * 0.65})`; g.fillRect(rnd() * W, rnd() * (nebula ? H : HZ - 60), s, s); }
    if (sun) {
      const [x, y, r, color, halo] = sun;
      disc(x, y, r * 6, halo + 'aa', halo + '00'); disc(x, y, r * 2.2, color + 'cc', color + '00');
      g.fillStyle = color; g.fillRect(x - r * 0.7, y - r * 0.7, r * 1.4, r * 1.4);
    }
    if (clouds) for (let i = 0; i < 16; i++) {
      const x = 120 + rnd() * 1800, y = 90 + rnd() * 340, s = 0.6 + rnd();
      for (let k = 0; k < 22; k++) disc(x + (rnd() - 0.5) * 210 * s, y + (rnd() - 0.6) * 34 * s, (22 + rnd() * 34) * s, clouds + '66', clouds + '00');
    }
    // montanhas em blocos; frequencias inteiras para o panorama emendar
    (mountains || []).forEach(([color, amp, f], layer) => {
      g.fillStyle = color;
      for (let x = 0; x < W; x += 12) {
        const a = x / W * 6.283, v = 0.5 + 0.28 * Math.sin(a * f + layer) + 0.14 * Math.sin(a * f * 3 + 2 * layer) + 0.08 * Math.sin(a * f * 7);
        const top = Math.round((HZ - v * amp) / 12) * 12;
        g.fillRect(x, top, 12, HZ + 4 - top);
      }
    });
    const haze = g.createLinearGradient(0, HZ - 120, 0, HZ + 6);
    haze.addColorStop(0, fog + '00'); haze.addColorStop(1, fog);
    g.fillStyle = haze; g.fillRect(0, HZ - 120, W, 126);
  }

  // ---------- cenarios ----------
  const PLACES = [
    { name: 'Planície', sky: { colors: ['#2f7fe0', '#77b8f5', '#cdeaff'], fog: '#bfe0fa', sun: [1180, 170, 46, '#fff7cf', '#ffe79a'], clouds: '#ffffff', mountains: [['#9cc2e4', 190, 3], ['#7fae9e', 120, 5]] }, tint: [1.06, 1.04, 1],
      build(w) { terrain(w, 'grass', 'dirt', 7, { water: (x, z) => Math.hypot(x + 9, z - 6) < 3.6 }); scatter(w, 22, 12, 20, tree('leaves')(w)); plants(w, 130, ['tuft', 'tuft', 'tuft', 'flowerR', 'flowerY', 'flowerW']); }, particles: { tile: 'petal', n: 0 } },
    { name: 'Cerejeiras', sky: { colors: ['#7d8ff0', '#e7b6e6', '#ffe3e9'], fog: '#f8dbe6', sun: [1260, 260, 50, '#fff3e0', '#ffc9b0'], clouds: '#ffe9f2', mountains: [['#c3b3e0', 200, 3], ['#b89ac6', 120, 4]] }, tint: [1.08, 1, 1.02],
      build(w) { terrain(w, 'grass', 'dirt', 5, { water: (x, z) => Math.hypot(x - 9, z - 7) < 4 }); for (let z = -18; z <= 18; z++) for (let x = -1; x <= 0; x++) if (Math.abs(z) > 1) { const y = height(w, x, z); if (w.get(x, y - 1, z) === 'grass') w.set(x, y - 1, z, 'path'); } scatter(w, 18, 12, 20, tree('cherry', 3)(w)); scatter(w, 6, 7, 10, lamp(w, '#ffb7a0')); plants(w, 90, ['tuft', 'flowerW', 'flowerR']); }, particles: { tile: 'petal', n: 90, fall: 9, drift: 14, size: 1.6 } },
    { name: 'Pôr do sol na praia', sky: { colors: ['#2a2266', '#7a3f8f', '#e8677a', '#ffb45e'], fog: '#f29a6b', sun: [1024, 540, 70, '#fff0b8', '#ff8a4a'], clouds: '#ff9d8a', mountains: [['#8a4a78', 80, 4]] }, tint: [1.1, 0.82, 0.72],
      build(w) { terrain(w, 'sand', 'sand', 3, { water: (x, z) => z > 4 + Math.sin(x / 3) * 1.5 }); scatter(w, 11, 10, 19, palm(w)); plants(w, 20, ['tuft']); }, particles: { tile: 'firefly', n: 25, fall: -2, drift: 8, size: 0.7 } },
    { name: 'Praia', sky: { colors: ['#1f86e8', '#6cc4f7', '#d6f3ff'], fog: '#c4ecfb', sun: [800, 180, 44, '#fffbe0', '#fff0a8'], clouds: '#ffffff', mountains: [['#8fc6e0', 70, 4]] }, tint: [0.93, 0.91, 0.87],
      build(w) { terrain(w, 'sand', 'sand', 3, { water: (x, z) => z > 5 + Math.sin(x / 4) * 2 }); scatter(w, 12, 10, 19, palm(w)); scatter(w, 5, 9, 15, (x, y, z) => { w.set(x, y, z, 'cactus'); w.set(x, y + 1, z, 'cactus'); }); plants(w, 18, ['tuft']); } },
    { name: 'Noite de luzes', sky: { colors: ['#050824', '#101a4a', '#27356e'], fog: '#202c5c', sun: [860, 190, 36, '#eef3ff', '#8fa8ff'], stars: 900, mountains: [['#18224c', 190, 3], ['#111a39', 110, 5]] }, tint: [0.42, 0.48, 0.78],
      build(w) { terrain(w, 'grass', 'dirt', 7, { water: (x, z) => Math.hypot(x + 8, z + 7) < 3.5 }); scatter(w, 9, 6, 11, lamp(w)); scatter(w, 20, 12, 20, tree('leaves')(w)); plants(w, 90, ['tuft', 'flowerW']); }, particles: { tile: 'firefly', n: 70, fall: -1, drift: 18, size: 0.8, glow: true } },
    { name: 'Vila nevada', sky: { colors: ['#4d6fb5', '#9fbbe6', '#e6effb'], fog: '#dbe7f7', sun: [1240, 240, 38, '#ffffff', '#d8e6ff'], clouds: '#ffffff', mountains: [['#a9bfe0', 250, 3], ['#c8d8ef', 140, 5]] }, tint: [0.8, 0.85, 0.96],
      build(w) { terrain(w, 'snow', 'dirt', 7); scatter(w, 24, 12, 20, pine(w)); scatter(w, 7, 7, 11, lamp(w)); }, particles: { tile: 'white', n: 220, fall: 14, drift: 6, size: 0.9 } },
    { name: 'Caverna de cristais', sky: { colors: ['#05040b', '#120f24', '#1b1636'], fog: '#15122a', nebula: ['#4a2f8f', '#1f5f8f'] }, tint: [0.5, 0.47, 0.68],
      build(w) { terrain(w, 'stone', 'stone', 4); for (let x = -R; x <= R; x++) for (let z = -R; z <= R; z++) { const r = Math.hypot(x, z); if (r > 14 && r <= R) for (let y = 0, top = Math.floor((r - 14) * 1.3 + noise(x / 2.5, z / 2.5) * 6); y < top; y++) w.set(x, y, z, 'stone'); } scatter(w, 7, 8, 13, cluster(w, 'crystalC', '#4cd3f0')); scatter(w, 7, 8, 13, cluster(w, 'crystalP', '#a57bff')); }, particles: { tile: 'crystalC', n: 45, fall: -3, drift: 10, size: 0.6, glow: true } },
    { name: 'Vulcão', sky: { colors: ['#150306', '#4a0d0c', '#a8321a'], fog: '#7a2416', sun: [1024, 500, 60, '#ffb45e', '#ff5a1f'], clouds: '#3a1410', mountains: [['#4d1612', 260, 2], ['#2a0c0c', 130, 5]] }, tint: [0.92, 0.6, 0.55],
      build(w) { terrain(w, 'rack', 'rack', 8, { flat: 4 }); for (let x = -R; x <= R; x++) for (let z = -R; z <= R; z++) { const r = Math.hypot(x, z); if (r > 3.5 && r < R && Math.abs(noise(x / 5 + 9, z / 5) - 0.5) < 0.1) { for (let y = 0; y < 12; y++) w.del(x, y, z); w.set(x, -1, z, 'lava'); if (hash(x, z) < 0.07) w.lights.push({ p: [x * 16 + 8, 6, z * 16 + 8], size: 46, color: '#ff6a14' }); } } scatter(w, 8, 9, 16, (x, y, z) => { for (let i = 0, h = 3 + Math.floor(rnd() * 5); i < h; i++) w.set(x, y + i, z, 'obsidian'); }); }, particles: { tile: 'ember', n: 130, fall: -11, drift: 12, size: 0.8, glow: true } },
    { name: 'Ilha no vazio', sky: { colors: ['#04020c', '#140a2b', '#2a1450'], fog: '#1a0e36', stars: 1400, nebula: ['#8b3fd4', '#2f7bd4', '#d43f9a'] }, tint: [0.82, 0.76, 1], open: true,
      build(w) {
        const island = (cx, cy, cz, r) => { for (let d = 0; d <= r / 1.6; d++) { const rr = r - d * 1.7; for (let x = -r; x <= r; x++) for (let z = -r; z <= r; z++) if (Math.hypot(x, z) <= rr + noise((x + cx) / 2, (z + d) / 2) * 1.5 - 0.7) w.set(cx + x, cy - d, cz + z, 'endstone'); } };
        island(0, -1, 0, 10);
        for (const [x, y, z, r] of [[-17, 3, -8, 4], [15, -4, -13, 3], [16, 6, 10, 3], [-13, -6, 15, 4], [2, 8, -19, 3]]) island(x, y, z, r);
        for (let x = -10; x <= 10; x++) for (let z = -10; z <= 10; z++) if (w.get(x, -1, z) && noise(x / 2.2 + 30, z / 2.2) > 0.66) w.set(x, -1, z, 'obsidian');
        for (const [x, z, id] of [[-4, -3, 'crystalP'], [5, -2, 'crystalC'], [3, 6, 'crystalP'], [-5, 3, 'crystalC']]) { w.set(x, 0, z, id); w.lights.push({ p: [x * 16 + 8, 14, z * 16 + 8], size: 34, color: id === 'crystalC' ? '#4cd3f0' : '#c07bff' }); }
        for (const [x, z, h] of [[-7, -5, 7], [7, -6, 5], [8, 5, 8], [-6, 7, 4]]) { for (let i = 0; i < h; i++) w.set(x, i, z, 'obsidian'); w.set(x, h, z, 'crystalP'); w.lights.push({ p: [x * 16 + 8, h * 16 + 12, z * 16 + 8], size: 60, color: '#c07bff' }); }
      }, particles: { tile: 'crystalP', n: 90, fall: -4, drift: 14, size: 0.7, glow: true } },
  ];

  // ---------- malha: so faces expostas, com sombra nos cantos ----------
  const FACE = [ // normal, 4 cantos (cima-esq, cima-dir, baixo-dir, baixo-esq), luz
    [[0, 1, 0], [[0, 1, 0], [1, 1, 0], [1, 1, 1], [0, 1, 1]], 1.12],
    [[0, -1, 0], [[0, 0, 1], [1, 0, 1], [1, 0, 0], [0, 0, 0]], 0.5],
    [[0, 0, -1], [[1, 1, 0], [0, 1, 0], [0, 0, 0], [1, 0, 0]], 0.82],
    [[0, 0, 1], [[0, 1, 1], [1, 1, 1], [1, 0, 1], [0, 0, 1]], 0.9],
    [[1, 0, 0], [[1, 1, 1], [1, 1, 0], [1, 0, 0], [1, 0, 1]], 0.74],
    [[-1, 0, 0], [[0, 1, 0], [0, 1, 1], [0, 0, 1], [0, 0, 0]], 0.68],
  ];
  const uvOf = name => { const i = T.indexOf(name), e = 0.05 / 8, x = (i % 8) / 8, y = Math.floor(i / 8) / 8, s = 1 / 8; return [[x + e, y + e], [x + s - e, y + e], [x + s - e, y + s - e], [x + e, y + s - e]]; };

  function mesh(w) {
    const out = [];
    const quad = (pts, uv, light) => { for (const i of [0, 1, 2, 0, 2, 3]) out.push(pts[i][0], pts[i][1], pts[i][2], uv[i][0], uv[i][1], light[i]); };
    for (const [key, id] of w.map) {
      const at = key.split(',').map(Number), tiles = B[id] || [id, id, id];
      FACE.forEach(([n, corners, base], f) => {
        if (w.get(at[0] + n[0], at[1] + n[1], at[2] + n[2])) return;
        const light = corners.map(c => {
          if (GLOW.includes(id)) return 9;
          // oclusao: blocos vizinhos escurecem o canto
          const axes = [0, 1, 2].filter(i => !n[i]), near = [at[0] + n[0], at[1] + n[1], at[2] + n[2]];
          const solid = steps => { const p = [...near]; for (const a of steps) p[a] += c[a] ? 1 : -1; return w.get(...p) ? 1 : 0; };
          return base * (1 - 0.17 * (solid([axes[0]]) + solid([axes[1]]) + solid(axes)));
        });
        quad(corners.map(c => c.map((v, i) => (at[i] + v) * 16)), uvOf(tiles[f === 0 ? 0 : f === 1 ? 2 : 1]), light);
      });
    }
    for (const [x, y, z, kind] of w.plants) // duas laminas cruzadas
      for (const [a, b] of [[[0.12, 0.12], [0.88, 0.88]], [[0.12, 0.88], [0.88, 0.12]]]) {
        const p = ([u, v], h) => [(x + u) * 16, (y + h) * 16, (z + v) * 16];
        quad([p(a, 0.9), p(b, 0.9), p(b, 0), p(a, 0)], uvOf(kind), [1, 1, 0.8, 0.8]);
      }
    return new Float32Array(out);
  }

  const build = place => { seed = 12345; const w = world(); place.build(w); return { vertices: mesh(w), lights: w.lights }; };
  const flat = (name, css) => ({ name, css });
  const SCENES = [...PLACES, flat('Estúdio escuro', ['#2a2d39', '#111216']), flat('Estúdio claro', ['#ffffff', '#d5d9e4']), flat('Verde (chroma)', ['#00b140', '#00b140']), flat('Transparente', null)];
  const api = { SCENES, T, W, H, HZ, atlas, sky: (g, p) => { seed = 4321; sky(g, p.sky); }, build, mesh, world, uvOf };
  if (typeof module !== 'undefined') module.exports = api; else G.Scenery = api;
})(this);
