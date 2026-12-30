const ICONS = {
  folder: 'M3 6h6l2 2h10v11H3z', cube: 'M12 3l8 4.500v9L12 21l-8-4.500v-9zM4 7.500l8 4.500 8-4.500M12 12v9', eye: 'M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12zM12 12m-2.500 0a2.500 2.500 0 1 0 5 0a2.500 2.500 0 1 0 -5 0', eyeOff: 'M3 3l18 18M4 8c-1 2-2 4-2 4s4 6 10 6c2 0 3-.500 4-1M10 6h2c6 0 10 6 10 6s-1 1.500-2 2.500',
  lock: 'M6 11h12v10H6zM8 11V8a4 4 0 0 1 8 0v3', unlock: 'M6 11h12v10H6zM8 11V8a4 4 0 0 1 8 0',
  select: 'M5 3l13 8-6 1-3 6z', move: 'M12 2v20M2 12h20M12 2l-3 3m3-3l3 3M12 22l-3-3m3 3l3-3M2 12l3-3m-3 3l3 3M22 12l-3-3m3 3l-3 3', size: 'M4 14v6h6M20 10V4h-6M4 20L20 4',
  rotate: 'M20 12a8 8 0 1 1-3-6.200M20 3v5h-5', origin: 'M12 5v14M5 12h14M12 12m-3 0a3 3 0 1 0 6 0a3 3 0 1 0 -6 0', pencil: 'M4 20l1-5L16 4l4 4L9 19z', eraser: 'M3 16l9-11 9 8-6 7H8zM8 10l8 8',
  vertex: 'M6 6h12v12H6zM6 6m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0M18 18m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0', uv: 'M3 3h18v18H3zM3 12h18M12 3v18',
  fill: 'M4 11l8-8 8 9-8 7zM20 17c2 3 0 4 0 4s-2-1 0-4', shade: 'M5 5h3v3H5zM12 8h3v3h-3zM7 14h3v3H7zM16 15h3v3h-3zM16 4h3v3h-3z', picker: 'M14 6l4 4M4 20l1-4 9-9 3 3-9 9zM15 3l6 6',
  line: 'M4 20L20 4', rect: 'M4 6h16v12H4z', ellipse: 'M12 5c5 0 9 3 9 7s-4 7-9 7-9-3-9-7 4-7 9-7z', gradient: 'M4 4h16v16H4zM4 14l10-10M4 20L20 4M10 20l10-10',
};
function icon(name) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS(s.namespaceURI, 'path');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'ico'); p.setAttribute('d', ICONS[name]); s.append(p);
  return s;
}

function form(title, fields, ok = 'Aplicar') {
  return new Promise(done => {
    const d = document.getElementById('dlg'), inputs = {};
    const rows = fields.map(([key, label, value, opts = {}]) => {
      const i = opts.list ? el('select', {}, ...opts.list.map(v => el('option', { value: v, selected: v === value }, v))) : el('input', { type: typeof value === 'boolean' ? 'checkbox' : typeof value === 'number' ? 'number' : opts.type || 'text', step: 'any', ...opts });
      if (typeof value === 'boolean') i.checked = value; else if (!opts.list) i.value = value;
      inputs[key] = [i, value];
      return el('label', { className: 'field' }, el('span', {}, label), i);
    });
    const close = v => { d.close(); done(v); };
    const f = el('form', { onsubmit: e => { e.preventDefault(); close(Object.fromEntries(Object.entries(inputs).map(([k, [i, v]]) => [k, typeof v === 'boolean' ? i.checked : typeof v === 'number' ? Number(i.value) : i.value]))); } },
      el('h2', {}, title), ...rows, el('div', { className: 'actions' }, btn('Cancelar', () => close(null)), el('button', { className: 'on', type: 'submit' }, ok)));
    d.oncancel = () => done(null);
    d.replaceChildren(f); d.showModal();
  });
}
function info(title, ...children) {
  const d = document.getElementById('dlg');
  d.oncancel = null;
  d.replaceChildren(el('div', {}, el('h2', {}, title), ...children, el('div', { className: 'actions' }, btn('Fechar', () => d.close(), { className: 'on' })))); d.showModal();
}

