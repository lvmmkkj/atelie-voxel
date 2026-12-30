(function (G) {
  const FACES = ['north', 'south', 'east', 'west', 'up', 'down'];
  const BONES = { head: [0, 24, 0], body: [0, 24, 0], rightArm: [5, 22, 0], leftArm: [-5, 22, 0], rightLeg: [2, 12, 0], leftLeg: [-2, 12, 0], root: [0, 0, 0] };
  const BONE_NAMES = { head: 'Cabeça', body: 'Corpo', rightArm: 'Braço direito', leftArm: 'Braço esquerdo', rightLeg: 'Perna direita', leftLeg: 'Perna esquerda', root: 'Chão (não segue o corpo)' };
  const MAX = 1024, FACE_MAX = 256;
  const uid = () => Math.random().toString(36).slice(2, 10);
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const toHex = rgb => '#' + [...rgb].slice(0, 3).map(v => v.toString(16).padStart(2, '0')).join('');
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const slug = s => String(s).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'cosmetico';

  const ident = () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  function mul(a, b) {
    const o = new Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    return o;
  }
  const translate = (x, y, z) => { const m = ident(); m[12] = x; m[13] = y; m[14] = z; return m; };
  function pivotMatrix(o, rot, s = 1, p = [0, 0, 0]) {
    const [a, b, c] = rot.map(d => d * Math.PI / 180), ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cc = Math.cos(c), sc = Math.sin(c);
    const r = [cc * cb * s, sc * cb * s, -sb * s, 0,
      (cc * sb * sa - sc * ca) * s, (sc * sb * sa + cc * ca) * s, cb * sa * s, 0,
      (cc * sb * ca + sc * sa) * s, (sc * sb * ca - cc * sa) * s, cb * ca * s, 0, 0, 0, 0, 1];
    return mul(translate(o[0] + p[0], o[1] + p[1], o[2] + p[2]), mul(r, translate(-o[0], -o[1], -o[2])));
  }
  const apply = (m, p) => [0, 1, 2].map(i => m[i] * p[0] + m[4 + i] * p[1] + m[8 + i] * p[2] + m[12 + i]);

  const vertexIndex = (p, from, size) => p.reduce((s, v, i) => s + (Math.abs(v - from[i] - size[i]) < Math.abs(v - from[i]) ? 1 << i : 0), 0);
  const mirrorVerts = verts => verts && verts.map((_, i) => { const [x, y, z] = verts[i ^ 1]; return [-x, y, z]; });
  function corners(from, size, f, verts) {
    const [x0, y0, z0] = from, [x1, y1, z1] = from.map((v, i) => v + size[i]);
    return {
      north: [[x1, y1, z0], [x0, y1, z0], [x0, y0, z0], [x1, y0, z0]],
      south: [[x0, y1, z1], [x1, y1, z1], [x1, y0, z1], [x0, y0, z1]],
      east: [[x1, y1, z1], [x1, y1, z0], [x1, y0, z0], [x1, y0, z1]],
      west: [[x0, y1, z0], [x0, y1, z1], [x0, y0, z1], [x0, y0, z0]],
      up: [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]],
      down: [[x0, y0, z1], [x1, y0, z1], [x1, y0, z0], [x0, y0, z0]],
    }[f].map((p, n) => {
      if (!verts) return p;
      const offset = verts[CORNER[f][n]];
      return p.map((v, i) => v + offset[i]);
    });
  }

  const CORNER = { north: [3, 2, 0, 1], south: [6, 7, 5, 4], east: [7, 3, 1, 5], west: [2, 6, 4, 0], up: [2, 3, 7, 6], down: [4, 5, 1, 0] };

  const model = (name = 'Meu cosmetico') => ({ app: 'atelie2', name, density: 2, groups: [], cubes: [], anims: [], tex: { w: 64, h: 64, d: new Uint8ClampedArray(64 * 64 * 4) } });
  const group = (o = {}) => ({ id: uid(), name: 'grupo', parent: null, bone: 'body', origin: [0, 0, 0], rot: [0, 0, 0], hidden: false, locked: false, ...o });
  const cube = (o = {}) => ({ id: uid(), name: 'cubo', parent: null, bone: 'body', from: [-2, 16, 3], size: [4, 4, 4], origin: null, rot: [0, 0, 0], color: '#8b7bff', hidden: false, locked: false, uv: {}, ...o });
  const originOf = c => c.origin || c.from.map((v, i) => v + c.size[i] / 2);

  function chain(m, item) {
    const list = [];
    for (let g = m.groups.find(x => x.id === item.parent); g && !list.includes(g); g = m.groups.find(x => x.id === g.parent)) list.unshift(g);
    return list;
  }
  const rootOf = (m, item) => chain(m, item)[0] || item;
  const boneOf = (m, item) => rootOf(m, item).bone;
  const hiddenIn = (m, c) => c.hidden || chain(m, c).some(g => g.hidden);
  const lockedIn = (m, c) => c.locked || chain(m, c).some(g => g.locked);
  function matrixOf(m, c, pose) {
    let out = ident();
    for (const g of chain(m, c)) {
      const k = pose?.(g);
      out = mul(out, pivotMatrix(g.origin, g.rot.map((v, i) => v + (k?.rot[i] || 0)), k?.scale ?? 1, k?.pos));
    }
    return mul(out, pivotMatrix(originOf(c), c.rot));
  }

  function faceSize(c, f, density) {
    const [w, h, d] = c.size, s = f === 'up' || f === 'down' ? [w, d] : f === 'east' || f === 'west' ? [d, h] : [w, h];
    return s.map(v => clamp(Math.round(v * density), 1, FACE_MAX));
  }
  function layout(m) {
    if (m.uvManual) return place(m);
    const items = [];
    for (const c of m.cubes) for (const f of FACES) { const [w, h] = faceSize(c, f, m.density); items.push({ c, f, w, h, old: c.uv[f] }); }
    const same = items.every(i => i.old && i.old[2] === i.w && i.old[3] === i.h);
    if (same && !overlaps(items, m.tex) && !m.repack) return false;
    delete m.repack;
    items.sort((a, b) => b.h - a.h || b.w - a.w);
    let W = 64;
    for (; ; W *= 2) {
      let x = 0, y = 0, row = 0, fits = true;
      for (const r of items) {
        if (r.w > W) { fits = false; break; }
        if (x + r.w > W) { x = 0; y += row; row = 0; }
        r.x = x; r.y = y; x += r.w; row = Math.max(row, r.h);
      }
      if (fits && y + row <= W) break;
      if (W >= 8192) throw new Error('Textura grande demais: reduza a densidade ou o tamanho.');
    }
    const copy = source => {
    const d = new Uint8ClampedArray(W * W * 4);
    for (const r of items) {
      const o = r.old, col = [...hex(r.c.color), 255];
      for (let j = 0; j < r.h; j++) for (let i = 0; i < r.w; i++) {
        const to = ((r.y + j) * W + r.x + i) * 4;
        if (!o) { d.set(col, to); continue; }
        const from = ((o[1] + Math.floor(j * o[3] / r.h)) * m.tex.w + o[0] + Math.floor(i * o[2] / r.w)) * 4;
        for (let k = 0; k < 4; k++) d[to + k] = source[from + k];
      }
    }
    return d;
    };
    const d = copy(m.tex.d);
    for (const alt of m.alts || []) alt.d = copy(alt.d);
    for (const r of items) r.c.uv[r.f] = [r.x, r.y, r.w, r.h];
    m.tex = { w: W, h: W, d };
    return true;
  }
  function place(m) {
    const missing = [];
    let W = m.tex.w, x = 0, y = 0, row = 0;
    for (const c of m.cubes) for (const f of FACES) {
      const r = c.uv[f];
      if (r && r[0] >= 0 && r[1] >= 0 && r[0] + r[2] <= m.tex.w && r[1] + r[3] <= m.tex.h) y = Math.max(y, r[1] + r[3]);
      else { const [w, h] = faceSize(c, f, m.density); missing.push({ c, f, w, h }); }
    }
    if (!missing.length) return false;
    for (const r of missing) {
      while (r.w > W) W *= 2;
      if (x + r.w > W) { x = 0; y += row; row = 0; }
      r.x = x; r.y = y; x += r.w; row = Math.max(row, r.h);
    }
    while (W < y + row) W *= 2;
    if (W > 8192) throw new Error('Textura grande demais: use Imagem > Reorganizar textura.');
    const grow = source => { const d = new Uint8ClampedArray(W * W * 4); for (let j = 0; j < m.tex.h; j++) d.set(source.subarray(j * m.tex.w * 4, (j + 1) * m.tex.w * 4), j * W * 4); return d; };
    const d = grow(m.tex.d);
    for (const alt of m.alts || []) alt.d = grow(alt.d);
    for (const r of missing) {
      const color = [...hex(r.c.color), 255];
      for (let j = 0; j < r.h; j++) for (let i = 0; i < r.w; i++) for (const target of [d, ...(m.alts || []).map(a => a.d)]) target.set(color, ((r.y + j) * W + r.x + i) * 4);
      r.c.uv[r.f] = [r.x, r.y, r.w, r.h];
    }
    m.tex = { w: W, h: W, d };
    return true;
  }
  function overlaps(items, tex) {
    const seen = new Set();
    for (const i of items) {
      const [x, y, w, h] = i.old, key = x + ',' + y;
      if (seen.has(key) || x + w > tex.w || y + h > tex.h) return true;
      seen.add(key);
    }
    return false;
  }
  function fillFace(m, c, f, color = c.color, shade = true) {
    const [x, y, w, h] = c.uv[f], rgb = hex(color);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const edge = shade && (j === h - 1 || i === w - 1) && w > 2 && h > 2 ? 0.82 : 1;
      const k = shade ? edge * (1.08 - 0.16 * (j / Math.max(1, h - 1))) : 1;
      m.tex.d.set([rgb[0] * k, rgb[1] * k, rgb[2] * k, 255], ((y + j) * m.tex.w + x + i) * 4);
    }
  }
  function build(m) { layout(m); for (const c of m.cubes) for (const f of FACES) fillFace(m, c, f); return m; }

  function adjust(tex, rect, op, value = 0) {
    const [x, y, w, h] = rect, d = tex.d, at = (i, j) => ((y + j) * tex.w + x + i) * 4;
    if (op === 'flipH' || op === 'flipV' || op === 'rotate') {
      const src = d.slice();
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        const si = op === 'flipH' ? w - 1 - i : op === 'flipV' ? i : Math.floor(j * w / h), sj = op === 'flipH' ? j : op === 'flipV' ? h - 1 - j : h - 1 - Math.floor(i * h / w);
        d.set(src.subarray(at(si, sj), at(si, sj) + 4), at(i, j));
      }
      return;
    }
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const p = at(i, j);
      if (!d[p + 3]) continue;
      let [r, g, b] = [d[p], d[p + 1], d[p + 2]];
      if (op === 'invert') [r, g, b] = [255 - r, 255 - g, 255 - b];
      else if (op === 'brightness') [r, g, b] = [r, g, b].map(v => v + value * 2.55);
      else if (op === 'contrast') [r, g, b] = [r, g, b].map(v => (v - 128) * (1 + value / 100) + 128);
      else if (op === 'opacity') d[p + 3] = d[p + 3] * clamp(1 + value / 100, 0, 1);
      else if (op === 'saturation') { const l = 0.3 * r + 0.59 * g + 0.11 * b; [r, g, b] = [r, g, b].map(v => l + (v - l) * (1 + value / 100)); }
      else if (op === 'hue') {
        const a = value * Math.PI / 180, cs = Math.cos(a), sn = Math.sin(a), k = (1 - cs) / 3, s = Math.sqrt(1 / 3) * sn;
        [r, g, b] = [r * (cs + k) + g * (k - s) + b * (k + s), r * (k + s) + g * (cs + k) + b * (k - s), r * (k - s) + g * (k + s) + b * (cs + k)];
      }
      d[p] = r; d[p + 1] = g; d[p + 2] = b;
    }
  }

  const EASES = { linear: t => t, smooth: t => t * t * (3 - 2 * t), in: t => t * t, out: t => t * (2 - t), step: () => 0 };
  const animTime = (a, t) => (a.loop === 'once' ? Math.min(t, a.len) : a.loop === 'pingpong' ? a.len - Math.abs((t % (2 * a.len)) - a.len) : t % a.len);
  function sample(keys, t) {
    if (!keys?.length) return null;
    let i = keys.findIndex(k => k.t > t);
    if (i === 0) return keys[0];
    if (i < 0) return keys[keys.length - 1];
    const a = keys[i - 1], b = keys[i], n = EASES[a.ease || 'linear']((t - a.t) / (b.t - a.t)), mix = (x, y) => x + (y - x) * n;
    return { rot: a.rot.map((v, j) => mix(v, b.rot[j])), pos: a.pos.map((v, j) => mix(v, b.pos[j])), scale: mix(a.scale, b.scale) };
  }

  const b64 = d => { let s = ''; for (let i = 0; i < d.length; i += 0x8000) s += String.fromCharCode.apply(null, d.subarray(i, i + 0x8000)); return btoa(s); };
  const unb64 = s => Uint8ClampedArray.from(atob(s), ch => ch.charCodeAt(0));
  const serialize = m => JSON.stringify({ ...m, tex: { ...m.tex, d: b64(m.tex.d) }, alts: (m.alts || []).map(a => ({ ...a, d: b64(a.d) })) });
  const vec = a => Array.isArray(a) && a.length === 3 && a.every(Number.isFinite);
  function parse(text) {
    const m = JSON.parse(text);
    if (m && !m.app && Array.isArray(m.cubes)) return fromOld(m);
    if (!m || m.app !== 'atelie2' || !Array.isArray(m.cubes) || !Array.isArray(m.groups)) throw new Error('Este arquivo não é um projeto do Ateliê Voxel.');
    for (const c of m.cubes) if (!vec(c.from) || !vec(c.size) || !vec(c.rot) || !(c.bone in BONES)) throw new Error('Projeto com cubo inválido.');
    for (const g of m.groups) if (!vec(g.origin) || !vec(g.rot) || !(g.bone in BONES)) throw new Error('Projeto com grupo inválido.');
    m.tex.d = unb64(m.tex.d);
    if (m.tex.d.length !== m.tex.w * m.tex.h * 4) throw new Error('Textura do projeto está corrompida.');
    m.alts = (m.alts || []).map(a => ({ name: String(a.name), d: unb64(a.d) })).filter(a => a.d.length === m.tex.d.length);
    for (const c of m.cubes) if (c.verts && !(c.verts.length === 8 && c.verts.every(vec))) delete c.verts;
    m.anims = (m.anims || []).filter(a => a && a.len > 0 && a.tracks);
    return m;
  }
  function fromOld(old) {
    const m = model(old.name), groups = new Map(), faces = [];
    m.density = old.res || 2;
    for (const o of old.cubes) {
      if (!vec(o.from) || !vec(o.size)) throw new Error('Projeto antigo com peça inválida.');
      const bone = o.part in BONES ? o.part : 'body', name = o.layer || 'Peças', key = name + '|' + bone;
      if (!groups.has(key)) groups.set(key, group({ name, bone, origin: [...BONES[bone]] }));
      const c = cube({ name: o.name, parent: groups.get(key).id, bone, from: [...o.from], size: [...o.size], rot: o.rot || [0, 0, 0], origin: o.pivot ? [...o.pivot] : null, color: o.color || '#8b7bff', hidden: !!o.hidden, locked: !!o.locked });
      m.cubes.push(c); faces.push([c, o.faces || {}]);
    }
    m.groups = [...groups.values()];
    build(m);
    for (const [c, fs] of faces) for (const f of FACES) {
      const s = fs[f]; if (!s?.d) continue;
      const src = unb64(s.d), [x, y, w, h] = c.uv[f];
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        const p = (Math.floor(j * s.h / h) * s.w + Math.floor(i * s.w / w)) * 4;
        m.tex.d.set(src.subarray(p, p + 4), ((y + j) * m.tex.w + x + i) * 4);
      }
    }
    return m;
  }

  const uuid = s => { const h = [...s.padEnd(16, '0')].map(c => c.charCodeAt(0).toString(16).padStart(2, '0')).join('').slice(0, 32); return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`; };
  const faceUV = ([x, y, w, h], f) => (f === 'up' || f === 'down' ? { uv: [x + w, y + h], uv_size: [-w, -h] } : { uv: [x, y], uv_size: [w, h] });
  const bbUV = ([x, y, w, h], f) => (f === 'up' || f === 'down' ? [x + w, y + h, x, y] : [x, y, x + w, y + h]);
  const n = v => +v.toFixed(4);
  const gname = g => slug(g.name) + '_' + g.id.slice(0, 4);

  function meshElement(c) {
    const o = originOf(c), vertices = {}, faces = {};
    for (const f of FACES) {
      const pts = corners(c.from, c.size, f, c.verts), [x, y, w, h] = c.uv[f], uv = [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], ids = CORNER[f].map(i => 'v' + i);
      pts.forEach((p, i) => (vertices[ids[i]] = p.map((v, k) => n(v - o[k]))));
      faces[f] = { vertices: [ids[0], ids[3], ids[2], ids[1]], uv: Object.fromEntries(ids.map((id, i) => [id, uv[i]])), texture: 0 };
    }
    return { name: c.name, uuid: uuid(c.id), type: 'mesh', origin: o, rotation: c.rot, visibility: !c.hidden, vertices, faces, atelie: { from: c.from, size: c.size, verts: c.verts, uv: c.uv } };
  }
  function bbmodel(m, png) {
    const elements = m.cubes.map(c => (c.verts ? meshElement(c) : { name: c.name, uuid: uuid(c.id), type: 'cube', box_uv: false, from: c.from, to: c.from.map((v, i) => n(v + c.size[i])), origin: originOf(c), rotation: c.rot, visibility: !c.hidden,
      faces: Object.fromEntries(FACES.map(f => [f, { uv: bbUV(c.uv[f], f), texture: 0 }])) }));
    const node = g => ({ name: g.name, uuid: uuid(g.id), origin: g.origin, rotation: g.rot, isOpen: true, visibility: !g.hidden,
      children: [...m.groups.filter(x => x.parent === g.id).map(node), ...m.cubes.filter(c => c.parent === g.id).map(c => uuid(c.id))] });
    const bones = Object.keys(BONES).map(b => {
      const children = [...m.groups.filter(g => !g.parent && g.bone === b).map(node), ...m.cubes.filter(c => !c.parent && c.bone === b).map(c => uuid(c.id))];
      return children.length && { name: b, uuid: uuid('bone' + b), origin: BONES[b], rotation: [0, 0, 0], isOpen: true, children };
    }).filter(Boolean);
    const animations = m.anims.map(a => ({ uuid: uuid('a' + a.name), name: a.name, loop: a.loop === 'pingpong' ? 'loop' : a.loop, length: a.len, animators: Object.fromEntries(Object.entries(a.tracks).flatMap(([id, keys]) => {
      const g = m.groups.find(x => x.id === id);
      return g ? [[uuid(id), { name: g.name, type: 'bone', keyframes: keys.flatMap(k => [['rotation', k.rot], ['position', k.pos], ['scale', [k.scale, k.scale, k.scale]]].map(([channel, v]) => ({ channel, time: k.t, interpolation: 'linear', data_points: [{ x: v[0], y: v[1], z: v[2] }] }))) }]] : [];
    })) }));
    return JSON.stringify({ meta: { format_version: '4.5', model_format: 'free', box_uv: false }, name: m.name, resolution: { width: m.tex.w, height: m.tex.h }, elements, outliner: bones, animations, textures: [{ name: slug(m.name) + '.png', id: '0', uuid: uuid('tex'), source: png }] }, null, 1);
  }

  function bounds(m) {
    const max = i => Math.max(0, ...m.cubes.map(c => Math.max(Math.abs(c.from[i]), Math.abs(c.from[i] + c.size[i])))) / 16;
    const w = Math.max(4, Math.ceil(2 * Math.hypot(max(0), max(2)))), h = Math.max(4, Math.ceil(2 * max(1)));
    return { visible_bounds_width: w, visible_bounds_height: h, visible_bounds_offset: [0, Math.max(1.5, h / 4), 0] };
  }
  const flipX = p => [n(-p[0]), n(p[1]), n(p[2])], flipRot = r => [n(-r[0]), n(-r[1]), n(r[2])];
  function polyMesh(m, cubes) {
    const mesh = { normalized_uvs: false, positions: [], normals: [], uvs: [], polys: [] };
    for (const c of cubes) {
      const turn = pivotMatrix(originOf(c), c.rot);
      for (const f of FACES) {
        const pts = corners(c.from, c.size, f, c.verts).map(p => flipX(apply(turn, p))), [x, y, w, h] = c.uv[f];
        const [a, b, d] = [pts[0], pts[1], pts[3]], u = b.map((v, i) => v - a[i]), v = d.map((q, i) => q - a[i]);
        const cross = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], len = Math.hypot(...cross) || 1;
        const normal = mesh.normals.push(cross.map(q => n(q / len))) - 1;
        const uv = [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
        mesh.polys.push([0, 3, 2, 1].map(i => [mesh.positions.push(pts[i]) - 1, normal, mesh.uvs.push([uv[i][0], m.tex.h - uv[i][1]]) - 1]));
      }
    }
    return mesh;
  }
  function bedrock(m) {
    const item = c => ({ origin: [n(-(c.from[0] + c.size[0])), n(c.from[1]), n(c.from[2])], size: c.size, pivot: flipX(originOf(c)), rotation: flipRot(c.rot), uv: Object.fromEntries(FACES.map(f => [f, faceUV(c.uv[f], f)])) });
    const own = id => m.cubes.filter(c => c.parent === id && !c.hidden);
    const shape = list => ({ cubes: list.filter(c => !c.verts).map(item), ...(list.some(c => c.verts) && { poly_mesh: polyMesh(m, list.filter(c => c.verts)) }) });
    const bones = [];
    for (const [b, pivot] of Object.entries(BONES)) {
      const groups = m.groups.filter(g => boneOf(m, g) === b), loose = m.cubes.filter(c => !c.parent && c.bone === b && !c.hidden);
      if (!groups.length && !loose.length) continue;
      bones.push({ name: b, pivot: flipX(pivot), ...shape(loose) });
      for (const g of groups) bones.push({ name: gname(g), parent: g.parent ? gname(m.groups.find(x => x.id === g.parent)) : b, pivot: flipX(g.origin), rotation: flipRot(g.rot), ...shape(own(g.id)) });
    }
    return JSON.stringify({ format_version: '1.12.0', 'minecraft:geometry': [{ description: { identifier: 'geometry.' + slug(m.name), texture_width: m.tex.w, texture_height: m.tex.h, ...bounds(m) }, bones }] }, null, 1);
  }
  function animation(m) {
    const out = {};
    for (const a of m.anims) {
      const bones = {};
      for (const [id, keys] of Object.entries(a.tracks)) {
        const g = m.groups.find(x => x.id === id);
        if (!g || !keys.length) continue;
        const rotation = {}, position = {}, scale = {};
        const len = a.loop === 'pingpong' ? a.len * 2 : a.len;
        for (let i = 0; i <= Math.round(len / 0.05); i++) {
          const t = i * 0.05, k = sample(keys, t > a.len ? 2 * a.len - t : t);
          rotation[t.toFixed(2)] = flipRot(k.rot); position[t.toFixed(2)] = flipX(k.pos); scale[t.toFixed(2)] = [n(k.scale), n(k.scale), n(k.scale)];
        }
        bones[gname(g)] = { rotation, position, scale };
      }
      out[`animation.${slug(m.name)}.${slug(a.name)}`] = { loop: a.loop === 'once' ? false : a.loop === 'hold' ? 'hold_on_last_frame' : true, animation_length: a.loop === 'pingpong' ? a.len * 2 : a.len, bones };
    }
    return JSON.stringify({ format_version: '1.8.0', animations: out }, null, 1);
  }
  function javaModel(m) {
    let warn = false;
    const fit = p => p.map((v, i) => { const q = (v - [0, 28, 0][i]) * 1 + [8, 8, 8][i]; if (q < -16 || q > 32) warn = true; return n(clamp(q, -16, 32)); });
    const tex = slug(m.name);
    const elements = m.cubes.filter(c => !c.hidden).map(c => {
      const axis = c.rot.findIndex(v => v !== 0), angle = axis < 0 ? 0 : clamp(Math.round(c.rot[axis] / 22.5) * 22.5, -45, 45);
      if (c.verts || c.rot.filter(v => v).length > 1 || (axis >= 0 && angle !== c.rot[axis]) || chain(m, c).some(g => g.rot.some(v => v))) warn = true;
      return { name: c.name, from: fit(c.from), to: fit(c.from.map((v, i) => v + c.size[i])), ...(angle && { rotation: { angle, axis: 'xyz'[axis], origin: fit(originOf(c)) } }),
        faces: Object.fromEntries(FACES.map(f => { const [x, y, w, h] = c.uv[f]; return [f, { uv: [n(x / m.tex.w * 16), n(y / m.tex.h * 16), n((x + w) / m.tex.w * 16), n((y + h) / m.tex.h * 16)], texture: '#0' }]; })) };
    });
    return { json: JSON.stringify({ textures: { 0: tex, particle: tex }, elements }, null, 1), warn };
  }
  function obj(m) {
    const out = ['mtllib ' + slug(m.name) + '.mtl', 'usemtl tex'];
    let i = 1;
    for (const c of m.cubes) {
      if (hiddenIn(m, c)) continue;
      const mx = matrixOf(m, c);
      for (const f of FACES) {
        const [x, y, w, h] = c.uv[f], uv = [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
        for (const p of corners(c.from, c.size, f, c.verts)) out.push('v ' + apply(mx, p).map(v => n(v / 16)).join(' '));
        for (const [u, v] of uv) out.push(`vt ${n(u / m.tex.w)} ${n(1 - v / m.tex.h)}`);
        out.push(`f ${i}/${i} ${i + 3}/${i + 3} ${i + 2}/${i + 2} ${i + 1}/${i + 1}`);
        i += 4;
      }
    }
    return out.join('\n') + '\n';
  }
  function zip(files) {
    const enc = new TextEncoder(), table = Array.from({ length: 256 }, (_, k) => { for (let j = 0; j < 8; j++) k = k & 1 ? 0xedb88320 ^ (k >>> 1) : k >>> 1; return k >>> 0; });
    const crc = d => { let c = ~0; for (const b of d) c = table[(c ^ b) & 255] ^ (c >>> 8); return ~c >>> 0; };
    const u16 = v => [v & 255, (v >> 8) & 255], u32 = v => [...u16(v), ...u16(v >>> 16)];
    const parts = [], central = [];
    let offset = 0;
    for (const [name, data] of Object.entries(files)) {
      const d = typeof data === 'string' ? enc.encode(data) : data, nm = enc.encode(name), head = [...u16(20), ...u16(0x800), ...u16(0), ...u32(0), ...u32(crc(d)), ...u32(d.length), ...u32(d.length), ...u16(nm.length), ...u16(0)];
      parts.push(new Uint8Array([...u32(0x04034b50), ...head]), nm, d);
      central.push(new Uint8Array([...u32(0x02014b50), ...u16(20), ...head, ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(offset)]), nm);
      offset += 30 + nm.length + d.length;
    }
    const size = central.reduce((s, p) => s + p.length, 0), count = central.length / 2;
    const all = [...parts, ...central, new Uint8Array([...u32(0x06054b50), ...u32(0), ...u16(count), ...u16(count), ...u32(size), ...u32(offset), ...u16(0)])];
    const out = new Uint8Array(all.reduce((s, p) => s + p.length, 0));
    all.reduce((at, p) => (out.set(p, at), at + p.length), 0);
    return out;
  }

  const api = { CORNER, vertexIndex, mirrorVerts, FACES, BONES, BONE_NAMES, MAX, EASES, uid, hex, toHex, clamp, slug, ident, mul, apply, pivotMatrix, corners, model, group, cube, originOf, chain, rootOf, boneOf, hiddenIn, lockedIn, matrixOf, faceSize, layout, fillFace, build, adjust, animTime, sample, serialize, parse, bbmodel, bedrock, animation, javaModel, obj, zip };
  if (typeof module !== 'undefined') module.exports = api; else G.Core = api;
})(this);
