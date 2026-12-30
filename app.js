const C = Core, V = View, $ = id => document.getElementById(id);
const el = (tag, props = {}, ...children) => { const e = Object.assign(document.createElement(tag), props); e.append(...children); return e; };
const btn = (label, onclick, props = {}) => el('button', { onclick, type: 'button', ...props }, label);

let model = C.model(), sel = new Set(), selGroup = null, mode = 'edit', tool = 'select', clipboard = null;
let undos = [], redos = [], animIndex = 0, time = 0, playing = false;
const brush = { size: 1, shape: 'quadrado', opacity: 100, mirror: false, lockAlpha: false };
const closed = new Set();

const say = t => { $('msg').textContent = t; clearTimeout(say.t); say.t = setTimeout(() => ($('msg').textContent = ''), 5000); };
const selected = () => model.cubes.filter(c => sel.has(c.id));
const editable = () => selected().filter(c => !C.lockedIn(model, c));
const groupById = id => model.groups.find(g => g.id === id);
const anim = () => model.anims[animIndex];

function checkpoint() {
  undos.push(structuredClone(model));
  let bytes = undos.reduce((s, m) => s + m.tex.d.length, 0);
  while (undos.length > 1 && (undos.length > 80 || bytes > 4e8)) bytes -= undos.shift().tex.d.length;
  redos = [];
}
function travel(from, to) { if (!from.length) return; to.push(model); model = from.pop(); sel = new Set([...sel].filter(id => model.cubes.some(c => c.id === id))); if (!groupById(selGroup)) selGroup = null; refresh(); }
const undo = () => travel(undos, redos), redo = () => travel(redos, undos);
function change(fn) { checkpoint(); fn(); syncTwins(); try { C.layout(model); } catch (e) { undo(); redos.pop(); return say(e.message); } if (model.tex.w > V.maxTexture) { undo(); redos.pop(); return say('Sua placa de vídeo não aguenta uma textura desse tamanho.'); } refresh(); }

const idb = (mode_, fn) => new Promise((ok, no) => {
  const open = indexedDB.open('atelie2', 1);
  open.onupgradeneeded = () => open.result.createObjectStore('p');
  open.onerror = () => no(open.error);
  open.onsuccess = () => { const tx = open.result.transaction('p', mode_), r = fn(tx.objectStore('p')); tx.oncomplete = () => { open.result.close(); ok(r.result); }; tx.onerror = tx.onabort = () => { open.result.close(); no(tx.error); }; };
});
let loaded = false;
const persist = () => loaded && idb('readwrite', s => s.put(C.serialize(model), 'atual')).catch(() => say('Não deu para salvar sozinho: use Arquivo > Salvar projeto.'));
function autosave() { clearTimeout(autosave.t); autosave.t = setTimeout(persist, 500); }
addEventListener('pagehide', persist);

function addModel(name, make) {
  const data = make();
  change(() => { model.groups.push(...data.groups); model.cubes.push(...data.cubes); model.anims.push(...(data.anims || [])); C.layout(model); for (const c of data.cubes) for (const f of C.FACES) C.fillFace(model, c, f); });
  selGroup = data.groups[0].id; sel = new Set(data.cubes.map(c => c.id)); V.touch(); refresh(); say(name + ' adicionado.');
}
function newCube() {
  const parent = groupById(selGroup) || groupById(selected()[0]?.parent);
  change(() => {
    const c = C.cube({ parent: parent?.id || null, bone: parent?.bone || 'body', color: $('color').value });
    model.cubes.push(c); sel = new Set([c.id]); C.layout(model); C.FACES.forEach(f => C.fillFace(model, c, f)); twinNew(c);
  });
  setTool('move');
}
function newGroup() {
  change(() => {
    const items = selected(), parent = items.length && items.every(c => c.parent === items[0].parent) ? items[0].parent : null;
    const mid = items.length ? [0, 1, 2].map(i => items.reduce((s, c) => s + c.from[i] + c.size[i] / 2, 0) / items.length) : [0, 18, 3];
    const g = C.group({ name: 'grupo ' + (model.groups.length + 1), parent, bone: items[0]?.bone || 'body', origin: mid.map(v => Math.round(v * 2) / 2) });
    model.groups.push(g); items.forEach(c => (c.parent = g.id)); selGroup = g.id;
  });
}
function descendants(id) { const gs = model.groups.filter(g => g.parent === id); return [id, ...gs.flatMap(g => descendants(g.id))]; }
function removeSelection() {
  change(() => {
    if (selGroup) {
      const ids = new Set(descendants(selGroup));
      model.groups = model.groups.filter(g => !ids.has(g.id)); model.cubes = model.cubes.filter(c => !ids.has(c.parent));
      model.anims.forEach(a => ids.forEach(id => delete a.tracks[id])); selGroup = null;
    } else { const gone = new Set(editable().map(c => c.id)); model.cubes = model.cubes.filter(c => !gone.has(c.id)); }
    sel = new Set();
  });
}
function copy() { if (sel.size) { clipboard = structuredClone(selected()); say(`${sel.size} cubo(s) copiado(s).`); } }
function paste(offset = 1) {
  if (!clipboard?.length) return;
  change(() => {
    const list = clipboard.map(c => ({ ...structuredClone(c), id: C.uid(), parent: groupById(c.parent) ? c.parent : null, from: c.from.map((v, i) => v + (i ? 0 : offset)), origin: c.origin && c.origin.map((v, i) => v + (i ? 0 : offset)) }));
    model.cubes.push(...list); sel = new Set(list.map(c => c.id)); selGroup = null;
  });
  V.touch();
}
const duplicate = () => { copy(); paste(); };
const mirrorVec = v => v && [-v[0], v[1], v[2]];
function mirrorCopy() {
  change(() => {
    const flip = { rightArm: 'leftArm', leftArm: 'rightArm', rightLeg: 'leftLeg', leftLeg: 'rightLeg' };
    const list = editable().map(c => ({ ...structuredClone(c), id: C.uid(), name: c.name + ' espelho', bone: flip[c.bone] || c.bone, parent: null, from: [-(c.from[0] + c.size[0]), c.from[1], c.from[2]], origin: mirrorVec(c.origin), verts: C.mirrorVerts(c.verts), rot: [c.rot[0], -c.rot[1], -c.rot[2]] }));
    model.cubes.push(...list); sel = new Set(list.map(c => c.id)); selGroup = null;
  });
  V.touch();
}
function scaleSelection(k) {
  const list = editable(); if (!list.length) return say('Selecione o que quer redimensionar.');
  change(() => {
    const mid = [0, 1, 2].map(i => (Math.min(...list.map(c => c.from[i])) + Math.max(...list.map(c => c.from[i] + c.size[i]))) / 2);
    const move = p => p.map((v, i) => mid[i] + (v - mid[i]) * k);
    for (const c of list) { c.from = move(c.from); if (c.origin) c.origin = move(c.origin); c.size = c.size.map(v => C.clamp(v * k, 0.1, C.MAX)); if (c.verts) c.verts = c.verts.map(p => p.map(v => v * k)); }
    const all = new Set(list.map(c => c.id));
    for (const g of model.groups) if (model.cubes.filter(c => descendants(g.id).includes(c.parent)).every(c => all.has(c.id))) g.origin = move(g.origin);
  });
  V.touch();
}
function select(ids, groupId = null) { sel = new Set(ids); selGroup = groupId; refresh(); }
const selectAll = () => select(model.cubes.filter(c => !C.hiddenIn(model, c) && !C.lockedIn(model, c)).map(c => c.id));
async function rename() {
  const item = groupById(selGroup) || selected()[0]; if (!item) return;
  const n = (await form('Renomear', [['n', 'Nome', item.name]]))?.n; if (n) change(() => ((groupById(item.id) || model.cubes.find(c => c.id === item.id)).name = n.slice(0, 40)));
}
async function findReplace() {
  const o = await form('Encontrar e substituir nos nomes', [['a', 'Encontrar', ''], ['b', 'Trocar por', '']]); if (!o?.a) return;
  const { a, b } = o;
  change(() => [...model.groups, ...model.cubes].forEach(i => (i.name = i.name.split(a).join(b).slice(0, 40))));
}