function palette() {
  const all = [...Object.entries(MENUS).flatMap(([menu, list]) => list.filter(Boolean).map(([label, fn, key]) => ({ label: menu + ' › ' + label, fn, key }))),
    ...Object.entries(TOOLS).flatMap(([m, list]) => list.map(([id, label]) => ({ label: 'Ferramenta › ' + label, fn: () => { setMode(m); setTool(id); } })))];
  const d = document.getElementById('dlg'), list = el('div', { className: 'results' }), plain = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const run = a => { d.close(); a.fn(); };
  let found = all;
  const search = el('input', { placeholder: 'Buscar ação…', ariaLabel: 'Buscar ação', oninput: () => { found = all.filter(a => plain(a.label).includes(plain(search.value))); draw(); }, onkeydown: e => { if (e.key === 'Enter' && found[0]) { e.preventDefault(); run(found[0]); } } });
  const draw = () => list.replaceChildren(...found.slice(0, 12).map(a => btn('', () => run(a))).map((b, i) => (b.append(el('span', {}, found[i].label), el('kbd', {}, found[i].key || '')), b)));
  draw(); d.oncancel = null; d.replaceChildren(search, list); d.showModal(); search.focus();
}
const SHORTCUTS = [['V M S R P', 'escolher, mover, esticar, girar, eixo'], ['B E G T I', 'lápis, borracha, balde, textura, conta-gotas'], ['L U O D', 'linha, retângulo, elipse, degradê'], ['N', 'novo cubo'], ['Shift+A', 'adicionar forma'],
  ['Ctrl+C / V / D', 'copiar, colar, duplicar'], ['Ctrl+G', 'agrupar'], ['Ctrl+Z / Y', 'desfazer, refazer'], ['F / H', 'focar, mostrar só a seleção'], ['K / Espaço', 'quadro-chave, tocar'], ['Ctrl+K', 'buscar qualquer ação']];
const shortcuts = () => info('Atalhos', el('div', { className: 'keys' }, ...SHORTCUTS.flatMap(([k, t]) => [el('kbd', {}, k), el('span', {}, t)])));
function welcome() {
  const go = fn => () => { document.getElementById('dlg').close(); fn(); };
  info('Ateliê Voxel', el('p', { className: 'sub' }, 'Cosméticos para Minecraft · yngs.dev'), el('div', { className: 'start' },
    btn('Novo em branco', go(reset)), btn('Abrir projeto', go(openProject)), btn('Importar Blockbench', go(importBbmodel)), btn('Adicionar forma', go(shapeDialog))));
}

