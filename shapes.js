(function (G) {
  const C = typeof module !== 'undefined' ? require('./core.js') : G.Core;

  function merge(nx, ny, nz, inside) {
    const used = new Uint8Array(nx * ny * nz), boxes = [], id = (x, y, z) => (y * nz + z) * nx + x;
    const free = (x, y, z) => !used[id(x, y, z)] && inside(x, y, z);
    for (let y = 0; y < ny; y++) for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) {
      if (!free(x, y, z)) continue;
      let w = 1, d = 1, h = 1;
      const row = (yy, zz) => { for (let i = x; i < x + w; i++) if (!free(i, yy, zz)) return false; return true; };
      const layer = yy => { for (let k = z; k < z + d; k++) if (!row(yy, k)) return false; return true; };
      while (x + w < nx && free(x + w, y, z)) w++;
      while (z + d < nz && row(y, z + d)) d++;
      while (y + h < ny && layer(y + h)) h++;
      for (let j = y; j < y + h; j++) for (let k = z; k < z + d; k++) for (let i = x; i < x + w; i++) used[id(i, j, k)] = 1;
      boxes.push([x, y, z, w, h, d]);
    }
    return boxes;
  }
  const SOLIDS = {
    'Esfera': (x, y, z) => x * x + y * y + z * z <= 1,
    'Cúpula': (x, y, z) => x * x + ((y + 1) / 2) ** 2 + z * z <= 1,
    'Cone': (x, y, z) => Math.hypot(x, z) <= (1 - y) / 2 + 0.02,
    'Pirâmide': (x, y, z) => Math.max(Math.abs(x), Math.abs(z)) <= (1 - y) / 2 + 0.02,
    'Cilindro': (x, y, z) => x * x + z * z <= 1,
    'Toro': (x, y, z) => (Math.hypot(x, z) - 0.72) ** 2 + (y * 0.28) ** 2 <= 0.28 ** 2,
    'Coração': (x, y) => { const a = x * 1.2, b = y * 1.2 + 0.2; return (a * a + b * b - 1) ** 3 - a * a * b ** 3 <= 0; },
    'Estrela': (x, y) => Math.hypot(x, y) <= 0.45 + 0.55 * Math.max(0, Math.cos(5 * Math.atan2(x, y))) ** 2,
  };
  const SHAPES = [...Object.keys(SOLIDS), 'Anel', 'Disco', 'Chifre', 'Espiral'];

  function shape(o) {
    const w = C.clamp(Math.round(o.w) || 8, 1, 96), h = C.clamp(Math.round(o.h) || 8, 1, 96), d = C.clamp(Math.round(o.d) || 8, 1, 96);
    const sides = C.clamp(Math.round(o.sides) || 16, 3, 64), curve = Number.isFinite(o.curve) ? o.curve : 60;
    const box = (from, size, extra) => C.cube({ name: o.kind.toLowerCase(), from, size, ...extra });
    if (o.kind === 'Anel') {
      const r = w / 2, t = Math.max(1, d / 8), len = 2 * r * Math.tan(Math.PI / sides) + 0.05;
      return Array.from({ length: sides }, (_, i) => box([-len / 2, 0, -r], [len, h, t], { rot: [0, i * 360 / sides, 0], origin: [0, 0, 0] }));
    }
    if (o.kind === 'Disco') {
      const half = Math.max(2, Math.round(sides / 4)), r = w / 2, a = Math.PI / (2 * half), bx = 2 * r * Math.sin(a / 2), bz = 2 * r * Math.cos(a / 2);
      return Array.from({ length: 2 * half }, (_, i) => box([-bx / 2, i * 0.002, -bz / 2], [bx, h, bz], { rot: [0, i * 90 / half, 0], origin: [0, 0, 0] }));
    }
    if (o.kind === 'Chifre' || o.kind === 'Espiral') {
      const n = o.kind === 'Espiral' ? sides * 2 : Math.min(sides, 16), step = h / n, out = [];
      let p = [0, 0, 0];
      for (let i = 0; i < n; i++) {
        if (o.kind === 'Espiral') { const a = i / sides * Math.PI * 2, s = Math.max(1, w / 6); out.push(box([Math.cos(a) * w / 2 - s / 2, i * step, Math.sin(a) * w / 2 - s / 2], [s, Math.max(s, step), s])); continue; }
        const s = Math.max(0.6, w * (1 - i / n * 0.8)), rot = [0, 0, -curve * i / n];
        out.push(box([p[0] - s / 2, p[1], p[2] - s / 2], [s, step * 1.25, s], { rot, origin: [...p] }));
        p = C.apply(C.pivotMatrix(p, rot), [p[0], p[1] + step, p[2]]);
      }
      return out;
    }
    const test = SOLIDS[o.kind]; if (!test) throw new Error('Forma desconhecida: ' + o.kind);
    const inside = (x, y, z) => x >= 0 && y >= 0 && z >= 0 && x < w && y < h && z < d && test((x + 0.5) / w * 2 - 1, (y + 0.5) / h * 2 - 1, (z + 0.5) / d * 2 - 1);
    const shell = (x, y, z) => inside(x, y, z) && [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].some(([a, b, c]) => !inside(x + a, y + b, z + c));
    return merge(w, h, d, o.hollow ? shell : inside).map(([x, y, z, bw, bh, bd]) => box([x - w / 2, y, z - d / 2], [bw, bh, bd]));
  }

  const FACE_AXIS = { east: [0, 1], west: [0, 0], up: [1, 1], down: [1, 0], south: [2, 1], north: [2, 0] };
  const zero = () => Array.from({ length: 8 }, () => [0, 0, 0]);
  const flat = verts => verts.every(v => v.every(x => !x));

  function extrude(c, face, dist, taper = 1) {
    const [axis, side] = FACE_AXIS[face], bit = 1 << axis, old = c.verts || zero();
    const from = [...c.from], size = [...c.size];
    from[axis] = side ? c.from[axis] + c.size[axis] : c.from[axis] - dist; size[axis] = dist;
    const verts = old.map((_, i) => {
      const base = (i & ~bit) | (side ? bit : 0), outer = !!(i & bit) === !!side, out = [...old[base]];
      if (outer && taper !== 1) for (let k = 0; k < 3; k++) if (k !== axis) {
        const mid = [0, 1, 2, 3, 4, 5, 6, 7].filter(j => !!(j & bit) === !!side).reduce((s, j) => s + c.from[k] + (j >> k & 1) * c.size[k] + old[j][k], 0) / 4;
        const at = c.from[k] + (base >> k & 1) * c.size[k] + old[base][k];
        out[k] += (mid + (at - mid) * taper) - at;
      }
      return out;
    });
    const cube = { ...structuredClone(c), id: C.uid(), name: c.name + ' extrusão', from, size, origin: [...C.originOf(c)], twin: undefined };
    if (flat(verts)) delete cube.verts; else cube.verts = verts;
    return cube;
  }

  function split(c, axis, n) {
    const bit = 1 << axis, origin = [...C.originOf(c)];
    return Array.from({ length: n }, (_, k) => {
      const from = [...c.from], size = [...c.size];
      size[axis] = c.size[axis] / n; from[axis] = c.from[axis] + size[axis] * k;
      const cube = { ...structuredClone(c), id: C.uid(), from, size, origin, twin: undefined };
      if (c.verts) cube.verts = c.verts.map((_, i) => {
        const t = (k + (i & bit ? 1 : 0)) / n, a = c.verts[i & ~bit], b = c.verts[i | bit];
        return a.map((v, j) => v + (b[j] - v) * t);
      });
      return cube;
    });
  }

  const FACE_UV = { north: [[0, -1], [1, -1]], south: [[0, 1], [1, -1]], east: [[2, -1], [1, -1]], west: [[2, 1], [1, -1]], up: [[0, 1], [2, 1]], down: [[0, 1], [2, -1]] };
  function slicePaint(tex, piece, old, oldUV, axis, k, n) {
    for (const f of C.FACES) {
      const [x, y, w, h] = piece.uv[f], [ox, oy, ow, oh] = oldUV[f], [u, v] = FACE_UV[f];
      const part = (t, [a, dir]) => (a !== axis ? t : dir > 0 ? (k + t) / n : (n - 1 - k + t) / n);
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        const sx = ox + Math.min(ow - 1, Math.floor(part((i + 0.5) / w, u) * ow)), sy = oy + Math.min(oh - 1, Math.floor(part((j + 0.5) / h, v) * oh)), at = (sy * old.w + sx) * 4;
        tex.d.set(old.d.subarray(at, at + 4), ((y + j) * tex.w + x + i) * 4);
      }
    }
  }

  function repeat(cubes, o) {
    const out = [], n = C.clamp(Math.round(o.count) || 1, 1, 128);
    for (let i = 1; i < n; i++) for (const c of cubes) {
      const copy = { ...structuredClone(c), id: C.uid(), twin: undefined };
      if (o.radial) {
        const turn = C.pivotMatrix(o.center, [0, 360 * i / n, 0]), from = C.originOf(c), to = C.apply(turn, from);
        copy.from = c.from.map((v, k) => v + to[k] - from[k]); copy.origin = to; copy.rot = [c.rot[0], c.rot[1] + 360 * i / n, c.rot[2]];
      } else {
        copy.from = c.from.map((v, k) => v + o.step[k] * i); if (c.origin) copy.origin = c.origin.map((v, k) => v + o.step[k] * i);
      }
      out.push(copy);
    }
    return out;
  }

  function fromImage(img, depth = 1) {
    const color = (x, y) => { const i = (y * img.w + x) * 4; return img.d[i + 3] < 128 ? null : C.toHex(img.d.subarray(i, i + 3)); };
    const used = new Set(), cubes = [];
    for (let y = 0; y < img.h; y++) for (let x = 0; x < img.w; x++) {
      const col = color(x, y); if (!col || used.has(y * img.w + x)) continue;
      const free = (a, b) => a < img.w && b < img.h && !used.has(b * img.w + a) && color(a, b) === col;
      let w = 1, h = 1;
      while (free(x + w, y)) w++;
      while (Array.from({ length: w }, (_, i) => free(x + i, y + h)).every(Boolean)) h++;
      for (let b = y; b < y + h; b++) for (let a = x; a < x + w; a++) used.add(b * img.w + a);
      cubes.push(C.cube({ name: 'ponto', from: [x - img.w / 2, 12 + img.h - y - h, 3], size: [w, h, depth], color: col }));
    }
    if (cubes.length > 2000) throw new Error('Imagem com detalhe demais: use uma de até 48×48.');
    return cubes;
  }

  function fromBbmodel(bb, images = []) {
    if (!bb || !Array.isArray(bb.elements)) throw new Error('Este arquivo não é um .bbmodel.');
    const m = C.model(bb.name || 'importado'), byUuid = new Map(), groups = new Map(), sources = [];
    const vec = (a, f = [0, 0, 0]) => (Array.isArray(a) && a.length === 3 && a.every(v => Number.isFinite(+v)) ? a.map(Number) : [...f]);
    for (const e of bb.elements) {
      const mine = e.type === 'mesh' && e.atelie;
      if (e.type && e.type !== 'cube' && !mine) continue;
      const from = vec(mine ? mine.from : e.from), to = mine ? from.map((v, i) => v + vec(mine.size)[i]) : vec(e.to), inf = +e.inflate || 0;
      const c = C.cube({ name: String(e.name || 'cubo'), from: from.map(v => v - inf), size: from.map((v, i) => C.clamp(to[i] - v + 2 * inf, 0.01, C.MAX)), rot: vec(e.rotation), origin: vec(e.origin), hidden: e.visibility === false });
      let faces = e.faces || {};
      if (mine) {
        if (mine.verts?.length === 8) c.verts = mine.verts.map(v => vec(v));
        faces = Object.fromEntries(C.FACES.map(f => { const [x, y, w, h] = mine.uv[f]; return [f, { uv: [x, y, x + w, y + h], texture: 0 }]; }));
      }
      byUuid.set(e.uuid, c); m.cubes.push(c); sources.push([c, faces]);
    }
    if (!m.cubes.length) throw new Error('O arquivo não tem cubos (malhas não são suportadas).');
    const boneFor = name => { const n = String(name).toLowerCase().replace(/[^a-z]/g, ''); return Object.keys(C.BONES).find(b => n === b.toLowerCase()); };
    const walk = (nodes, parent, bone) => {
      for (const n of nodes || []) {
        if (typeof n === 'string') { const c = byUuid.get(n); if (c) { c.parent = parent; c.bone = bone; } continue; }
        const b = boneFor(n.name) || bone;
        const plain = boneFor(n.name) && vec(n.origin).join() === C.BONES[b].join() && vec(n.rotation).every(v => !v) && !(bb.animations || []).some(a => a.animators?.[n.uuid]);
        if (plain) { walk(n.children, parent, b); continue; }
        const g = C.group({ name: String(n.name || 'grupo'), parent, bone: b, origin: vec(n.origin), rot: vec(n.rotation) });
        m.groups.push(g); groups.set(n.uuid, g); walk(n.children, g.id, b);
      }
    };
    walk(bb.outliner, null, 'body');
    C.build(m);
    const res = bb.resolution || { width: 16, height: 16 };
    for (const [c, faces] of sources) for (const f of C.FACES) {
      const s = faces[f], img = s && images[s.texture ?? 0]; if (!img || !Array.isArray(s.uv)) continue;
      const k = [img.w / res.width, img.h / res.height], [u1, v1, u2, v2] = s.uv, [x, y, w, h] = c.uv[f];
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        const sx = C.clamp(Math.floor((u1 + (u2 - u1) * (i + 0.5) / w) * k[0]), 0, img.w - 1), sy = C.clamp(Math.floor((v1 + (v2 - v1) * (j + 0.5) / h) * k[1]), 0, img.h - 1);
        m.tex.d.set(img.d.subarray((sy * img.w + sx) * 4, (sy * img.w + sx) * 4 + 4), ((y + j) * m.tex.w + x + i) * 4);
      }
    }
    for (const a of bb.animations || []) {
      const tracks = {};
      for (const [uuid, an] of Object.entries(a.animators || {})) {
        const g = groups.get(uuid); if (!g) continue;
        const keys = new Map();
        for (const k of an.keyframes || []) {
          const t = +(+k.time).toFixed(2), p = k.data_points?.[0]; if (!p || !Number.isFinite(t)) continue;
          const key = keys.get(t) || keys.set(t, { t, rot: [0, 0, 0], pos: [0, 0, 0], scale: 1, ease: 'linear' }).get(t), v = ['x', 'y', 'z'].map(x => parseFloat(p[x]) || 0);
          if (k.channel === 'rotation') key.rot = v; else if (k.channel === 'position') key.pos = v; else if (k.channel === 'scale') key.scale = v[0] || 1;
        }
        if (keys.size) tracks[g.id] = [...keys.values()].sort((x, y) => x.t - y.t);
      }
      if (+a.length > 0) m.anims.push({ name: String(a.name || 'animação'), len: +a.length, loop: a.loop === 'once' || a.loop === 'hold' ? a.loop : 'loop', tracks });
    }
    return m;
  }

  const api = { extrude, split, slicePaint, SHAPES, SOLIDS, merge, shape, repeat, fromImage, fromBbmodel };
  if (typeof module !== 'undefined') module.exports = api; else G.Shapes = api;
})(this);