async function image(op, label, range) {
  let value = 0;
  if (range) { const o = await form(label, [['v', range, op === 'opacity' ? -20 : 20]]); if (!o) return; value = o.v; }
  const list = sel.size ? editable() : model.cubes.filter(c => !C.lockedIn(model, c));
  change(() => list.forEach(c => C.FACES.forEach(f => C.adjust(model.tex, c.uv[f], op, value))));
  V.touch(); refresh();
}

function paintPixel(x, y, rect, erase, alpha) {
  const [rx, ry, w, h] = rect; if (x < rx || y < ry || x >= rx + w || y >= ry + h) return;
  const d = model.tex.d, i = (y * model.tex.w + x) * 4;
  if (brush.lockAlpha && !d[i + 3]) return;
  if (erase) { if (!brush.lockAlpha) d[i + 3] = d[i + 3] * (1 - alpha); return; }
  const rgb = C.hex($('color').value), had = d[i + 3] / 255, out = alpha + had * (1 - alpha);
  for (let k = 0; k < 3; k++) d[i + k] = (rgb[k] * alpha + d[i + k] * had * (1 - alpha)) / (out || 1);
  if (!brush.lockAlpha) d[i + 3] = out * 255;
}
let stroke = null;
function dab(x, y, rect) {
  const s = brush.size, off = Math.floor(s / 2), r = s / 2;
  for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) {
    const dist = Math.hypot(i + 0.5 - r, j + 0.5 - r) / r;
    if (brush.shape !== 'quadrado' && s > 2 && dist > 1) continue;
    const px = x - off + i, py = y - off + j, key = py * model.tex.w + px;
    if (stroke?.has(key)) continue;
    stroke?.add(key);
    if (tool === 'shade') { const at = key * 4, k = 1 + (Math.random() - 0.5) * 0.25; if (px >= rect[0] && py >= rect[1] && px < rect[0] + rect[2] && py < rect[1] + rect[3]) for (let n = 0; n < 3; n++) model.tex.d[at + n] *= k; continue; }
    paintPixel(px, py, rect, tool === 'eraser', brush.opacity / 100 * (brush.shape === 'suave' ? Math.max(0.15, 1 - dist * dist) : 1));
  }
}
function bucket(x, y, rect) {
  const [rx, ry, w, h] = rect, d = model.tex.d, at = (a, b) => (b * model.tex.w + a) * 4, from = d.slice(at(x, y), at(x, y) + 4).join();
  const stack = [[x, y]], seen = new Set();
  while (stack.length) {
    const [a, b] = stack.pop(), key = b * model.tex.w + a;
    if (a < rx || b < ry || a >= rx + w || b >= ry + h || seen.has(key) || d.slice(at(a, b), at(a, b) + 4).join() !== from) continue;
    seen.add(key); paintPixel(a, b, rect, false, brush.opacity / 100);
    stack.push([a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]);
  }
}
let last = null;
function paintAt(p, line) {
  if (tool === 'uv') return;
  if (tool === 'picker') { const i = (p.y * model.tex.w + p.x) * 4; if (model.tex.d[i + 3]) setColor(C.toHex(model.tex.d.subarray(i, i + 3))); return; }
  if (tool === 'fill') bucket(p.x, p.y, p.rect);
  else if (SHAPE_TOOLS.includes(tool)) paintShape(p, stroke);
  else {
    const a = line && last && last.rect.join() === p.rect.join() ? last : p, steps = Math.max(1, Math.abs(p.x - a.x), Math.abs(p.y - a.y));
    for (let i = 0; i <= steps; i++) dab(Math.round(a.x + (p.x - a.x) * i / steps), Math.round(a.y + (p.y - a.y) * i / steps), p.rect);
  }
  last = p;
}
const texel = hit => { const rect = hit.c.uv[hit.f]; return { rect, x: rect[0] + Math.min(rect[2] - 1, Math.floor(hit.u * rect[2])), y: rect[1] + Math.min(rect[3] - 1, Math.floor(hit.v * rect[3])) }; };
function paint3D(e, line) {
  const hit = V.pick(e.clientX, e.clientY);
  if (!hit || C.lockedIn(model, hit.c)) return false;
  paintAt(texel(hit), line);
  if (brush.mirror && !SHAPE_TOOLS.includes(tool)) { const other = V.pick(e.clientX, e.clientY, true); if (other && !C.lockedIn(model, other.c)) { const keep = last; paintAt(texel(other)); last = keep; } }
  V.touch(); drawUV();
  return true;
}
function setColor(hex) { $('color').value = hex; syncPicker(); }
const recent = ['#8b5cf6', '#5ff2c0', '#e2455b', '#f2b631', '#3d7df0', '#f4f6ff', '#22232e', '#c8474f', '#e8833a'];
function drawSwatches() {
  $('swatches').replaceChildren(...recent.map(c => btn('', () => setColor(c), { style: `background:${c}`, title: c, ariaLabel: 'Cor ' + c })));
}
$('color').onchange = e => { let v = e.target.value.trim().toLowerCase(); if (!v.startsWith('#')) v = '#' + v; if (!/^#[0-9a-f]{6}$/.test(v)) return syncPicker(true); setColor(v); remember(v); };
function remember(v) { if (!recent.includes(v)) { recent.pop(); recent.unshift(v); drawSwatches(); } }

const uv = $('uv'), uvx = uv.getContext('2d');
function drawUV() {
  uv.width = model.tex.w; uv.height = model.tex.h; $('texSize').textContent = model.tex.w + ' × ' + model.tex.h; $('texName').textContent = (model.texName || 'original') + '.png';
  uvx.putImageData(new ImageData(model.tex.d.slice(), model.tex.w, model.tex.h), 0, 0);
  uvx.strokeStyle = '#5ff2c0';
  if (tool === 'uv' && uvFace) { const c = model.cubes.find(o => o.id === uvFace.id); if (c) { uvx.fillStyle = '#ff5d6c55'; uvx.fillRect(...c.uv[uvFace.f]); } } uvx.lineWidth = Math.max(1, model.tex.w / 256);
  for (const c of selected()) for (const f of C.FACES) uvx.strokeRect(...c.uv[f]);
}
function uvPoint(e) {
  const r = uv.getBoundingClientRect(), x = Math.floor((e.clientX - r.left) / r.width * model.tex.w), y = Math.floor((e.clientY - r.top) / r.height * model.tex.h);
  for (const c of model.cubes) for (const f of C.FACES) { const [a, b, w, h] = c.uv[f]; if (x >= a && y >= b && x < a + w && y < b + h) return { x, y, rect: c.uv[f], c }; }
  return null;
}
uv.onpointerdown = e => { if (mode !== 'paint') return; if (tool === 'uv') return uvEdit(e); const p = uvPoint(e); if (!p || C.lockedIn(model, p.c) || mode !== 'paint') return; uv.setPointerCapture(e.pointerId); if (tool !== 'picker') checkpoint(); stroke = new Set(); paintAt(p, e.shiftKey); V.touch(); drawUV(); };
uv.onpointermove = e => { if (!stroke || tool === 'fill') return; const p = uvPoint(e); if (p && !C.lockedIn(model, p.c)) { paintAt(p, true); V.touch(); drawUV(); } };
uv.onpointerup = uv.onpointercancel = () => { stroke = null; autosave(); };

const trackKey = g => { const a = anim(); return a?.tracks[g.id]?.find(k => Math.abs(k.t - time) < 0.026); };
const poseOf = g => { const a = anim(); return mode === 'anim' && a ? C.sample(a.tracks[g.id], C.animTime(a, time)) : null; };
function setKey(group_, patch) {
  let a = anim();
  if (!a) { a = { name: 'animação 1', len: 2, loop: 'loop', tracks: {} }; model.anims.push(a); animIndex = model.anims.length - 1; }
  const keys = (a.tracks[group_.id] ||= []), t = +Math.min(time, a.len).toFixed(2);
  let k = keys.find(x => Math.abs(x.t - t) < 0.026);
  if (!k) { const now = C.sample(keys, t) || { rot: [0, 0, 0], pos: [0, 0, 0], scale: 1 }; k = { t, rot: [...now.rot], pos: [...now.pos], scale: now.scale, ease: 'smooth' }; keys.push(k); keys.sort((x, y) => x.t - y.t); }
  Object.assign(k, patch);
}
const PRESETS = {
  'Bater': len => [[0, [0, 0, 0]], [len / 2, [0, 35, 0]], [len, [0, 0, 0]]].map(([t, rot]) => ({ t, rot, pos: [0, 0, 0] })),
  'Flutuar': len => [[0, 0], [len / 2, 1.5], [len, 0]].map(([t, y]) => ({ t, rot: [0, 0, 0], pos: [0, y, 0] })),
  'Girar': len => [[0, 0], [len / 2, 180], [len, 360]].map(([t, y]) => ({ t, rot: [0, y, 0], pos: [0, 0, 0] })),
  'Balançar': len => [[0, 0], [len / 4, 15], [len * 3 / 4, -15], [len, 0]].map(([t, z]) => ({ t, rot: [0, 0, z], pos: [0, 0, 0] })),
};
function timeline() {
  const a = anim(), bar = $('tlbar');
  $('timeline').hidden = mode !== 'anim'; $('view').classList.toggle('tl', mode === 'anim');
  if (mode !== 'anim') return;
  const pickAnim = el('select', { ariaLabel: 'Animação', onchange: e => { animIndex = +e.target.value; time = 0; refresh(); } }, ...model.anims.map((x, i) => el('option', { value: i, selected: i === animIndex }, x.name)));
  bar.replaceChildren(pickAnim,
    btn('+ nova', () => change(() => { model.anims.push({ name: 'animação ' + (model.anims.length + 1), len: 2, loop: 'loop', tracks: {} }); animIndex = model.anims.length - 1; time = 0; })),
    btn('renomear', async () => { const n = a && (await form('Renomear animação', [['n', 'Nome', a.name]]))?.n; if (n) change(() => (anim().name = n.slice(0, 40))); }),
    btn('apagar', () => a && change(() => { model.anims.splice(animIndex, 1); animIndex = 0; })),
    btn(playing ? '❚❚ pausar' : '▶ tocar', () => { playing = !playing; timeline(); }),
    el('label', {}, 'duração ', el('input', { type: 'number', min: 0.1, max: 60, step: 0.1, value: a?.len ?? 2, onchange: e => a && change(() => (anim().len = C.clamp(+e.target.value || 2, 0.1, 60))) })),
    el('select', { ariaLabel: 'Repetição', onchange: e => a && change(() => (anim().loop = e.target.value)) }, ...[['loop', 'repetir'], ['pingpong', 'vai e volta'], ['once', 'uma vez'], ['hold', 'parar no fim']].map(([v, t]) => el('option', { value: v, selected: a?.loop === v }, t))),
    btn(showCurves ? 'linhas' : 'curvas', () => { showCurves = !showCurves; refresh(); }), btn('◆ quadro (K)', addKey), btn('tirar quadro', () => { const g = groupById(selGroup); if (g && trackKey(g)) change(() => (anim().tracks[g.id] = anim().tracks[g.id].filter(k => Math.abs(k.t - time) >= 0.026))); }),
    el('select', { ariaLabel: 'Movimento pronto', onchange: e => preset(e.target.value) }, el('option', { value: '' }, 'movimento pronto…'), ...Object.keys(PRESETS).map(p => el('option', { value: p }, p))),
    el('select', { ariaLabel: 'Curva do quadro', onchange: e => { const g = groupById(selGroup); if (g && trackKey(g)) change(() => (trackKey(g).ease = e.target.value)); } }, ...[['smooth', 'suave'], ['linear', 'linear'], ['in', 'acelera'], ['out', 'freia'], ['step', 'degrau']].map(([v, t]) => el('option', { value: v, selected: groupById(selGroup) && trackKey(groupById(selGroup))?.ease === v }, t))));
  $('tracks').replaceChildren(...model.groups.map(g => {
    const lane = el('div', { className: 'lane' }, ...(a?.tracks[g.id] || []).map(k => el('i', { style: `left:${k.t / a.len * 100}%` })), el('u'));
    lane.onpointerdown = e => { const r = lane.getBoundingClientRect(), seek = x => { time = +(C.clamp((x - r.left) / r.width, 0, 1) * (anim()?.len || 2)).toFixed(2); moveHead(); transformPanel(); };
      selGroup = g.id; sel = new Set(model.cubes.filter(c => descendants(g.id).includes(c.parent)).map(c => c.id)); playing = false; refresh();
      seek(e.clientX); const move = ev => seek(ev.clientX); addEventListener('pointermove', move); addEventListener('pointerup', () => removeEventListener('pointermove', move), { once: true }); };
    return el('div', { className: 'track' + (g.id === selGroup ? ' sel' : '') }, el('span', {}, g.name), lane);
  }));
  if (!model.groups.length) $('tracks').textContent = 'Crie um grupo (Ctrl+G) para animar.';
  moveHead();
}
function moveHead() { curves(); const a = anim(); document.querySelectorAll('.lane u').forEach(u => (u.style.left = (a ? C.animTime(a, time) / a.len * 100 : 0) + '%')); }
function addKey() { const g = groupById(selGroup); if (!g) return say('Escolha um grupo no organizador para animar.'); change(() => setKey(g, {})); }
function preset(name) {
  const g = groupById(selGroup); if (!name) return; if (!g) return say('Escolha um grupo primeiro.');
  change(() => { setKey(g, {}); const a = anim(); a.tracks[g.id] = PRESETS[name](a.len).map(k => ({ ...k, scale: 1, ease: name === 'Girar' ? 'linear' : 'smooth' })); });
  playing = true; timeline();
}

function transformPanel() {
  const box = $('transform'), g = groupById(selGroup), c = !g && selected()[0];
  if (!g && !c) return box.replaceChildren(el('h3', {}, 'Transformar'), el('div', { className: 'pad' }, 'Clique numa peça no 3D ou no organizador. Ctrl+clique soma peças.'));
  const xyz = (label, values, step, set) => el('div', { className: 'xyz' }, el('span', {}, label), ...[0, 1, 2].map(i => el('input', { type: 'number', step, value: +values[i].toFixed(3), ariaLabel: label + ' ' + 'XYZ'[i], onchange: e => { const v = parseFloat(e.target.value); if (Number.isFinite(v)) set(i, C.clamp(v, -C.MAX * 4, C.MAX * 4)); } })));
  const rows = [];
  if (mode === 'anim') {
    if (!g) return box.replaceChildren(el('h3', {}, 'Pose'), el('div', { className: 'pad' }, 'Para animar, escolha um grupo no organizador.'));
    const k = poseOf(g) || { rot: [0, 0, 0], pos: [0, 0, 0], scale: 1 };
    const key = (field, i, v) => change(() => { const now = poseOf(g) || k; setKey(g, { [field]: now[field].map((x, j) => (j === i ? v : x)) }); });
    rows.push(xyz('Girar', k.rot, 5, (i, v) => key('rot', i, v)), xyz('Mover', k.pos, 0.5, (i, v) => key('pos', i, v)),
      el('label', {}, 'Escala ', el('input', { type: 'number', step: 0.1, value: +k.scale.toFixed(2), onchange: e => change(() => setKey(g, { scale: C.clamp(+e.target.value || 1, 0.01, 50) })) })));
  } else {
    const item = g || c, apply = fn => change(() => fn(g ? groupById(item.id) : model.cubes.find(x => x.id === item.id)));
    if (c) rows.push(xyz('Posição', c.from, 0.5, (i, v) => apply(o => { const d = v - o.from[i]; o.from[i] = v; if (o.origin) o.origin[i] += d; })),
      xyz('Tamanho', c.size, 0.5, (i, v) => apply(o => (o.size[i] = C.clamp(v, 0.1, C.MAX)))));
    rows.push(xyz('Eixo', g ? g.origin : C.originOf(c), 0.5, (i, v) => apply(o => { if (g) o.origin[i] = v; else { o.origin = [...C.originOf(o)]; o.origin[i] = v; } })),
      xyz('Giro', item.rot, 5, (i, v) => apply(o => (o.rot[i] = v))));
    if (!item.parent) rows.push(el('label', {}, 'Presa em ', el('select', { onchange: e => apply(o => { o.bone = e.target.value; const under = g ? descendants(o.id) : []; model.cubes.forEach(x => under.includes(x.parent) && (x.bone = o.bone)); }) }, ...Object.entries(C.BONE_NAMES).map(([v, t]) => el('option', { value: v, selected: item.bone === v }, t)))));
    if (c) rows.push(el('label', {}, 'Cor base ', el('input', { type: 'color', value: c.color, onchange: e => { change(() => selected().forEach(o => { o.color = e.target.value; C.FACES.forEach(f => C.fillFace(model, o, f)); })); V.touch(); } })));
    rows.push(el('div', { className: 'row' }, btn('÷2', () => scaleSelection(0.5)), btn('−10%', () => scaleSelection(1 / 1.1)), btn('+10%', () => scaleSelection(1.1)), btn('×2', () => scaleSelection(2))));
  }
  box.replaceChildren(el('h3', {}, g ? 'Grupo: ' + g.name : sel.size > 1 ? sel.size + ' cubos' : c.name), el('div', { className: 'pad' }, ...rows));
}

function outliner() {
  const row = (item, depth, isGroup) => {
    const active = isGroup ? item.id === selGroup : sel.has(item.id);
    const toggle = (prop, on, off, title) => btn(icon(item[prop] ? on : off), e => { e.stopPropagation(); change(() => { const o = (isGroup ? model.groups : model.cubes).find(x => x.id === item.id); o[prop] = !o[prop]; }); }, { title, ariaLabel: title });
    const e = el('div', { className: 'node' + (active ? ' sel' : '') + (item.hidden ? ' off' : ''), style: `padding-left:${8 + depth * 14}px`, tabIndex: 0, draggable: true, role: 'treeitem' },
      isGroup ? btn(closed.has(item.id) ? '▸' : '▾', ev => { ev.stopPropagation(); closed.has(item.id) ? closed.delete(item.id) : closed.add(item.id); outliner(); }, { className: 'twist' }) : el('span', {}), isGroup ? icon('folder') : icon('cube'),
      el('span', { className: 'label' }, item.name), toggle('locked', 'lock', 'unlock', 'Travar'), toggle('hidden', 'eyeOff', 'eye', 'Mostrar ou ocultar'));
    e.onclick = ev => {
      if (isGroup) return select(model.cubes.filter(c => descendants(item.id).includes(c.parent)).map(c => c.id), item.id);
      if (ev.ctrlKey || ev.metaKey) { sel.has(item.id) ? sel.delete(item.id) : sel.add(item.id); selGroup = null; refresh(); } else select([item.id]);
    };
    e.ondblclick = rename;
    e.onkeydown = ev => { if (ev.key === 'Enter') e.onclick(ev); };
    e.ondragstart = ev => ev.dataTransfer.setData('text/plain', item.id);
    e.ondragover = ev => ev.preventDefault();
    e.ondrop = ev => { ev.preventDefault(); ev.stopPropagation(); move(ev.dataTransfer.getData('text/plain'), isGroup ? item.id : item.parent); };
    return e;
  };
  const move = (id, parent) => change(() => {
    const item = model.cubes.find(c => c.id === id) || groupById(id);
    if (!item || (groupById(id) && descendants(id).includes(parent))) return;
    item.parent = parent || null;
    const bone = parent ? C.boneOf(model, groupById(parent)) : item.bone, under = descendants(id);
    item.bone = bone; model.cubes.forEach(c => under.includes(c.parent) && (c.bone = bone));
  });
  const walk = (parent, depth) => [
    ...model.groups.filter(g => g.parent === parent).flatMap(g => [row(g, depth, true), ...(closed.has(g.id) ? [] : walk(g.id, depth + 1))]),
    ...model.cubes.filter(c => c.parent === parent).map(c => row(c, depth, false))];
  $('outliner').replaceChildren(...walk(null, 0));
  $('outliner').ondragover = e => e.preventDefault();
  $('outliner').ondrop = e => { e.preventDefault(); move(e.dataTransfer.getData('text/plain'), null); };
}

const TOOLS = { edit: [['select', 'Escolher', 'v'], ['move', 'Mover', 'm'], ['size', 'Esticar', 's'], ['rotate', 'Girar', 'r'], ['origin', 'Eixo', 'p'], ['vertex', 'Vértices', 'x']], anim: [['select', 'Escolher', 'v']], paint: [['pencil', 'Lápis', 'b'], ['eraser', 'Borracha', 'e'], ['fill', 'Balde', 'g'], ['line', 'Linha', 'l'], ['rect', 'Retângulo', 'u'], ['ellipse', 'Elipse', 'o'], ['gradient', 'Degradê', 'd'], ['shade', 'Textura', 't'], ['picker', 'Conta-gotas', 'i'], ['uv', 'Editar UV', 'w']] };
function setTool(t) { tool = t; toolbar(); drawUV(); }
function setMode(m) {
  mode = m; tool = TOOLS[m][0][0]; playing = m === 'anim' && playing;
  document.querySelectorAll('[data-mode]').forEach(b => b.classList.toggle('on', b.dataset.mode === m));
  $('colorPanel').hidden = m !== 'paint'; if (m === 'paint') leftTab('tex');
  refresh();
}
const grid = () => +($('grid')?.value || toolbar.grid || 0.5);
function toolbar() {
  const items = TOOLS[mode].map(([id, label, key]) => btn('', () => setTool(id), { className: 'tool' + (tool === id ? ' on' : ''), title: `${label} (${key.toUpperCase()})`, ariaLabel: label }));
  items.forEach((b, i) => b.append(icon(TOOLS[mode][i][0]), el('small', {}, TOOLS[mode][i][1])));
  items.push(el('span', { className: 'sep' }));
  if (mode === 'paint') {
    const num = (label, key, min, max) => el('label', {}, label, el('input', { type: 'number', min, max, value: brush[key], onchange: e => (brush[key] = C.clamp(Math.round(+e.target.value) || min, min, max)) }));
    const check = (label, key) => el('label', {}, el('input', { type: 'checkbox', checked: brush[key], onchange: e => (brush[key] = e.target.checked) }), label);
    items.push(el('select', { ariaLabel: 'Pincel', onchange: e => (brush.shape = e.target.value) }, ...['quadrado', 'redondo', 'suave'].map(s => el('option', { value: s, selected: brush.shape === s }, 'Pincel ' + s))),
      num('Tamanho', 'size', 1, 64), num('Opacidade', 'opacity', 1, 100), check('Espelhada', 'mirror'), check('Travar alfa', 'lockAlpha'));
  } else if (mode === 'edit') {
    items.push(el('select', { id: 'grid', ariaLabel: 'Grade de encaixe', onchange: e => (toolbar.grid = e.target.value) }, ...[0.1, 0.25, 0.5, 1, 4, 16].map(v => el('option', { value: v, selected: v === +(toolbar.grid || 0.5) }, 'Grade ' + String(v).replace('.', ',')))),
      btn('+ Forma', shapeDialog), el('label', {}, el('input', { type: 'checkbox', checked: symmetry, onchange: e => (symmetry = e.target.checked) }), 'Simetria'), btn('Duplicar', duplicate), btn('Espelhar', mirrorCopy), btn('Excluir', removeSelection),
      el('label', {}, 'Densidade', el('select', { onchange: e => { change(() => (model.density = +e.target.value)); V.touch(); } }, ...[1, 2, 4, 8].map(v => el('option', { value: v, selected: model.density === v }, v + 'x')))));
  }
  $('tools').replaceChildren(...items);
  $('hint').textContent = mode === 'paint' ? 'Pinte no 3D ou na textura · Shift liga os pontos · Alt pega a cor · botão direito gira' : 'Arraste o fundo para girar · botão direito move a câmera · roda aproxima · F foca';
}

const download = (name, data) => { const a = el('a', { href: URL.createObjectURL(new Blob([data])), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); };
function pngURL() { const c = el('canvas', { width: model.tex.w, height: model.tex.h }); c.getContext('2d').putImageData(new ImageData(model.tex.d.slice(), c.width, c.height), 0, 0); return c.toDataURL(); }
const bytes = url => Uint8Array.from(atob(url.split(',')[1]), ch => ch.charCodeAt(0));
function exportAs(kind) {
  if (!model.cubes.length) return say('O projeto está vazio.');
  const s = C.slug(model.name), png = pngURL();
  if (kind === 'png') download(s + '.png', bytes(png));
  if (kind === 'bbmodel') download(s + '.bbmodel', C.bbmodel(model, png));
  if (kind === 'bedrock') download(s + '_bedrock.zip', C.zip({ [s + '.geo.json']: C.bedrock(model), [s + '.animation.json']: C.animation(model), [s + '.png']: bytes(png) }));
  if (kind === 'java') { const j = C.javaModel(model); download(s + '_java.zip', C.zip({ [s + '.json']: j.json, [s + '.png']: bytes(png) })); if (j.warn) say('Java limita tamanho (48), giros (um eixo, passos de 22,5°) e não aceita formas tortas: partes foram ajustadas.'); }
  if (kind === 'obj') download(s + '_obj.zip', C.zip({ [s + '.obj']: C.obj(model), [s + '.mtl']: `newmtl tex\nmap_Kd ${s}.png\n`, [s + '.png']: bytes(png) }));
}
function ask(accept, fn) { const f = $('file'); f.accept = accept; f.value = ''; f.onchange = () => f.files[0] && Promise.resolve(fn(f.files[0])).catch(e => say(e.message)); f.click(); }
function openProject() { ask('.atelie,.json', async f => { const m = C.parse(await f.text()); checkpoint(); model = m; sel = new Set(); selGroup = null; animIndex = 0; C.layout(model); V.touch(); refresh(); say('Projeto aberto.'); }); }
function reset() { if (confirm('Começar um projeto novo? (Ctrl+Z traz o atual de volta)')) { checkpoint(); model = C.model(); sel = new Set(); selGroup = null; V.touch(); refresh(); } }
function focusView() { const list = sel.size ? selected() : model.cubes.filter(c => !C.hiddenIn(model, c)); V.focus(list.flatMap(c => C.FACES.flatMap(f => C.corners(c.from, c.size, f, c.verts).map(p => C.apply(C.matrixOf(model, c), p))))); }
function hideOthers() { if (!sel.size) return say('Selecione o que quer manter visível.'); change(() => { model.cubes.forEach(c => (c.hidden = !sel.has(c.id))); }); }
function screenshot() { V.render(model, poseOf, new Set(), performance.now() / 1000, true); V.canvas.toBlob(b => download(C.slug(model.name) + '.png', b)); }
let recorder = null;
function record() {
  if (recorder) return recorder.stop();
  const parts = []; recorder = new MediaRecorder(V.canvas.captureStream(30), { mimeType: 'video/webm' });
  recorder.ondataavailable = e => parts.push(e.data);
  recorder.onstop = () => { download(C.slug(model.name) + '.webm', new Blob(parts)); recorder = null; say('Vídeo salvo.'); };
  recorder.start(); say('Gravando. Use Visualizar > Gravar vídeo de novo para parar.');
}
const toggle = key => () => { V.opts[key] = !V.opts[key]; };

const MENUS = {
  'Arquivo': [['Novo', reset], ['Abrir projeto…', openProject, 'Ctrl+O'], ['Salvar projeto', () => download(C.slug(model.name) + '.atelie', C.serialize(model)), 'Ctrl+S'], null,
    ['Importar Blockbench (.bbmodel)…', importBbmodel], ['Imagem em 3D…', importImage3D], ['Importar textura…', importTexture], ['Skin no boneco…', importSkin], null,
    ['Exportar Blockbench (.bbmodel)', () => exportAs('bbmodel')], ['Exportar Bedrock (.zip)', () => exportAs('bedrock')], ['Exportar item Java (.zip)', () => exportAs('java')], ['Exportar OBJ (.zip)', () => exportAs('obj')], ['Exportar textura (.png)', () => exportAs('png')]],
  'Editar': [['Desfazer', undo, 'Ctrl+Z'], ['Refazer', redo, 'Ctrl+Y'], null, ['Copiar', copy, 'Ctrl+C'], ['Colar', () => paste(), 'Ctrl+V'], ['Duplicar', duplicate, 'Ctrl+D'], ['Espelhar cópia', mirrorCopy], null,
    ['Renomear', rename, 'F2'], ['Encontrar e substituir…', findReplace], ['Destravar tudo', () => change(() => [...model.cubes, ...model.groups].forEach(i => (i.locked = false)))], ['Excluir', removeSelection, 'Delete'], null,
    ['Selecionar tudo', selectAll, 'Ctrl+A'], ['Limpar seleção', () => select([])], ['Inverter seleção', () => select(model.cubes.filter(c => !sel.has(c.id)).map(c => c.id)), 'Ctrl+I']],
  'Modelar': [['Adicionar forma…', shapeDialog, 'Shift+A'], ['Extrudar face…', extrudeDialog, 'Shift+E'], ['Cortar em fatias…', cutDialog, 'Shift+R'], ['Novo cubo', newCube, 'N'], ['Agrupar', newGroup, 'Ctrl+G'], null, ['Repetir em linha…', () => arrayDialog(false)], ['Repetir em círculo…', () => arrayDialog(true)], null,
    ['Virar seleção', flipSelection], ['Girar 90°', rotate90], ['Inflar…', inflate], null, ['Centralizar', centerX], ['Apoiar na cabeça', toHead], ['Encostar nas costas', toBack]],
  'Imagem': [['Nova textura alternativa', addTexture], ['Próxima textura', nextTexture], ['Renomear textura…', renameTexture], ['Apagar textura alternativa', removeTexture], ['Exportar todas as texturas (.zip)', exportTextures], null,
    ['Reorganizar textura (UV automática)', autoUV], ['Desfazer vértices da seleção', resetVerts], null,
  ['Brilho…', () => image('brightness', 'Brilho', '-100 a 100')], ['Contraste…', () => image('contrast', 'Contraste', '-100 a 100')], ['Saturação…', () => image('saturation', 'Saturação', '-100 a 100')], ['Matiz…', () => image('hue', 'Matiz', '-180 a 180')], ['Opacidade…', () => image('opacity', 'Opacidade', '-100 a 0')], ['Inverter cores', () => image('invert')], null,
    ['Virar na horizontal', () => image('flipH')], ['Virar na vertical', () => image('flipV')], ['Girar 90°', () => image('rotate')]],
  'Visualizar': [['Boneco', toggle('player')], ['Grade do chão', toggle('grid')], ['Sombreamento', toggle('shade')], ['Contornos', toggle('edges')], ['Vitrine (girar)', toggle('spin')], ['Vista sem perspectiva', toggle('ortho')], ['Tela dividida (4 vistas)', toggle('split')], null,
    ['Focar na seleção', focusView, 'F'], ['Mostrar só a seleção', hideOthers, 'H'], ['Mostrar tudo', () => change(() => [...model.cubes, ...model.groups].forEach(i => (i.hidden = false)))], null,
    ['Imagem de referência…', () => ($('ref').hidden ? ask('image/*', f => { $('ref').src = URL.createObjectURL(f); $('ref').hidden = false; }) : ($('ref').hidden = true))], ['Fotografar modelo', screenshot, 'Ctrl+P'], ['Gravar vídeo', record], ['Tela cheia', () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()), 'F11']],
  'Extensões': [['Carregar extensão (.js)…', loadExtension], ['Ver e remover…', listExtensions]],
  'Ajuda': [['Buscar ação…', palette, 'Ctrl+K'], ['Atalhos', shortcuts], ['Tela inicial', welcome]],
};
$('menus').replaceChildren(...Object.entries(MENUS).map(([name, list]) => {
  const d = el('details', { className: 'm' }, el('summary', {}, name), el('div', { className: 'drop' }, ...list.map(i => (i ? btn('', () => { d.open = false; i[1](); }, {}) : el('hr')))));
  list.forEach((i, n) => i && d.lastChild.children[n].append(el('span', {}, i[0]), el('kbd', {}, i[2] || '')));
  return d;
}));
addEventListener('pointerdown', e => document.querySelectorAll('details.m').forEach(d => { if (!d.contains(e.target)) d.open = false; }));
$('viewbar').replaceChildren(
  el('select', { ariaLabel: 'Pose do boneco', onchange: e => (V.opts.pose = e.target.value) }, ...Object.keys(V.POSES).map(p => el('option', { value: p }, 'Pose: ' + p))),
  ...[['Frente', 0, 0], ['Costas', Math.PI, 0], ['Lado', Math.PI / 2, 0], ['Cima', 0, 1.55], ['3/4', 0.6, 0.22]].map(([n, yaw, pitch]) => btn(n, () => Object.assign(V.cam, { yaw, pitch }))),
  btn('Focar', focusView));

function thumb(make) {
  const data = make(), m = Object.assign(C.model(), data), c = el('canvas', { width: 120, height: 90 }), g = c.getContext('2d');
  const turn = C.pivotMatrix([0, 0, 0], [0, -35, 0]), tilt = C.pivotMatrix([0, 0, 0], [-22, 0, 0]);
  const quads = m.cubes.flatMap(o => C.FACES.map(f => ({ color: o.color, pts: C.corners(o.from, o.size, f, o.verts).map(p => C.apply(C.mul(tilt, C.mul(turn, C.matrixOf(m, o))), p)), s: { north: 0.9, south: 0.9, east: 0.72, west: 0.72, up: 1.1, down: 0.55 }[f] })));
  const pts = quads.flatMap(q => q.pts), xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)], k = Math.min(108 / (x1 - x0), 80 / (y1 - y0));
  for (const q of quads.sort((a, b) => b.pts.reduce((s, p) => s + p[2], 0) - a.pts.reduce((s, p) => s + p[2], 0))) {
    g.beginPath(); q.pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](60 - (p[0] - (x0 + x1) / 2) * k, 45 - (p[1] - (y0 + y1) / 2) * k)); g.closePath();
    g.fillStyle = g.strokeStyle = C.toHex(C.hex(q.color).map(v => Math.min(255, Math.round(v * q.s)))); g.fill(); g.stroke();
  }
  return c;
}
function gallery(cat) {
  $('cats').replaceChildren(...Object.keys(Models).map(k => btn(k, () => gallery(k), { className: k === cat ? 'on' : '' })));
  $('gallery').replaceChildren(...Object.entries(Models[cat]).map(([name, make]) => btn(name, () => addModel(name, make), {})));
  [...$('gallery').children].forEach((b, i) => b.prepend(thumb(Object.values(Models[cat])[i])));
}