let lastShape = { kind: 'Esfera', w: 12, h: 12, d: 12, sides: 16, curve: 60, hollow: false };
async function shapeDialog() {
  const o = await form('Adicionar forma', [['kind', 'Forma', lastShape.kind, { list: Shapes.SHAPES }], ['w', 'Largura', lastShape.w, { min: 1, max: 96 }], ['h', 'Altura', lastShape.h, { min: 1, max: 96 }], ['d', 'Profundidade', lastShape.d, { min: 1, max: 96 }],
    ['sides', 'Lados / gomos', lastShape.sides, { min: 3, max: 64 }], ['curve', 'Curvatura (chifre)', lastShape.curve], ['hollow', 'Oca', lastShape.hollow]], 'Adicionar');
  if (!o) return;
  lastShape = o;
  const cubes = Shapes.shape(o), color = document.getElementById('color').value;
  change(() => {
    const g = C.group({ name: o.kind, bone: 'body', origin: [0, 18, 8] });
    for (const c of cubes) { c.parent = g.id; c.color = color; c.from = [c.from[0], c.from[1] + 12, c.from[2] + 8]; if (c.origin) c.origin = [c.origin[0], c.origin[1] + 12, c.origin[2] + 8]; }
    model.groups.push(g); model.cubes.push(...cubes); C.layout(model); cubes.forEach(c => C.FACES.forEach(f => C.fillFace(model, c, f)));
    selGroup = g.id; sel = new Set(cubes.map(c => c.id));
  });
  V.touch(); say(`${o.kind}: ${cubes.length} cubos.`);
}
const boundsOf = list => [0, 1, 2].map(i => [Math.min(...list.map(c => c.from[i])), Math.max(...list.map(c => c.from[i] + c.size[i]))]);
async function arrayDialog(radial) {
  const list = editable(); if (!list.length) return say('Selecione o que quer repetir.');
  const o = await form(radial ? 'Repetir em círculo' : 'Repetir em linha', radial ? [['count', 'Total de cópias', 8, { min: 2, max: 128 }], ['x', 'Centro X', 0], ['z', 'Centro Z', 0]] : [['count', 'Total', 5, { min: 2, max: 128 }], ['x', 'Passo X', 3], ['y', 'Passo Y', 0], ['z', 'Passo Z', 0]], 'Repetir');
  if (!o) return;
  change(() => {
    const copies = Shapes.repeat(list, radial ? { radial, count: o.count, center: [o.x, 0, o.z] } : { count: o.count, step: [o.x, o.y, o.z] });
    model.cubes.push(...copies); sel = new Set([...list, ...copies].map(c => c.id));
  });
  V.touch();
}
function transform(fn) {
  const list = editable(); if (!list.length) return say('Selecione alguma peça.');
  change(() => { const b = boundsOf(list), mid = b.map(([a, z]) => (a + z) / 2); list.forEach(c => fn(c, mid, b)); });
  V.touch();
}
const moveBy = (c, d) => { c.from = c.from.map((v, i) => v + d[i]); if (c.origin) c.origin = c.origin.map((v, i) => v + d[i]); };
const flipSelection = () => transform((c, mid) => { c.from[0] = 2 * mid[0] - c.from[0] - c.size[0]; if (c.origin) c.origin[0] = 2 * mid[0] - c.origin[0]; if (c.verts) c.verts = C.mirrorVerts(c.verts); c.rot = [c.rot[0], -c.rot[1], -c.rot[2]]; });
const rotate90 = () => transform((c, mid) => {
  const at = C.originOf(c), to = C.apply(C.pivotMatrix(mid, [0, 90, 0]), at), d = to.map((v, i) => v - at[i]);
  moveBy(c, d); c.rot = [c.rot[0], c.rot[1] + 90, c.rot[2]];
});
const centerX = () => transform((c, mid) => moveBy(c, [-mid[0], 0, 0]));
const toHead = () => transform((c, mid, b) => moveBy(c, [-mid[0], 32 - b[1][0], -mid[2]]));
const toBack = () => transform((c, mid, b) => moveBy(c, [-mid[0], 18 - mid[1], 2 - b[2][0]]));
async function inflate() {
  if (!editable().length) return say('Selecione alguma peça.');
  const o = await form('Inflar (engrossa em todas as direções)', [['v', 'Quanto (negativo afina)', 0.25]]);
  if (o && o.v) transform(c => { const size = c.size.map(v => C.clamp(v + 2 * o.v, 0.05, C.MAX)); c.from = c.from.map((v, i) => v - (size[i] - c.size[i]) / 2); c.size = size; });
}
let symmetry = false;
function mirrorOf(c) { return { ...structuredClone(c), from: [-(c.from[0] + c.size[0]), c.from[1], c.from[2]], origin: c.origin && [-c.origin[0], c.origin[1], c.origin[2]], rot: [c.rot[0], -c.rot[1], -c.rot[2]], verts: C.mirrorVerts(c.verts), bone: { rightArm: 'leftArm', leftArm: 'rightArm', rightLeg: 'leftLeg', leftLeg: 'rightLeg' }[c.bone] || c.bone }; }
function syncTwins() {
  for (const c of selected()) {
    const t = c.twin && !sel.has(c.twin) && model.cubes.find(o => o.id === c.twin);
    if (t && !C.lockedIn(model, t)) { const m = mirrorOf(c); Object.assign(t, { from: m.from, size: [...c.size], origin: m.origin, rot: m.rot, verts: m.verts }); }
  }
}
function twinNew(c) {
  if (!symmetry) return;
  const t = { ...mirrorOf(c), id: C.uid(), name: c.name + ' espelho', twin: c.id, uv: {}, parent: null };
  c.twin = t.id; model.cubes.push(t); C.layout(model); C.FACES.forEach(f => C.fillFace(model, t, f));
}

