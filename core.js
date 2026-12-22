// Logica pura: geometria, textura, modelos prontos e exportacao. Roda no navegador e no Node (testes).
// Espaco igual ao do Blockbench: unidade = pixel da skin, y para cima, jogador olha para -Z, mao direita em +X.
(function (G) {
  const FACES = ['north', 'south', 'east', 'west', 'up', 'down'];
  const PARTS = { head: [0, 24, 0], body: [0, 24, 0], rightArm: [5, 22, 0], leftArm: [-5, 22, 0], rightLeg: [2, 12, 0], leftLeg: [-2, 12, 0], root: [0, 0, 0] };
  const SHADE = { north: 0.85, south: 0.85, east: 0.7, west: 0.7, up: 1, down: 0.55 };

  // cantos em ordem: cima-esq, cima-dir, baixo-dir, baixo-esq (vistos de fora)
  function corners(a, b, f) {
    const [x0, y0, z0] = a, [x1, y1, z1] = b;
    return {
      north: [[x1, y1, z0], [x0, y1, z0], [x0, y0, z0], [x1, y0, z0]],
      south: [[x0, y1, z1], [x1, y1, z1], [x1, y0, z1], [x0, y0, z1]],
      east: [[x1, y1, z1], [x1, y1, z0], [x1, y0, z0], [x1, y0, z1]],
      west: [[x0, y1, z0], [x0, y1, z1], [x0, y0, z1], [x0, y0, z0]],
      up: [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]],
      down: [[x0, y0, z1], [x1, y0, z1], [x1, y0, z0], [x0, y0, z0]],
    }[f];
  }

  function rotate(p, r, o) {
    let [x, y, z] = [p[0] - o[0], p[1] - o[1], p[2] - o[2]];
    const [a, b, c] = r.map(d => d * Math.PI / 180);
    [y, z] = [y * Math.cos(a) - z * Math.sin(a), y * Math.sin(a) + z * Math.cos(a)];
    [x, z] = [x * Math.cos(b) + z * Math.sin(b), -x * Math.sin(b) + z * Math.cos(b)];
    [x, y] = [x * Math.cos(c) - y * Math.sin(c), x * Math.sin(c) + y * Math.cos(c)];
    return [x + o[0], y + o[1], z + o[2]];
  }

  // lado do cubo (para asas baterem espelhadas)
  const side = c => (c.from[0] + c.size[0] / 2 < 0 ? -1 : 1);

  function world(c, p, t) {
    let q = rotate(p, c.rot, c.pivot);
    const { type, speed, amp, phase = 0 } = c.anim, w = (t * speed + phase / 360) * Math.PI * 2;
    if (type === 'flap') q = rotate(q, [0, -side(c) * amp * (1 + Math.sin(w)) / 2, 0], c.pivot);
    if (type === 'sway') q = rotate(q, [amp * Math.sin(w), 0, 0], c.pivot);
    if (type === 'wag') q = rotate(q, [0, amp * Math.sin(w), 0], c.pivot);
    if (type === 'spin') q = rotate(q, [0, (t * speed * 360 + phase) % 360, 0], c.pivot);
    if (type === 'orbit') q = rotate(q, [0, (t * speed * 360 + phase) % 360, 0], [0, c.pivot[1], 0]);
    if (type === 'swing') q = rotate(q, [0, 0, amp * Math.sin(w)], c.pivot);
    if (type === 'pulse') q = q.map((v, i) => c.pivot[i] + (v - c.pivot[i]) * (1 + amp / 100 * Math.sin(w)));
    if (type === 'float') q = [q[0], q[1] + amp / 10 * Math.sin(w), q[2]];
    return q;
  }

  const to = c => c.from.map((v, i) => v + c.size[i]);
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));

  function faceSize(c, f, res) {
    const [w, h, d] = c.size;
    const s = f === 'up' || f === 'down' ? [w, d] : f === 'east' || f === 'west' ? [d, h] : [w, h];
    return s.map(v => Math.min(256, Math.max(1, Math.round(v * res))));
  }

  function newFace(w, h, color) {
    const d = new Uint8ClampedArray(w * h * 4), [r, g, b] = hex(color);
    for (let i = 0; i < d.length; i += 4) d.set([r, g, b, 255], i);
    return { w, h, d };
  }

  // garante que cada face tem pixels do tamanho certo; redimensionar preserva a pintura
  function syncFaces(c, res) {
    c.faces = c.faces || {};
    for (const f of FACES) {
      const [w, h] = faceSize(c, f, res), old = c.faces[f];
      if (!old) c.faces[f] = newFace(w, h, c.color);
      else if (old.w !== w || old.h !== h) {
        const d = new Uint8ClampedArray(w * h * 4);
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
          const i = (Math.floor(y * old.h / h) * old.w + Math.floor(x * old.w / w)) * 4;
          d.set(old.d.subarray(i, i + 4), (y * w + x) * 4);
        }
        c.faces[f] = { w, h, d };
      }
    }
  }

  let seq = 0;
  function cube(o = {}) {
    const c = Object.assign({ name: 'cubo', part: 'body', from: [-2, 14, 2], size: [4, 4, 1], rot: [0, 0, 0], color: '#8b7bff' }, o);
    c.id = 'c' + Date.now().toString(36) + (seq++);
    c.pivot = c.pivot || c.from.map((v, i) => v + c.size[i] / 2);
    c.anim = Object.assign({ type: 'none', speed: 1, amp: 20, phase: 0 }, o.anim);
    c.fx = Object.assign({ type: 'none', speed: 1 }, o.fx);
    delete c.faces;
    return c;
  }

  function mirror(c) {
    const m = JSON.parse(JSON.stringify({ ...c, faces: undefined }));
    m.from[0] = -(c.from[0] + c.size[0]);
    m.pivot[0] = -c.pivot[0];
    m.rot = [c.rot[0], -c.rot[1], -c.rot[2]];
    m.part = c.part.replace(/^(right|left)/, s => (s === 'right' ? 'left' : 'right'));
    m.id = cube().id;
    if (c.faces) {
      m.faces = {};
      for (const f of FACES) {
        const src = c.faces[f === 'east' ? 'west' : f === 'west' ? 'east' : f], d = new Uint8ClampedArray(src.d.length);
        for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++)
          d.set(src.d.subarray((y * src.w + x) * 4, (y * src.w + x) * 4 + 4), (y * src.w + src.w - 1 - x) * 4);
        m.faces[f] = { w: src.w, h: src.h, d };
      }
    }
    return m;
  }

  // ---------- modelos prontos ----------
  const B = (name, part, from, size, color, extra) => cube({ name, part, from, size, color, ...extra });
  const pair = list => list.flatMap(c => [c, Object.assign(mirror(c), { name: c.name + ' (esq)' })]);
  function ring(name, part, cx, cy, cz, radius, n, size, color, anim) {
    return Array.from({ length: n }, (_, i) => {
      const a = i / n * Math.PI * 2;
      return B(`${name} ${i + 1}`, part, [cx + Math.cos(a) * radius - size[0] / 2, cy, cz + Math.sin(a) * radius - size[2] / 2], size, color,
        { rot: [0, Math.round(-a * 180 / Math.PI + 90), 0], pivot: anim && anim.type === 'spin' ? [cx, cy, cz] : undefined, anim });
    });
  }
  const flap = { type: 'flap', speed: 0.8, amp: 25 };
  const wing = (rows, color, tip) => pair(rows.map(([x, y, w, h], i) =>
    B(`pena ${i + 1}`, 'body', [x, y, 2.5 + i * 0.05], [w, h, 0.5], i % 2 ? tip : color, { pivot: [1, 21, 2.5], anim: flap })));

  const TEMPLATES = {
    'Asas de anjo': () => wing([[1, 19, 5, 4], [5, 21, 6, 4], [10, 23, 6, 4], [3, 15, 5, 5], [7, 16, 5, 6], [11, 18, 4, 6], [14, 20, 3, 6]], '#f4f6ff', '#cfd8f5'),
    'Asas de dragão': () => wing([[1, 20, 7, 2], [7, 22, 6, 2], [12, 24, 7, 1], [2, 14, 5, 6], [7, 17, 5, 5], [12, 19, 4, 5], [16, 17, 2, 7]], '#3a1020', '#a3203c'),
    'Auréola': () => ring('aureola', 'head', 0, 34, 0, 5, 16, [2.2, 1, 1], '#ffd84a', { type: 'float', speed: 0.6, amp: 8 }),
    'Coroa': () => [...ring('aro', 'head', 0, 31.5, 0, 4.4, 20, [1.6, 1.5, 0.6], '#f5c84c'), ...ring('ponta', 'head', 0, 33, 0, 4.4, 8, [1, 2, 0.6], '#ffe07a')],
    'Cartola': () => [B('aba', 'head', [-6, 32, -6], [12, 0.8, 12], '#15161c'), B('topo', 'head', [-4, 32.8, -4], [8, 7, 8], '#1d1f27'), B('fita', 'head', [-4.15, 33, -4.15], [8.3, 1.4, 8.3], '#c8474f')],
    'Boné': () => [B('copa', 'head', [-4.3, 30, -4.3], [8.6, 3, 8.6], '#2b59c3'), B('viseira', 'head', [-4, 30.2, -8.3], [8, 0.6, 4], '#1c3b85')],
    'Orelhas de gato': () => pair([B('orelha', 'head', [1.5, 32, -1], [3, 2, 1], '#2b2b33'), B('ponta', 'head', [2.2, 34, -1], [1.6, 1.2, 1], '#2b2b33'), B('dentro', 'head', [2.2, 32, -1.2], [1.6, 1.6, 0.3], '#ff9db5')]),
    'Chifres': () => pair([B('base', 'head', [2, 31.5, -2], [2, 2, 2], '#3b2a2a'), B('meio', 'head', [3, 33, -2], [1.5, 2.5, 1.5], '#6b4a3a', { rot: [0, 0, -20] }), B('ponta', 'head', [4.2, 35, -1.8], [1, 2, 1], '#d9c8a8', { rot: [0, 0, -35] })]),
    'Óculos': () => [...pair([B('lente', 'head', [0.5, 27, -4.7], [3, 2, 0.4], '#101216'), B('haste', 'head', [4, 28, -4.5], [0.4, 0.6, 4.5], '#f5c84c')]), B('ponte', 'head', [-0.5, 28, -4.7], [1, 0.6, 0.4], '#f5c84c')],
    'Bandana': () => [B('faixa', 'head', [-4.3, 29, -4.3], [8.6, 1.8, 8.6], '#c8474f'), B('no', 'head', [-1, 29, 4.3], [2, 1.8, 1], '#a53038'), B('tira', 'head', [-0.5, 25.5, 4.8], [1, 3.5, 0.3], '#c8474f', { pivot: [0, 29, 4.8], anim: { type: 'sway', speed: 1, amp: 15 } })],
    'Mochila': () => [B('bolsa', 'body', [-3.5, 13, 2], [7, 9, 3.5], '#7a4b2a'), B('bolso', 'body', [-2.5, 14, 5.5], [5, 4, 1], '#94603a'), ...pair([B('alca', 'body', [2, 14, -2.4], [1.2, 10, 0.4], '#4d2f1a')])],
    'Espada nas costas': () => [B('lamina', 'body', [-1, 13, 2.6], [2, 14, 0.6], '#cfd6e4', { rot: [0, 0, 40], pivot: [0, 19, 3] }), B('guarda', 'body', [-3, 27, 2.4], [6, 1.2, 1], '#f5c84c', { rot: [0, 0, 40], pivot: [0, 19, 3] }), B('cabo', 'body', [-0.6, 28.2, 2.6], [1.2, 4, 0.6], '#5a3820', { rot: [0, 0, 40], pivot: [0, 19, 3] })],
    'Cauda': () => Array.from({ length: 6 }, (_, i) => B(`cauda ${i + 1}`, 'body', [-1, 12 - i * 0.6 + (i > 3 ? (i - 3) * 2 : 0), 2 + i * 2], [2 - i * 0.15, 2 - i * 0.15, 2.4], i === 5 ? '#f4f6ff' : '#d97a2b', { pivot: [0, 13, 2], anim: { type: 'wag', speed: 0.9, amp: 18 } })),
    'Aura orbital': () => ring('orbe', 'root', 0, 16, 0, 13, 8, [1.4, 1.4, 1.4], '#7ce7ff', { type: 'spin', speed: 0.25, amp: 0 }),
  };

  const tilt = (deg, pivot) => ({ rot: [0, 0, deg], pivot });
  const float = (speed, amp) => ({ type: 'float', speed, amp });
  const spin = speed => ({ type: 'spin', speed, amp: 0 });
  // escudo no braco esquerdo (lado -X), virado para fora
  const armShield = (rows, color, rim, boss) => [
    ...rows.map(([y, h, d], i) => B(`placa ${i + 1}`, 'leftArm', [-9, y, -d / 2], [0.8, h, d], color)),
    ...rows.map(([y, h, d], i) => B(`borda ${i + 1}`, 'leftArm', [-8.8, y - 0.4, -d / 2 - 0.5], [0.4, h + 0.8, d + 1], rim)),
    B('centro', 'leftArm', [-9.6, 16.5, -1.5], [0.6, 3, 3], boss)];

  Object.assign(TEMPLATES, {
    'Escudo de cavaleiro': () => armShield([[18, 6, 9], [15, 3, 7], [13, 2, 4]], '#2b59c3', '#c9ccd8', '#f5c84c'),
    'Escudo redondo': () => armShield([[21, 2, 5], [19, 2, 8], [15, 4, 10], [13, 2, 8], [11, 2, 5]], '#7a4b2a', '#6b6f82', '#c9ccd8'),
    'Escudo nas costas': () => [B('escudo', 'body', [-4.5, 13, 2.2], [9, 10, 0.8], '#c8474f'), B('ponta', 'body', [-2.5, 11, 2.2], [5, 2, 0.8], '#c8474f'), B('faixa vertical', 'body', [-1, 12, 3], [2, 10, 0.3], '#f5c84c'), B('faixa horizontal', 'body', [-4, 18, 3.05], [8, 2, 0.3], '#f5c84c')],
    'Escudos orbitais': () => [[0, -13, 2], [13, 0, 0], [0, 13, 2], [-13, 0, 0]].map(([x, z], i) => B(`escudo ${i + 1}`, 'root', [x - (z ? 3 : 0.4), 13, z - (z ? 0.4 : 3)], [z ? 6 : 0.8, 8, z ? 0.8 : 6], '#4cd3f0', { pivot: [0, 17, 0], anim: spin(0.2) })),
    'Chapéu de mago': () => [B('aba', 'head', [-6.5, 31.6, -6.5], [13, 0.8, 13], '#2a2160'), ...[[8, 0], [6, 0], [4.5, 0.5], [3, 1.2], [1.6, 2.2]].map(([s, off], i) => B(`cone ${i + 1}`, 'head', [-s / 2 + off, 32.4 + i * 2.2, -s / 2], [s, 2.2, s], '#362a7a')), B('fita', 'head', [-4.15, 32.5, -4.15], [8.3, 1.2, 8.3], '#f5c84c')],
    'Capacete viking': () => [B('casco', 'head', [-4.4, 29.5, -4.4], [8.8, 3.5, 8.8], '#6b6f82'), B('faixa', 'head', [-4.6, 29.3, -4.6], [9.2, 1, 9.2], '#7a4b2a'), ...pair([B('chifre base', 'head', [4.4, 30, -1], [3, 2, 2], '#d9c8a8'), B('chifre ponta', 'head', [6.2, 31.5, -0.75], [1.5, 3.5, 1.5], '#f4ead0', tilt(-15, [7, 31.5, 0]))])],
    'Fones de ouvido': () => [B('arco', 'head', [-4.8, 32.2, -1], [9.6, 0.8, 2], '#15161c'), ...pair([B('haste', 'head', [4.2, 28, -0.6], [0.6, 4.6, 1.2], '#15161c'), B('concha', 'head', [4.1, 26, -2], [1.6, 4, 4], '#8b7bff')])],
    'Máscara': () => [B('mascara', 'head', [-4.2, 24.2, -4.7], [8.4, 3.8, 0.5], '#15161c'), B('detalhe', 'head', [-2.5, 25.2, -4.95], [5, 0.6, 0.3], '#c8474f'), ...pair([B('tira', 'head', [4.1, 26, -4.5], [0.3, 0.8, 8.8], '#15161c')])],
    'Katana na cintura': () => [B('bainha', 'body', [-5.6, 11, -4], [1, 1.4, 14], '#15161c', { rot: [20, 0, 0], pivot: [-5, 12, -1] }), B('guarda', 'body', [-6, 10.6, -4.8], [1.8, 2.2, 0.8], '#f5c84c', { rot: [20, 0, 0], pivot: [-5, 12, -1] }), B('cabo', 'body', [-5.5, 11.1, -9], [0.8, 1.2, 4.2], '#c8474f', { rot: [20, 0, 0], pivot: [-5, 12, -1] })],
    'Aljava com flechas': () => [B('aljava', 'body', [-2, 13, 2.3], [4, 10, 2.5], '#7a4b2a', tilt(-25, [0, 18, 3])), ...[-1.3, 0, 1.3].flatMap((x, i) => [B(`flecha ${i + 1}`, 'body', [x - 0.25, 23, 3.2], [0.5, 4, 0.5], '#d9c8a8', tilt(-25, [0, 18, 3])), B(`pena ${i + 1}`, 'body', [x - 0.6, 26, 3.1], [1.2, 1.8, 0.7], '#c8474f', tilt(-25, [0, 18, 3]))])],
    'Ombreiras': () => pair([B('ombreira', 'rightArm', [3.6, 22.5, -2.6], [5, 2.5, 5.2], '#6b6f82'), B('aba', 'rightArm', [7.6, 21, -2.6], [1.4, 2.5, 5.2], '#c9ccd8'), B('espinho', 'rightArm', [5.5, 25, -0.6], [1.2, 2.2, 1.2], '#f5c84c')]),
    'Botas aladas': () => pair([B('bota', 'rightLeg', [-0.3, 0, -2.4], [4.6, 3.5, 4.8], '#7a4b2a'), ...[0, 1, 2].map(i => B(`asinha ${i + 1}`, 'rightLeg', [4.3, 1 + i * 1.1, i * 0.6], [0.4, 1, 4 - i * 0.6], '#f4f6ff'))]),
    'Asas de borboleta': () => pair([['alta', 1, 21, 7, 7, '#ff8a3d'], ['ponta', 8, 24, 5, 5, '#f5c84c'], ['baixa', 1, 14, 6, 7, '#8b7bff'], ['cauda', 5, 11, 3, 4, '#4cd3f0']].map(([name, x, y, w, h, col]) => B(name, 'body', [x, y, 2.6], [w, h, 0.3], col, { pivot: [1, 20, 2.6], anim: { type: 'flap', speed: 1.4, amp: 45 } }))),
    'Aura de chamas': () => Array.from({ length: 12 }, (_, i) => { const a = i / 12 * Math.PI * 2; return B(`chama ${i + 1}`, 'root', [Math.cos(a) * 9 - 0.8, 0.5, Math.sin(a) * 9 - 0.8], [1.6, 3 + (i % 3) * 2, 1.6], ['#ff8a3d', '#f5c84c', '#c8474f'][i % 3], { anim: float(1 + (i % 3) * 0.4, 12) }); }),
    'Aura de estrelas': () => Array.from({ length: 14 }, (_, i) => { const a = i * 2.4, r = 10 + (i % 3) * 2, y = 4 + i * 2.2; return B(`estrela ${i + 1}`, 'root', [Math.cos(a) * r, y, Math.sin(a) * r], [1, 1, 1], i % 2 ? '#ffffff' : '#f5c84c', { rot: [45, 45, 0], pivot: [0, y, 0], anim: spin(0.15 + (i % 3) * 0.1) }); }),
    'Anéis de poder': () => [[8, '#8b7bff', 0.3], [18, '#4cd3f0', -0.2]].flatMap(([y, col, s], k) => ring(`anel ${k + 1}`, 'root', 0, y, 0, 10, 24, [2.4, 0.6, 0.6], col, spin(s))),
    'Pet fantasma': () => [B('corpo', 'root', [9, 27, -2], [4, 4, 4], '#f4f6ff', { anim: float(0.5, 12) }), ...[9.2, 10.6, 12].map((x, i) => B(`rabo ${i + 1}`, 'root', [x - 0.2, 25.8, -1], [1, 1.2, 2], '#cfd8f5', { anim: float(0.5, 12) })), B('olho 1', 'root', [9.8, 28.8, -2.3], [0.8, 1.2, 0.3], '#15161c', { anim: float(0.5, 12) }), B('olho 2', 'root', [11.4, 28.8, -2.3], [0.8, 1.2, 0.3], '#15161c', { anim: float(0.5, 12) })],
  });

  const around = (n, make) => Array.from({ length: n }, (_, i) => make(i, i / n * Math.PI * 2, i * 360 / n));
  Object.assign(TEMPLATES, {
    'Auréola arco-íris': () => ring('arco', 'head', 0, 34, 0, 5, 16, [2.2, 1, 1], '#ffffff', { type: 'float', speed: 0.6, amp: 8 }).map((c, i) => Object.assign(c, { fx: { type: 'rainbow', speed: 1 }, anim: { ...c.anim, phase: i * 45 } })),
    'Asas de energia': () => pair([[1, 20, 6, 2], [4, 22, 8, 2], [9, 24, 9, 1.5], [3, 17, 7, 2], [5, 14, 5, 2]].map(([x, y, w, h], i) => B(`raio ${i + 1}`, 'body', [x, y, 2.6], [w, h, 0.4], '#4cd3f0', { pivot: [1, 20, 2.6], anim: { ...flap, phase: i * 25 }, fx: { type: 'wave', speed: 2 } }))),
    'Coração pulsante': () => [[-3, 39, 2, 1], [1, 39, 2, 1], [-4, 37, 8, 2], [-3, 36, 6, 1], [-2, 35, 4, 1], [-1, 34, 2, 1]].map(([x, y, w, h], i) => B(`coracao ${i + 1}`, 'head', [x, y, -0.5], [w, h, 1], '#e8384f', { pivot: [0, 37, 0], anim: { type: 'pulse', speed: 1.2, amp: 15 }, fx: { type: 'glow', speed: 2 } })),
    'Cristais orbitais': () => around(6, (i, a, deg) => B(`cristal ${i + 1}`, 'root', [Math.cos(a) * 11 - 0.7, 17 + (i % 2) * 3, Math.sin(a) * 11 - 0.7], [1.4, 4, 1.4], '#8b7bff', { anim: { type: 'orbit', speed: 0.3, amp: 0, phase: 0 }, fx: { type: 'shine', speed: 1 + (i % 2) } })),
  });

  Object.assign(TEMPLATES, {
    'Gorro de Natal': () => [B('barra', 'head', [-4.5, 30.5, -4.5], [9, 2, 9], '#f4f6ff'), ...[[8, 0], [6, 1], [4, 2.4], [2.5, 4]].map(([w, x], i) => B(`gorro ${i + 1}`, 'head', [-w / 2 + x, 32.5 + i * 1.6 - (i === 3 ? 0.8 : 0), -w / 2], [w, 1.6, w], '#d62f3f')), B('pompom', 'head', [4.2, 35, -1.2], [2.4, 2.4, 2.4], '#ffffff', { anim: float(1, 6) })],
    'Chapéu de palha': () => [B('aba', 'head', [-7, 31.4, -7], [14, 0.7, 14], '#e3c16f'), B('copa', 'head', [-4.2, 32.1, -4.2], [8.4, 3, 8.4], '#d9b45c'), B('fita', 'head', [-4.35, 32.2, -4.35], [8.7, 1, 8.7], '#c8474f')],
    'Tiara de princesa': () => [B('arco', 'head', [-4.3, 31, -4.5], [8.6, 0.8, 0.5], '#f5c84c'), ...[[-3, 1], [-1.6, 1.8], [-0.5, 2.8], [0.8, 1.8], [2.2, 1]].map(([x, t], i) => B(`ponta ${i + 1}`, 'head', [x, 31.8, -4.5], [0.8, t, 0.4], '#f5c84c')), B('joia', 'head', [-0.6, 32.2, -4.8], [1.2, 1.2, 0.4], '#4cd3f0', { fx: { type: 'shine', speed: 2 } })],
    'Asas de fada': () => pair([[1, 21, 6, 8], [6, 25, 4, 5], [1, 14, 4, 6]].map(([x, y, w, h], i) => B(`asa ${i + 1}`, 'body', [x, y, 2.6], [w, h, 0.2], ['#9ff0ff', '#d7b8ff', '#ffc2e2'][i], { pivot: [1, 20, 2.6], anim: { type: 'flap', speed: 2.5, amp: 35 }, fx: { type: 'shine', speed: 1 } }))),
    'Tridente nas costas': () => [B('cabo', 'body', [-0.5, 8, 2.8], [1, 22, 0.8], '#2f7f8f', tilt(-30, [0, 18, 3])), B('base', 'body', [-3, 30, 2.8], [6, 1, 0.8], '#4cd3f0', tilt(-30, [0, 18, 3])), ...[-3, -0.5, 2].map((x, i) => B(`dente ${i + 1}`, 'body', [x, 31, 2.8], [1, i === 1 ? 5 : 3.5, 0.8], '#4cd3f0', tilt(-30, [0, 18, 3])))],
    'Lampião flutuante': () => [B('topo', 'root', [-12.5, 28, -2], [5, 1, 5], '#4a3b2a', { anim: float(0.5, 10) }), B('luz', 'root', [-12, 24, -1.5], [4, 4, 4], '#ffd166', { anim: float(0.5, 10), fx: { type: 'glow', speed: 2 } }), B('base', 'root', [-12.5, 23, -2], [5, 1, 5], '#4a3b2a', { anim: float(0.5, 10) }), B('alca', 'root', [-10.5, 29, 0], [1, 2, 1], '#8d92a3', { anim: float(0.5, 10) })],
  });

  const CATEGORIES = {
    'Animados': ['Auréola arco-íris', 'Asas de energia', 'Coração pulsante', 'Cristais orbitais'],
    'Chapéus e cabeça': ['Cartola', 'Gorro de Natal', 'Chapéu de palha', 'Tiara de princesa', 'Boné', 'Chapéu de mago', 'Capacete viking', 'Coroa', 'Auréola', 'Orelhas de gato', 'Chifres', 'Bandana', 'Fones de ouvido'],
    'Rosto': ['Óculos', 'Máscara'],
    'Escudos': ['Escudo de cavaleiro', 'Escudo redondo', 'Escudo nas costas', 'Escudos orbitais'],
    'Asas': ['Asas de anjo', 'Asas de dragão', 'Asas de fada', 'Asas de borboleta'],
    'Costas e corpo': ['Mochila', 'Tridente nas costas', 'Espada nas costas', 'Aljava com flechas', 'Katana na cintura', 'Ombreiras', 'Cauda', 'Botas aladas'],
    'Auras e pets': ['Aura orbital', 'Lampião flutuante', 'Aura de chamas', 'Aura de estrelas', 'Anéis de poder', 'Pet fantasma'],
  };

  const PRIMITIVES = {
    'Cubo': () => [B('cubo', 'body', [-2, 16, 3], [4, 4, 4], '#8b7bff')],
    'Placa': () => [B('placa', 'body', [-4, 14, 3], [8, 8, 0.4], '#8b7bff')],
    'Haste': () => [B('haste', 'body', [-0.5, 12, 3], [1, 12, 1], '#8b7bff')],
    'Anel': () => ring('anel', 'head', 0, 34, 0, 6, 16, [2.6, 1, 1], '#8b7bff'),
    'Disco': () => [0, 30, 60, 90, 120, 150].map((a, i) => B(`disco ${i + 1}`, 'head', [-5, 34 + i * 0.01, -1.4], [10, 1, 2.8], '#8b7bff', { rot: [0, a, 0] })),
    'Escada': () => Array.from({ length: 5 }, (_, i) => B(`degrau ${i + 1}`, 'body', [-4 + i * 2, 14 + i * 2, 3], [2, 2, 2], '#8b7bff')),
    'Esfera': () => [[2, 0], [4, 1], [4, 2], [4, 3], [2, 4]].map(([r, y], i) => B(`esfera ${i + 1}`, 'head', [-r / 2 - (i % 4 ? 1 : 0), 34 + y, -r / 2 - (i % 4 ? 1 : 0)], [r + (i % 4 ? 2 : 0), 1, r + (i % 4 ? 2 : 0)], '#8b7bff')),
  };

  // aumenta/diminui um conjunto de pecas em torno do centro dele
  function scale(cubes, k) {
    const mid = [0, 1, 2].map(i => (Math.min(...cubes.map(c => c.from[i])) + Math.max(...cubes.map(c => c.from[i] + c.size[i]))) / 2);
    for (const c of cubes) {
      c.from = c.from.map((v, i) => mid[i] + (v - mid[i]) * k);
      c.pivot = c.pivot.map((v, i) => mid[i] + (v - mid[i]) * k);
      c.size = c.size.map(v => Math.min(64, Math.max(0.1, v * k)));
    }
  }

  // desenho 2D vira 3D: junta pixels vizinhos da mesma cor em placas
  function voxelize(data, w, h) {
    const px = 16 / Math.max(w, h);
    let rects;
    for (const step of [1, 32, 64, 128]) { // muitas pecas: reduz as cores e tenta de novo
      const color = Array.from({ length: w * h }, (_, i) => data[i * 4 + 3] < 128 ? null :
        '#' + [0, 1, 2].map(k => Math.min(255, Math.floor(data[i * 4 + k] / step) * step + (step >> 1)).toString(16).padStart(2, '0')).join(''));
      rects = [];
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const col = color[y * w + x];
        if (!col) continue;
        let rw = 1, rh = 1;
        while (x + rw < w && color[y * w + x + rw] === col) rw++;
        while (y + rh < h && color.slice((y + rh) * w + x, (y + rh) * w + x + rw).every(c => c === col)) rh++;
        for (let j = y; j < y + rh; j++) color.fill(null, j * w + x, j * w + x + rw);
        rects.push([x, y, rw, rh, col]);
      }
      if (rects.length <= 300) break;
    }
    return rects.map(([x, y, rw, rh, col], i) => cube({ name: `pixel ${i + 1}`, part: 'body', color: col,
      from: [(w / 2 - x - rw) * px, 18 + (h / 2 - y - rh) * px, 3], size: [rw * px, rh * px, 1] }));
  }

  // recorta a regiao uv [x1,y1,x2,y2] da textura (aceita invertida)
  function crop(img, [x1, y1, x2, y2]) {
    const w = Math.min(256, Math.max(1, Math.round(Math.abs(x2 - x1)))), h = Math.min(256, Math.max(1, Math.round(Math.abs(y2 - y1))));
    const d = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const sx = Math.floor(x1 + (x2 - x1) * (x + 0.5) / w), sy = Math.floor(y1 + (y2 - y1) * (y + 0.5) / h);
      if (sx >= 0 && sy >= 0 && sx < img.w && sy < img.h) d.set(img.d.subarray((sy * img.w + sx) * 4, (sy * img.w + sx) * 4 + 4), (y * w + x) * 4);
    }
    return { w, h, d };
  }

  // .bbmodel do Blockbench -> pecas. textures = [{w,h,d}] ja decodificadas, na ordem do arquivo
  function fromBbmodel(bb, textures) {
    if (!bb || !Array.isArray(bb.elements)) throw new Error('Não é um arquivo .bbmodel');
    const partOf = {};
    const walk = (nodes, part) => (nodes || []).forEach(o => {
      if (typeof o === 'string') partOf[o] = part;
      else walk(o.children, PARTS[o.name] ? o.name : part);
    });
    walk(bb.outliner, 'body');
    const vec = (a, def) => (Array.isArray(a) && a.length === 3 && a.every(Number.isFinite) ? a : def);
    const list = bb.elements.filter(e => (e.type || 'cube') === 'cube' && vec(e.from) && vec(e.to));
    if (!list.length) throw new Error('O arquivo não tem cubos (malhas não são suportadas)');
    if (list.length > 1000) throw new Error('Mais de 1000 cubos');
    return list.map(e => {
      const inf = Number(e.inflate) || 0;
      const c = cube({ name: String(e.name || 'cubo'), part: partOf[e.uuid] || 'body', from: e.from.map(v => v - inf),
        size: e.to.map((v, i) => Math.min(64, Math.max(0.1, v - e.from[i] + inf * 2))), rot: vec(e.rotation, [0, 0, 0]), pivot: vec(e.origin, [0, 0, 0]).slice(), color: '#c9ccd8' });
      c.faces = {};
      for (const f of FACES) {
        const face = e.faces?.[f], t = face && textures[face.texture];
        if (!t || !Array.isArray(face.uv)) continue;
        const meta = bb.textures[face.texture];
        const kx = t.w / (meta.uv_width || bb.resolution?.width || t.w), ky = t.h / (meta.uv_height || bb.resolution?.height || t.h);
        c.faces[f] = crop(t, face.uv.map((v, i) => v * (i % 2 ? ky : kx)));
      }
      return c;
    });
  }

  // ---------- efeitos de cor animados ----------
  const FRAMES = 20; // um ciclo de 2 s, 2 ticks por quadro
  const hue = h => [0, 2 / 3, 1 / 3].map(o => 255 * Math.min(1, Math.max(0, Math.abs(((h + o) % 1) * 6 - 3) - 1)));

  function effect(data, w, h, type, phase) {
    const d = data.slice(), p = ((phase % 1) + 1) % 1, TAU = Math.PI * 2;
    if (type === 'none') return d;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      let white = 0;
      if (type === 'rainbow') {
        const light = (d[i] + d[i + 1] + d[i + 2]) / 765 * 0.6 + 0.4;
        hue(p + y / h * 0.4).forEach((v, k) => (d[i + k] = v * light));
      }
      if (type === 'glow') white = 0.3 + 0.3 * Math.sin(p * TAU);
      if (type === 'wave') white = 0.8 * Math.max(0, Math.cos((y / h + p) * TAU)) ** 6;
      if (type === 'shine') white = 0.9 * Math.max(0, Math.cos(((x / w + y / h) / 2 - p) * TAU)) ** 16;
      if (type === 'stars') { const n = (x * 73 + y * 151 + x * y * 7) % 61; if (n < 2) white = Math.max(0, Math.sin((p + n / 2 + x / 17) * TAU)); }
      if (type === 'blink' && p >= 0.5) d[i + 3] = 0;
      if (white > 0) for (let k = 0; k < 3; k++) d[i + k] += (255 - d[i + k]) * white;
    }
    return d;
  }

  const hasFx = cubes => cubes.some(c => c.fx && c.fx.type !== 'none');

  // todos os quadros do atlas empilhados (formato .mcmeta do Java)
  function atlasStrip(cubes) {
    const first = pack(cubes, 0), data = new Uint8ClampedArray(first.data.length * FRAMES);
    for (let i = 0; i < FRAMES; i++) data.set(pack(cubes, i / FRAMES).data, i * first.data.length);
    return { W: first.W, H: first.W * FRAMES, data };
  }

  // ---------- textura / atlas ----------
  function pack(cubes, phase) {
    const items = cubes.flatMap(c => FACES.map(f => ({ c, f, w: c.faces[f].w, h: c.faces[f].h }))).sort((a, b) => b.h - a.h);
    for (let W = 16; ; W *= 2) {
      let x = 0, y = 0, row = 0, ok = true;
      for (const r of items) {
        if (r.w > W) { ok = false; break; }
        if (x + r.w > W) { x = 0; y += row; row = 0; }
        r.x = x; r.y = y; x += r.w; row = Math.max(row, r.h);
      }
      if (!ok || y + row > W) continue;
      const data = new Uint8ClampedArray(W * W * 4), uv = {};
      for (const r of items) {
        const fx = r.c.fx, src = phase === undefined || !fx || fx.type === 'none' ? r.c.faces[r.f].d
          : effect(r.c.faces[r.f].d, r.w, r.h, fx.type, phase * fx.speed);
        for (let j = 0; j < r.h; j++) data.set(src.subarray(j * r.w * 4, (j + 1) * r.w * 4), ((r.y + j) * W + r.x) * 4);
        (uv[r.c.id] = uv[r.c.id] || {})[r.f] = [r.x, r.y, r.w, r.h];
      }
      return { W, H: W, data, uv };
    }
  }

  // ---------- exportacao ----------
  const n = v => Math.round(v * 1000) / 1000;
  const slug = s => (s || 'cosmetico').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'cosmetico';
  const uuid = i => `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`;

  function bbmodel(m, atlas, pngUrl) {
    const elements = m.cubes.map((c, i) => ({
      name: c.name, type: 'cube', uuid: uuid(i + 1), from: c.from.map(n), to: to(c).map(n), origin: c.pivot.map(n), rotation: c.rot, box_uv: false,
      faces: Object.fromEntries(FACES.map(f => { const [x, y, w, h] = atlas.uv[c.id][f]; return [f, { uv: [x, y, x + w, y + h], texture: 0 }]; })),
    }));
    const outliner = Object.keys(PARTS).map((p, i) => ({ name: p, uuid: uuid(900000 + i), origin: PARTS[p], children: elements.filter((_, k) => m.cubes[k].part === p).map(e => e.uuid) })).filter(g => g.children.length);
    return JSON.stringify({ meta: { format_version: '4.10', model_format: 'free', box_uv: false }, name: m.name, resolution: { width: atlas.W, height: atlas.H }, elements, outliner,
      textures: [{ name: slug(m.name) + '.png', id: '0', uuid: uuid(999999), source: pngUrl }] });
  }

  const BPIVOT = p => [-p[0] || 0, p[1], p[2]];
  const boneName = (c, i) => (c.anim.type === 'none' ? c.part : `${slug(c.name)}_${i}`);
  const bonePivot = c => (c.anim.type === 'orbit' ? [0, c.pivot[1], 0] : c.pivot);

  function bedrock(m, atlas) {
    const bones = {};
    const bone = (name, pivot, parent) => bones[name] || (bones[name] = { name, ...(parent && { parent }), pivot: BPIVOT(pivot).map(n), cubes: [] });
    m.cubes.forEach((c, i) => {
      bone(c.part, PARTS[c.part]);
      const b = c.anim.type === 'none' ? bones[c.part] : bone(boneName(c, i), bonePivot(c), c.part);
      const cb = { origin: [n(-(c.from[0] + c.size[0])), n(c.from[1]), n(c.from[2])], size: c.size.map(n), uv: {} };
      if (c.rot.some(v => v)) { cb.pivot = BPIVOT(c.pivot).map(n); cb.rotation = [-c.rot[0] || 0, -c.rot[1] || 0, c.rot[2]]; }
      for (const f of FACES) {
        const [x, y, w, h] = atlas.uv[c.id][f];
        cb.uv[f] = f === 'up' || f === 'down' ? { uv: [x + w, y + h], uv_size: [-w, -h] } : { uv: [x, y], uv_size: [w, h] };
      }
      b.cubes.push(cb);
    });
    return JSON.stringify({ format_version: '1.12.0', 'minecraft:geometry': [{ description: { identifier: 'geometry.' + slug(m.name), texture_width: atlas.W, texture_height: atlas.H, visible_bounds_width: 4, visible_bounds_height: 4, visible_bounds_offset: [0, 1.5, 0] }, bones: Object.values(bones) }] }, null, 2);
  }

  function animation(m) {
    const bones = {};
    m.cubes.forEach((c, i) => {
      const { type, speed, amp, phase = 0 } = c.anim;
      if (type === 'none') return;
      const s = `math.sin(query.anim_time*${n(360 * speed)}+${n(phase)})`;
      bones[boneName(c, i)] =
        type === 'flap' ? { rotation: [0, `${n(side(c) * amp / 2)}*(1+${s})`, 0] } :
        type === 'sway' ? { rotation: [`${-amp}*${s}`, 0, 0] } :
        type === 'wag' ? { rotation: [0, `${-amp}*${s}`, 0] } :
        type === 'spin' || type === 'orbit' ? { rotation: [0, `query.anim_time*${n(-360 * speed)}-${n(phase)}`, 0] } :
        type === 'swing' ? { rotation: [0, 0, `${amp}*${s}`] } :
        type === 'pulse' ? { scale: [0, 1, 2].map(() => `1+${n(amp / 100)}*${s}`) } :
        { position: [0, `${n(amp / 10)}*${s}`, 0] };
    });
    return JSON.stringify({ format_version: '1.8.0', animations: { [`animation.${slug(m.name)}.idle`]: { loop: true, bones } } }, null, 2);
  }

  // modelo de item Java para o slot da cabeca: bloco na cabeca ocupa 10px, entao 1px = 1.6 unidades
  function javaModel(m, atlas) {
    const warnings = [];
    const elements = m.cubes.map(c => {
      let warn = false;
      const conv = p => [p[0] * 1.6 + 8, (p[1] - 28) * 1.6 + 8, p[2] * 1.6 + 8].map(v => { if (v < -16 || v > 32) warn = true; return n(Math.min(32, Math.max(-16, v))); });
      const el = { name: c.name, from: conv(c.from), to: conv(to(c)), faces: {} };
      if (warn) warnings.push(`${c.name}: fora do limite do Java, foi cortado`);
      const axes = [0, 1, 2].filter(i => c.rot[i]);
      if (axes.length) {
        const a = axes[0], angle = Math.max(-45, Math.min(45, Math.round(c.rot[a] / 22.5) * 22.5));
        if (axes.length > 1 || angle !== c.rot[a]) warnings.push(`${c.name}: rotação ajustada (Java só aceita 1 eixo, passos de 22.5 até 45)`);
        el.rotation = { angle, axis: 'xyz'[a], origin: conv(c.pivot) };
      }
      for (const f of FACES) {
        const [x, y, w, h] = atlas.uv[c.id][f], k = 16 / atlas.W;
        el.faces[f] = { uv: (f === 'down' ? [x, y + h, x + w, y] : [x, y, x + w, y + h]).map(v => v * k), texture: '#0' };
      }
      return el;
    });
    const tex = 'item/' + slug(m.name);
    return { json: JSON.stringify({ textures: { 0: tex, particle: tex }, elements }, null, 2), warnings };
  }

  function obj(m, atlas) {
    const out = [`mtllib ${slug(m.name)}.mtl`, 'usemtl tex'];
    let v = 0;
    for (const c of m.cubes) {
      out.push('o ' + slug(c.name) + '_' + v);
      for (const f of FACES) {
        const [x, y, w, h] = atlas.uv[c.id][f];
        corners(c.from, to(c), f).forEach(p => out.push('v ' + rotate(p, c.rot, c.pivot).map(k => n(k / 16)).join(' ')));
        [[x, y], [x + w, y], [x + w, y + h], [x, y + h]].forEach(([a, b]) => out.push(`vt ${a / atlas.W} ${1 - b / atlas.H}`));
        out.push('f ' + [4, 3, 2, 1].map(i => `${v + i}/${v + i}`).join(' '));
        v += 4;
      }
    }
    return out.join('\n');
  }

  const CRC = Array.from({ length: 256 }, (_, i) => { for (let k = 0; k < 8; k++) i = i & 1 ? 0xedb88320 ^ (i >>> 1) : i >>> 1; return i >>> 0; });
  const crc32 = d => { let c = -1; for (const b of d) c = CRC[(c ^ b) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };

  // zip sem compressao
  function zip(files) {
    const enc = new TextEncoder(), parts = [], central = [];
    let off = 0;
    const le = (...pairs) => { const a = []; for (const [v, s] of pairs) for (let i = 0; i < s; i++) a.push((v >>> (8 * i)) & 255); return new Uint8Array(a); };
    for (const [name, content] of Object.entries(files)) {
      const data = typeof content === 'string' ? enc.encode(content) : content, nm = enc.encode(name), crc = crc32(data);
      const head = [[20, 2], [0x800, 2], [0, 2], [0, 2], [33, 2], [crc, 4], [data.length, 4], [data.length, 4], [nm.length, 2], [0, 2]];
      parts.push(le([0x04034b50, 4], ...head), nm, data);
      central.push(le([0x02014b50, 4], [20, 2], ...head, [0, 2], [0, 2], [0, 2], [0, 4], [off, 4]), nm);
      off += 30 + nm.length + data.length;
    }
    const size = central.reduce((s, a) => s + a.length, 0), count = central.length / 2;
    const all = [...parts, ...central, le([0x06054b50, 4], [0, 2], [0, 2], [count, 2], [count, 2], [size, 4], [off, 4], [0, 2])];
    const out = new Uint8Array(all.reduce((s, a) => s + a.length, 0));
    let p = 0;
    for (const a of all) { out.set(a, p); p += a.length; }
    return out;
  }

  // projeto salvo: pixels em base64. Valida o que vem de arquivo.
  function serialize(m) {
    return JSON.stringify(m, (k, v) => (k === 'd' && v instanceof Uint8ClampedArray ? btoa(Array.from(v, b => String.fromCharCode(b)).join('')) : v));
  }
  function parse(text) {
    const m = JSON.parse(text);
    if (!m || !Array.isArray(m.cubes) || ![1, 2, 4, 8].includes(m.res)) throw new Error('Arquivo não é um projeto do estúdio');
    const vec = a => Array.isArray(a) && a.length === 3 && a.every(Number.isFinite);
    for (const c of m.cubes) {
      if (!vec(c.from) || !vec(c.size) || !vec(c.rot) || !vec(c.pivot) || !PARTS[c.part] || !c.anim) throw new Error('Cubo inválido no projeto');
      for (const f of Object.values(c.faces || {})) f.d = Uint8ClampedArray.from(atob(f.d), ch => ch.charCodeAt(0));
      syncFaces(c, m.res);
    }
    return m;
  }

  const api = { FRAMES, effect, hasFx, atlasStrip, scale, voxelize, fromBbmodel, FACES, PARTS, SHADE, TEMPLATES, CATEGORIES, PRIMITIVES, corners, rotate, world, to, hex, cube, mirror, syncFaces, faceSize, newFace, pack, bbmodel, bedrock, animation, javaModel, obj, zip, slug, serialize, parse };
  if (typeof module !== 'undefined') module.exports = api; else G.Core = api;
})(this);