let drag = null;
V.canvas.onpointerdown = e => {
  V.canvas.setPointerCapture(e.pointerId);
  if (e.button === 0 && mode === 'paint' && tool !== 'uv') {
    if (e.altKey) { const keep = tool; tool = 'picker'; paint3D(e); tool = keep; return; }
    if (tool !== 'picker') checkpoint();
    stroke = new Set();
    if (paint3D(e, e.shiftKey)) { drag = { paint: true }; return; }
    if (tool !== 'picker') undos.pop();
    stroke = null;
  }
  const hit = e.button === 0 && mode !== 'paint' ? V.pick(e.clientX, e.clientY) : null;
  if (hit && !C.lockedIn(model, hit.c)) {
    lastFace = hit.f;
    if (e.ctrlKey || e.metaKey) { sel.has(hit.c.id) ? sel.delete(hit.c.id) : sel.add(hit.c.id); selGroup = null; return refresh(); }
    if (!sel.has(hit.c.id) || mode === 'anim') { sel = new Set([hit.c.id]); selGroup = mode === 'anim' ? hit.c.parent : null; refresh(); }
    if (tool === 'move' && mode === 'edit') { checkpoint(); drag = { move: snapshotSelection(), x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY }; return; }
  }
  drag = { sx: e.clientX, sy: e.clientY, x: e.clientX, y: e.clientY, pan: e.button === 2, moved: false, miss: !hit && e.button === 0 };
};
const snapshotSelection = () => (selGroup && tool === 'origin' ? [{ o: groupById(selGroup), origin: [...groupById(selGroup).origin] }]
  : editable().map(o => ({ o, from: [...o.from], size: [...o.size], rot: [...o.rot], origin: o.origin && [...o.origin] })));