const FACE_NAMES = { 'Cima': 'up', 'Baixo': 'down', 'Frente': 'north', 'Trás': 'south', 'Direita': 'east', 'Esquerda': 'west' };
let lastFace = 'up';
async function extrudeDialog() {
  if (!editable().length) return say('Selecione um cubo.');
  const o = await form('Extrudar face', [['face', 'Face', Object.keys(FACE_NAMES).find(k => FACE_NAMES[k] === lastFace), { list: Object.keys(FACE_NAMES) }], ['dist', 'Comprimento', 3, { min: 0.1 }], ['taper', 'Ponta (100 = igual, 0 = fina)', 100, { min: 0, max: 300 }]], 'Extrudar');
  if (!o || !(o.dist > 0)) return;
  change(() => {
    const made = editable().map(c => [c, Shapes.extrude(c, FACE_NAMES[o.face], C.clamp(o.dist, 0.1, C.MAX), C.clamp(o.taper, 0, 300) / 100)]);
    for (const [, n] of made) { n.uv = {}; model.cubes.push(n); }
    C.layout(model); for (const [, n] of made) C.FACES.forEach(f => C.fillFace(model, n, f));
    sel = new Set(made.map(([, n]) => n.id)); selGroup = null; lastFace = FACE_NAMES[o.face];
  });
  V.touch();
}
async function cutDialog() {
  if (!editable().length) return say('Selecione um cubo.');
  const o = await form('Cortar em fatias', [['axis', 'Eixo', 'Y (altura)', { list: ['X (lados)', 'Y (altura)', 'Z (fundo)'] }], ['n', 'Fatias', 2, { min: 2, max: 32 }]], 'Cortar');
  if (!o) return;
  const axis = 'XYZ'.indexOf(o.axis[0]), n = C.clamp(Math.round(o.n) || 2, 2, 32);
  change(() => {
    const old = { d: model.tex.d, w: model.tex.w }, cuts = editable().map(c => ({ c, uv: c.uv, pieces: Shapes.split(c, axis, n) }));
    const gone = new Set(cuts.map(x => x.c.id)), pieces = cuts.flatMap(x => x.pieces);
    pieces.forEach(p => (p.uv = {}));
    model.cubes = [...model.cubes.filter(c => !gone.has(c.id)), ...pieces];
    C.layout(model);
    for (const x of cuts) x.pieces.forEach((p, k) => Shapes.slicePaint(model.tex, p, old, x.uv, axis, k, n));
    sel = new Set(pieces.map(p => p.id)); selGroup = null;
  });
  V.touch(); say('Cortado. As texturas alternativas precisam ser conferidas.');
}