const shift = (list, delta) => { for (const s of list) { s.o.from = s.from.map((v, i) => v + delta[i]); if (s.origin) s.o.origin = s.origin.map((v, i) => v + delta[i]); } };
V.canvas.onpointermove = e => {
  if (!drag) return;
  if (drag.paint) { if (tool !== 'fill') paint3D(e, tool !== 'shade'); return; }
  V.usePane(drag.sx, drag.sy);
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y, { right, up } = V.basis(), k = 2 * V.FOV * V.cam.dist / (V.canvas.clientHeight * (V.opts.split ? 0.5 : 1));
  V.mainPane();
  if (drag.move) return shift(drag.move, [0, 1, 2].map(i => Math.round((right[i] * dx - up[i] * dy) * k / grid()) * grid()));
  if (Math.abs(dx) + Math.abs(dy) > 2) drag.moved = true;
  if (drag.pan) V.cam.at = V.cam.at.map((v, i) => v - (right[i] * dx - up[i] * dy) * k);
  else { V.cam.yaw += dx * 0.01; V.cam.pitch = C.clamp(V.cam.pitch + dy * 0.01, -1.55, 1.55); }
  drag.x = e.clientX; drag.y = e.clientY;
};
V.canvas.onpointerup = V.canvas.onpointercancel = () => {
  if (drag?.paint) { stroke = null; autosave(); }
  if (drag?.move) { syncTwins(); C.layout(model); refresh(); }
  if (drag?.miss && !drag.moved && mode === 'edit') select([]);
  drag = null;
};
V.canvas.oncontextmenu = e => e.preventDefault();
V.canvas.onwheel = e => { e.preventDefault(); V.cam.dist = C.clamp(V.cam.dist * (e.deltaY > 0 ? 1.1 : 0.9), 12, V.FAR / 2); };

const svg = (tag, attrs = {}) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); return e; };
const COLORS = ['#ff5d6c', '#5ff2c0', '#4d9bff'];
let handles = [], handleKey = '';
function gizmo() {
  const list = mode === 'edit' && ['move', 'size', 'rotate', 'origin'].includes(tool) ? editable() : [];
  const key = list.length ? tool + list[0].id + selGroup : '';
  if (key !== handleKey) {
    handleKey = key;
    handles = key ? [0, 1, 2].map(i => ({ i, line: svg('line', { stroke: COLORS[i], 'stroke-width': 3 }), dot: svg('circle', { r: 8, fill: COLORS[i], stroke: '#fff', 'stroke-width': 1.5 }) })) : [];
    for (const h of handles) h.dot.onpointerdown = e => {
      e.preventDefault(); e.stopPropagation(); checkpoint();
      const start = snapshotSelection(), x = e.clientX, y = e.clientY;
      const moving = ev => {
        const dx = ev.clientX - x, dy = ev.clientY - y, along = (dx * h.screen[0] + dy * h.screen[1]) / (h.screen[0] ** 2 + h.screen[1] ** 2 || 1), step = ev.shiftKey ? 0.1 : grid();
        const d = Math.round(along / step) * step, add = v => v.map((x_, i) => x_ + (i === h.i ? d : 0));
        if (tool === 'move') shift(start, [0, 1, 2].map(i => (i === h.i ? d : 0)));
        else if (tool === 'origin') start.forEach(s => (s.o.origin = add(s.origin || C.originOf({ ...s.o, origin: null }))));
        else if (tool === 'rotate') start.forEach(s => (s.o.rot = s.rot.map((v, i) => v + (i === h.i ? Math.round((dx - dy) / 10) * 5 : 0))));
        else start.forEach(s => (s.o.size = s.size.map((v, i) => (i === h.i ? C.clamp(v + d, 0.1, C.MAX) : v))));
      };
      addEventListener('pointermove', moving);
      addEventListener('pointerup', () => { removeEventListener('pointermove', moving); syncTwins(); C.layout(model); V.touch(); refresh(); }, { once: true });
    };
    $('overlay').replaceChildren(...handles.flatMap(h => [h.line, h.dot]));
  }
  if (!handles.length) return;
  const g = groupById(selGroup), c = editable()[0];
  const mx = C.matrixOf(model, c), local = tool === 'origin' ? (g ? g.origin : C.originOf(c)) : c.from.map((v, i) => v + c.size[i] / 2);
  const center = tool === 'origin' ? local : C.apply(mx, local), reach = V.cam.dist * 0.09, a = V.project(center);
  for (const h of handles) {
    const dir = [0, 1, 2].map(i => (i === h.i ? 1 : 0)), at = n => V.project(center.map((v, i) => v + dir[i] * n));
    const b = at(tool === 'size' ? c.size[h.i] / 2 + reach / 2 : reach), one = at(1);
    h.screen = [one[0] - a[0], one[1] - a[1]];
    for (const [k, v] of Object.entries({ x1: a[0], y1: a[1], x2: b[0], y2: b[1] })) h.line.setAttribute(k, v);
    h.dot.setAttribute('cx', b[0]); h.dot.setAttribute('cy', b[1]);
  }
}
const VIEWS = [['X', [1, 0, 0], -Math.PI / 2 + Math.PI, 0], ['Y', [0, 1, 0], 0, 1.55], ['Z', [0, 0, 1], Math.PI, 0]];
const axisNodes = VIEWS.map(([name, , yaw, pitch], i) => {
  const g = svg('g', { role: 'button', 'aria-label': 'Vista ' + name }), line = svg('line', { x1: 0, y1: 0, stroke: COLORS[i], 'stroke-width': 2 }), dot = svg('circle', { r: 9, fill: COLORS[i] }), text = svg('text', { 'text-anchor': 'middle', 'font-size': 10, fill: '#0e0d14', 'font-weight': 700 });
  text.textContent = name; g.append(line, dot, text); g.onclick = () => Object.assign(V.cam, { yaw, pitch }); $('axes').append(g);
  return { line, dot, text };
});
function axes() {
  const { right, up } = V.basis();
  VIEWS.forEach(([, dir], i) => {
    const x = (dir[0] * right[0] + dir[1] * right[1] + dir[2] * right[2]) * 28, y = -(dir[0] * up[0] + dir[1] * up[1] + dir[2] * up[2]) * 28, n = axisNodes[i];
    n.line.setAttribute('x2', x); n.line.setAttribute('y2', y); n.dot.setAttribute('cx', x); n.dot.setAttribute('cy', y); n.text.setAttribute('x', x); n.text.setAttribute('y', y + 3.5);
  });
}