const readImage = (src, max) => new Promise((ok, no) => {
  const img = new Image();
  img.onload = () => {
    const k = max ? Math.min(1, max / Math.max(img.width, img.height)) : 1, w = Math.max(1, Math.round(img.width * k)), h = Math.max(1, Math.round(img.height * k));
    const c = el('canvas', { width: w, height: h }), g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(img, 0, 0, w, h);
    ok({ w, h, d: g.getImageData(0, 0, w, h).data });
  };
  img.onerror = () => no(new Error('Não consegui abrir a imagem.'));
  img.src = src;
});
const fileURL = f => new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(f); });
function importBbmodel() {
  ask('.bbmodel', async f => {
    const bb = JSON.parse(await f.text()), images = [];
    for (const t of bb.textures || []) images.push(t.source?.startsWith('data:image/') ? await readImage(t.source) : null);
    const m = Shapes.fromBbmodel(bb, images);
    checkpoint(); model = m; sel = new Set(); selGroup = null; animIndex = 0; V.touch(); refresh(); focusView(); say(`Importado: ${m.cubes.length} cubos.`);
  });
}
function importImage3D() {
  ask('image/png,image/*', async f => {
    const cubes = Shapes.fromImage(await readImage(await fileURL(f), 48));
    change(() => {
      const g = C.group({ name: f.name.replace(/\.\w+$/, ''), bone: 'body', origin: [0, 18, 3.5] });
      cubes.forEach(c => (c.parent = g.id)); model.groups.push(g); model.cubes.push(...cubes); C.layout(model); cubes.forEach(c => C.FACES.forEach(x => C.fillFace(model, c, x, c.color, false)));
      selGroup = g.id; sel = new Set(cubes.map(c => c.id));
    });
    V.touch(); say(`Imagem virou ${cubes.length} cubos.`);
  });
}
function importTexture() {
  ask('image/png,image/*', async f => {
    const img = await readImage(await fileURL(f));
    change(() => { const { w, h, d } = model.tex; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const p = (Math.floor(y * img.h / h) * img.w + Math.floor(x * img.w / w)) * 4; d.set(img.d.subarray(p, p + 4), (y * w + x) * 4); } });
    V.touch(); say(`Textura aplicada (${model.tex.w}×${model.tex.h}). Exporte o PNG para ver o desenho das faces.`);
  });
}
function importSkin() {
  ask('image/png', async f => {
    const img = await readImage(await fileURL(f));
    if (img.w !== 64 || img.h !== 64) return say('A skin precisa ser um PNG 64×64.');
    V.setSkin(img);
  });
}

const SHAPE_TOOLS = ['line', 'rect', 'ellipse', 'gradient'];
let anchor = null;
function paintShape(p, stroke) {
  if (anchor?.stroke !== stroke) anchor = { stroke, p, base: model.tex.d.slice() };
  const a = anchor.p;
  if (a.rect.join() !== p.rect.join()) return;
  model.tex.d.set(anchor.base); stroke.clear();
  const [x0, x1] = [Math.min(a.x, p.x), Math.max(a.x, p.x)], [y0, y1] = [Math.min(a.y, p.y), Math.max(a.y, p.y)], alpha = brush.opacity / 100;
  if (tool === 'line') {
    const n = Math.max(1, x1 - x0, y1 - y0);
    for (let i = 0; i <= n; i++) dab(Math.round(a.x + (p.x - a.x) * i / n), Math.round(a.y + (p.y - a.y) * i / n), p.rect);
  } else if (tool === 'gradient') {
    const [rx, ry, w, h] = p.rect, vx = p.x - a.x, vy = p.y - a.y, len = vx * vx + vy * vy || 1;
    for (let y = ry; y < ry + h; y++) for (let x = rx; x < rx + w; x++) { const t = 1 - C.clamp(((x - a.x) * vx + (y - a.y) * vy) / len, 0, 1); if (t > 0) paintPixel(x, y, p.rect, false, t * alpha); }
  } else {
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, rx = (x1 - x0) / 2 + 0.5, ry = (y1 - y0) / 2 + 0.5;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (tool === 'rect' || ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) paintPixel(x, y, p.rect, false, alpha);
  }
}