addEventListener('keydown', e => {
  if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName) && e.target.type !== 'checkbox' && e.target.type !== 'color') return;
  const k = e.key.toLowerCase(), ctrl = e.ctrlKey || e.metaKey;
  const run = fn => { e.preventDefault(); fn(); };
  if (ctrl) {
    const map = { z: undo, y: redo, c: copy, v: () => paste(), d: duplicate, a: selectAll, i: () => select(model.cubes.filter(c => !sel.has(c.id)).map(c => c.id)), g: newGroup, k: palette, o: openProject, s: () => download(C.slug(model.name) + '.atelie', C.serialize(model)), p: screenshot };
    if (map[k]) run(map[k]);
    return;
  }
  if (document.getElementById('dlg').open) return;
  if (e.shiftKey && k === 'a') return run(shapeDialog);
  if (e.shiftKey && k === 'e' && mode === 'edit') return run(extrudeDialog);
  if (e.shiftKey && k === 'r' && mode === 'edit') return run(cutDialog);
  const t = TOOLS[mode].find(x => x[2] === k);
  if (t) return setTool(t[0]);
  if (k === 'n') run(newCube);
  else if (k === 'f') focusView();
  else if (k === 'h') hideOthers();
  else if (k === 'f2') run(rename);
  else if (k === 'delete') removeSelection();
  else if (k === 'k' && mode === 'anim') addKey();
  else if (k === ' ' && mode === 'anim') run(() => { playing = !playing; timeline(); });
  else if (mode === 'edit' && sel.size) {
    const m = { arrowleft: [0, 1], arrowright: [0, -1], pageup: [1, 1], pagedown: [1, -1], arrowup: [2, 1], arrowdown: [2, -1] }[k];
    if (m) run(() => change(() => shift(snapshotSelection(), [0, 1, 2].map(i => (i === m[0] ? m[1] * (e.shiftKey ? 0.1 : grid()) : 0)))));
  }
});

function refresh() {
  $('name').value = model.name; textureList();
  V.touch(); toolbar(); outliner(); transformPanel(); timeline(); drawUV(); curves();
  $('stats').textContent = `${model.cubes.length} cubos · textura ${model.tex.w}×${model.tex.h}`;
  autosave();
}
$('name').onchange = e => change(() => (model.name = e.target.value.slice(0, 60) || 'Meu cosmetico'));
$('newTab').onclick = reset; $('texAdd').onclick = addTexture; $('texImport').onclick = importTexture;
document.querySelectorAll('[data-left]').forEach(b => (b.onclick = () => leftTab(b.dataset.left)));
document.querySelectorAll('[data-color]').forEach(b => (b.onclick = () => { document.querySelectorAll('[data-color]').forEach(x => x.classList.toggle('on', x === b)); $('colorPick').hidden = b.dataset.color !== 'pick'; $('palette').hidden = b.dataset.color !== 'palette'; }));
$('newCube').onclick = newCube; $('newGroup').onclick = newGroup;
document.querySelectorAll('[data-mode]').forEach(b => (b.onclick = () => setMode(b.dataset.mode)));
let prev = 0, frames = 0, since = 0;
function frame(ms) {
  const dt = Math.min(0.1, (ms - prev) / 1000); prev = ms;
  frames++; if (ms - since > 500) { $('fps').textContent = Math.round(frames * 1000 / (ms - since)) + ' FPS'; frames = 0; since = ms; }
  if (playing) { time += dt; moveHead(); }
  if (V.opts.spin && !drag) V.cam.yaw += dt * 0.6;
  V.render(model, poseOf, sel, ms / 1000);
  gizmo(); vertexHandles(); axes();
  requestAnimationFrame(frame);
}
(async () => {
  try {
    const saved = await idb('readonly', s => s.get('atual')) || localStorage.getItem('estudio');
    if (saved) { try { model = C.parse(saved); } catch (e) { await idb('readwrite', s => s.put(saved, 'recuperar')); say(e.message); } }
    loaded = true;
  } catch { say('Sem salvamento automático neste navegador.'); }
  gallery(Object.keys(Models)[0]); drawSwatches(); syncPicker(); leftTab('models'); await startExtensions();
  if (!model.cubes.length) { const data = Models['Asas']['Asas de anjo'](); model.groups = data.groups; model.cubes = data.cubes; model.anims = data.anims; C.build(model); V.cam.yaw = 2.6; }
  C.layout(model); refresh(); requestAnimationFrame(frame);
  if (!localStorage.getItem('atelie2_inicio')) { localStorage.setItem('atelie2_inicio', '1'); welcome(); }
})();
