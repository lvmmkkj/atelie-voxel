'use strict';
const C = Core, $ = id => document.getElementById(id), all = s => [...document.querySelectorAll(s)];
let model = { name: 'Meu Cosmetico', res: 2, cubes: [] };
let sel = null, face = 'south', tool = 'select', tab = 'model', animate = true, dirty = true, atlas = null;
const cam = { yaw: 0.6, pitch: 0.25, dist: 92, x: 0, y: 18, z: 0 };
const cape = $('capeCanvas'), cx = cape.getContext('2d', { willReadFrequently: true });
let capeImg = null, capeBase = null, capeDirty = true;
let skin = defaultSkin();

// boneco padrao (com rosto, para saber qual lado e a frente)
function defaultSkin() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d'), box = (color, ...r) => { x.fillStyle = color; x.fillRect(...r); };
  box('#c69678', 0, 0, 32, 16); box('#c69678', 40, 16, 16, 16); box('#c69678', 32, 48, 16, 16);
  box('#3c8296', 16, 16, 24, 16); box('#373c78', 0, 16, 16, 16); box('#373c78', 16, 48, 16, 16);
  box('#4a3022', 8, 0, 8, 8); box('#4a3022', 0, 8, 32, 2);
  for (const ex of [9, 13]) { box('#ffffff', ex, 12, 2, 1); box('#35408a', ex === 9 ? 10 : 13, 12, 1, 1); }
  box('#8a5a48', 11, 14, 2, 1);
  return c;
}

const say = t => { $('msg').textContent = t; clearTimeout(say.t); say.t = setTimeout(() => ($('msg').textContent = ''), 5000); };
const selected = () => model.cubes.find(c => c.id === sel);

// ---------- historico e salvamento ----------
let undoStack = [], redoStack = [];
const snap = () => ({ model: structuredClone(model), cape: cx.getImageData(0, 0, 160, 256) });
function checkpoint() { undoStack.push(snap()); if (undoStack.length > 60) undoStack.shift(); redoStack = []; }
function restore(s) { model = s.model; $('capeFx').value = model.capeFx || 'none'; cx.putImageData(s.cape, 0, 0); capeBase = null; $('res').value = model.res; $('name').value = model.name; changed(); capeDirty = true; }
function undo() { if (undoStack.length) { redoStack.push(snap()); restore(undoStack.pop()); } }
function redo() { if (redoStack.length) { undoStack.push(snap()); restore(redoStack.pop()); } }
const projectText = () => C.serialize({ ...model, cape: cape.toDataURL() });
function autosave() {
  clearTimeout(autosave.t);
  autosave.t = setTimeout(() => {
    try { localStorage.setItem('estudio', projectText()); }
    catch { say('Projeto grande demais para salvar sozinho: use "Salvar projeto".'); }
  }, 600);
}
addEventListener('pagehide', () => { try { localStorage.setItem('estudio', projectText()); } catch {} });

async function loadProject(text) {
  const m = C.parse(text), img = m.cape ? await loadImage(m.cape) : null;
  delete m.cape;
  model = m; sel = model.cubes[0]?.id || null; $('capeFx').value = model.capeFx || 'none'; capeDirty = true;
  if (img) { cx.clearRect(0, 0, 160, 256); cx.drawImage(img, 0, 0); capeDirty = true; }
  capeBase = null; $('res').value = model.res; $('name').value = model.name; changed();
}
const loadImage = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('Imagem inválida')); i.src = src; });

// ---------- interface ----------
function changed() {
  model.cubes.forEach(c => C.syncFaces(c, model.res));
  if (!selected()) sel = null;
  dirty = true; ui(); autosave();
}
const openLayers = new Set();
const layerKey = c => c.group || 'solto';
function iconButton(name, label, onclick) {
  const b = button('', e => { e.stopPropagation(); onclick(); }, icon(name));
  b.title = label; b.setAttribute('aria-label', label);
  return b;
}
function change(fn) { checkpoint(); fn(); changed(); }
function drawLayers() {
  const layers = new Map();
  for (const c of model.cubes) (layers.get(layerKey(c)) || layers.set(layerKey(c), []).get(layerKey(c))).push(c);
  const current = selected() && layerKey(selected());
  $('list').replaceChildren(...[...layers].reverse().map(([key, cubes]) => { // a mais nova em cima, como no Photoshop
    const hidden = cubes.every(c => c.hidden), locked = cubes.every(c => c.locked), name = cubes[0].layer || 'Peças';
    const box = document.createElement('div'), row = document.createElement('div'), label = document.createElement('span');
    row.className = 'layer' + (key === current ? ' on' : '') + (hidden ? ' off' : '');
    row.tabIndex = 0;
    label.className = 'label'; label.textContent = name; label.title = 'Duplo clique para renomear';
    label.ondblclick = () => { const n = prompt('Nome da camada:', name); if (n) change(() => cubes.forEach(c => (c.layer = n.slice(0, 40)))); };
    row.onclick = e => { if (e.detail > 1) return; sel = cubes[0].id; $('scope').value = 'group'; ui(); };
    row.onkeydown = e => { if (e.key === 'Enter') row.onclick(e); };
    row.append(
      iconButton(hidden ? 'hidden' : 'eye', hidden ? 'Mostrar camada' : 'Ocultar camada', () => change(() => cubes.forEach(c => (c.hidden = !hidden)))),
      iconButton(openLayers.has(key) ? 'down' : 'right', 'Ver as peças', () => { openLayers.has(key) ? openLayers.delete(key) : openLayers.add(key); drawLayers(); }),
      thumb(cubes), label,
      iconButton(locked ? 'lock' : 'unlock', locked ? 'Desbloquear' : 'Bloquear contra mudanças', () => change(() => cubes.forEach(c => (c.locked = !locked)))),
      iconButton('trash', 'Apagar camada', () => (locked ? say('Camada bloqueada.') : (change(() => (model.cubes = model.cubes.filter(c => layerKey(c) !== key))), say(`${name} apagado. Ctrl+Z traz de volta.`)))));
    box.append(row);
    if (openLayers.has(key)) for (const c of cubes) {
      const piece = document.createElement('div');
      piece.className = 'piece' + (c.id === sel ? ' on' : ''); piece.textContent = c.name; piece.tabIndex = 0;
      piece.onclick = () => { sel = c.id; $('scope').value = 'one'; ui(); };
      piece.onkeydown = e => { if (e.key === 'Enter') piece.onclick(); };
      box.append(piece);
    }
    return box;
  }));
}
function ui() {
  drawLayers();
  const c = selected();
  $('count').textContent = model.cubes.length || '';
  $('faceTip').classList.toggle('hide', !!c);
  all('.noSel').forEach(e => e.classList.toggle('hide', !!c || tab !== 'model'));
  $('props').classList.toggle('hide', !c || tab !== 'model');
  if (c) {
    $('pName').value = c.name; $('pPart').value = c.part; $('aType').value = c.anim.type; $('aSpeed').value = c.anim.speed; $('aAmp').value = c.anim.amp; $('aPhase').value = c.anim.phase || 0; $('fxType').value = c.fx?.type || 'none'; $('fxSpeed').value = c.fx?.speed || 1; $('aType').sync?.(); $('fxType').sync?.();
    all('[data-vec]').forEach(g => [...g.children].forEach((inp, i) => (inp.value = +c[g.dataset.vec][i].toFixed(2))));
  }
  drawFace();
}

function targets() {
  const c = selected(), scope = $('scope').value;
  const free = list => list.filter(o => !o.locked && !o.hidden);
  if (scope === 'all') return free(model.cubes);
  if (scope === 'group' && c?.group) return free(model.cubes.filter(o => o.group === c.group));
  return free(c ? [c] : []);
}
function edit(fn) { if (!selected()) return; if (!targets().length) return say('Camada bloqueada ou oculta. Libere no painel Camadas.'); checkpoint(); fn(); changed(); }

all('[data-vec]').forEach(g => {
  for (let i = 0; i < 3; i++) {
    const inp = document.createElement('input');
    inp.type = 'number'; inp.step = g.dataset.vec === 'rot' ? 5 : 0.5; inp.setAttribute('aria-label', g.dataset.vec + ' ' + 'XYZ'[i]);
    inp.onchange = () => edit(() => {
      const k = g.dataset.vec, c = selected(); let v = parseFloat(inp.value);
      if (!Number.isFinite(v)) return;
      v = Math.max(-360, Math.min(360, v));
      if (k === 'size') v = Math.max(0.1, Math.min(64, v));
      const delta = v - c[k][i], ratio = v / c[k][i];
      // em grupo, cada peca muda na mesma proporcao (tamanho) ou quantidade (resto)
      for (const t of targets()) {
        if (k === 'from') { t.from[i] += delta; t.pivot[i] += delta; }
        else if (k === 'size') t.size[i] = Math.max(0.1, Math.min(64, t.size[i] * ratio));
        else t[k][i] += delta;
      }
    });
    g.append(inp);
  }
});
$('pName').onchange = e => edit(() => (selected().name = e.target.value || 'peça'));
$('pPart').replaceChildren(...Object.entries({ head: 'Cabeça', body: 'Corpo', rightArm: 'Braço direito', leftArm: 'Braço esquerdo', rightLeg: 'Perna direita', leftLeg: 'Perna esquerda', root: 'Livre' }).map(([v, t]) => new Option(t, v)));
$('pPart').onchange = e => edit(() => targets().forEach(c => (c.part = e.target.value)));
for (const [id, k] of [['aType', 'type'], ['aSpeed', 'speed'], ['aAmp', 'amp'], ['aPhase', 'phase']])
  $(id).onchange = e => edit(() => targets().forEach(c => (c.anim[k] = k === 'type' ? e.target.value : parseFloat(e.target.value) || 0)));
for (const id of ['fxType', 'fxSpeed'])
  $(id).onchange = () => edit(() => targets().forEach(c => (c.fx = { type: $('fxType').value, speed: +$('fxSpeed').value })));
$('waveBtn').onclick = () => edit(() => {
  const list = targets();
  if (list.every(c => c.anim.type === 'none')) list.forEach(c => (c.anim.type = 'float'));
  list.forEach((c, i) => (c.anim.phase = Math.round(i * 360 / list.length)));
});
$('capeFx').onchange = e => { model.capeFx = e.target.value; capeDirty = true; autosave(); };
$('repaint').onclick = () => edit(() => targets().forEach(c => { c.color = $('color').value; c.faces = null; }));

const newGroup = list => { const g = C.cube().id; list.forEach(c => (c.group = g)); return list; };
function add(list, name) { checkpoint(); if (name) list.forEach(c => (c.layer = name)); model.cubes.push(...newGroup(list)); sel = list[0].id; changed(); }
// ---------- galeria ----------
function tone(q, f) {
  const d = q.faces?.[f]?.d, sum = [0, 0, 0];
  let n = 0;
  if (d) for (let i = 0; i < d.length; i += 4) if (d[i + 3]) { n++; for (let k = 0; k < 3; k++) sum[k] += d[i + k]; }
  return n ? sum.map(v => v / n) : C.hex(q.color);
}
// miniatura: projecao simples, faces de tras para a frente
function thumb(cubes) {
  const c = document.createElement('canvas'); c.width = 192; c.height = 144;
  const behind = cubes.reduce((s, q) => s + q.from[2] + q.size[2] / 2, 0) / cubes.length > 1.5;
  const view = p => C.rotate(C.rotate(p, [0, behind ? 210 : 30, 0], [0, 0, 0]), [-22, 0, 0], [0, 0, 0]);
  const faces = cubes.flatMap(q => C.FACES.map(f => {
    const pts = C.corners(q.from, C.to(q), f).map(p => view(C.rotate(p, q.rot, q.pivot)));
    return { pts, z: pts.reduce((s, p) => s + p[2], 0), color: `rgb(${tone(q, f).map(v => v * C.SHADE[f]).join()})` };
  })).sort((a, b) => b.z - a.z);
  const xs = faces.flatMap(f => f.pts.map(p => -p[0])), ys = faces.flatMap(f => f.pts.map(p => p[1]));
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const k = Math.min(180 / (x1 - x0), 132 / (y1 - y0)), g = c.getContext('2d');
  for (const f of faces) {
    g.beginPath();
    f.pts.forEach(p => g.lineTo(96 + (-p[0] - (x0 + x1) / 2) * k, 72 - (p[1] - (y0 + y1) / 2) * k));
    g.closePath(); g.fillStyle = g.strokeStyle = f.color; g.fill(); g.stroke();
  }
  return c;
}
const button = (label, onclick, ...children) => { const b = document.createElement('button'); b.append(...children, label); b.onclick = onclick; return b; };
function addNamed(name, make) { add(make(), name); say(`${name} adicionado. Use Mover (M) para ajustar.`); }
const ICONS = { 'Animados': 'spark', 'Chapéus e cabeça': 'hat', 'Rosto': 'glasses', 'Escudos': 'shield', 'Asas': 'wing', 'Costas e corpo': 'bag', 'Auras e pets': 'orbit', 'Formas': 'cube', 'Meus': 'save' };
const SHORT = { 'Chapéus e cabeça': 'Chapéus', 'Costas e corpo': 'Costas', 'Auras e pets': 'Auras' };
function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), use = document.createElementNS(svg.namespaceURI, 'use');
  svg.setAttribute('class', 'i'); use.setAttribute('href', '#i-' + name); svg.append(use);
  return svg;
}
const mine = () => { try { return JSON.parse(localStorage.getItem('estudio_meus')) || []; } catch { return []; } };
function mineCards() {
  return mine().map((item, i) => {
    let cubes;
    try { cubes = C.parse(item.data).cubes; } catch { return null; }
    const box = document.createElement('div'); box.className = 'mine';
    const del = button('Remover', () => { if (!confirm(`Remover "${item.name}" da coleção?`)) return; localStorage.setItem('estudio_meus', JSON.stringify(mine().filter((_, k) => k !== i))); showCategory('Meus'); });
    del.className = 'del';
    box.append(button(item.name, () => addNamed(item.name, () => C.parse(item.data).cubes.map(c => Object.assign(c, { id: C.cube().id }))), thumb(cubes)), del);
    return box;
  }).filter(Boolean);
}
function showCategory(cat) {
  all('#cats button').forEach(b => b.classList.toggle('on', b.dataset.cat === cat));
  $('catTitle').textContent = cat;
  $('imports').classList.toggle('hide', cat !== 'Formas' || tab !== 'model');
  const makers = cat === 'Formas' ? Object.entries(C.PRIMITIVES) : cat === 'Meus' ? [] : C.CATEGORIES[cat].map(n => [n, C.TEMPLATES[n]]);
  $('gallery').replaceChildren(...(cat === 'Meus' ? mineCards() : makers.map(([n, make]) => button(n, () => addNamed(n, make), thumb(make())))));
  if (!$('gallery').children.length) $('gallery').textContent = 'Vazio. Selecione um cosmético e use "Salvar na coleção".';
  showCategory.last = cat;
}
$('cats').replaceChildren(...Object.keys(ICONS).map(k => { const b = button(SHORT[k] || k, () => showCategory(k), icon(ICONS[k])); b.dataset.cat = k; b.title = k; return b; }));
showCategory(Object.keys(ICONS)[0]);
$('start').replaceChildren(...['Chapéus e cabeça', 'Asas', 'Escudos', 'Auras e pets', 'Animados'].map(k => button(SHORT[k] || k, () => { setTab('model'); showCategory(k); $('help').close(); }, icon(ICONS[k]))),
  button('Capas', () => { setTab('cape'); $('help').close(); }, icon('cape')));

// abas do painel direito: cada uma ja escolhe a ferramenta certa
function setPane(p) {
  $('right').dataset.pane = p;
  all('[data-goto]').forEach(b => b.classList.toggle('on', b.dataset.goto === p));
}
all('[data-goto]').forEach(b => (b.onclick = () => { setPane(b.dataset.goto); setTool(b.dataset.goto === 'paint' ? 'pencil' : 'select'); }));
// menus suspensos viram botoes, um por opcao
function chips(select) {
  const box = document.createElement('div'); box.className = 'chips';
  box.append(...[...select.options].map(o => { const b = button(o.text, () => { select.value = o.value; select.onchange({ target: select }); }, icon(o.dataset.icon)); b.dataset.v = o.value; return b; }));
  select.after(box);
  select.sync = () => [...box.children].forEach(b => b.classList.toggle('on', b.dataset.v === select.value));
}
chips($('aType')); chips($('fxType'));
all('[data-nudge]').forEach(b => (b.onclick = () => {
  const [axis, dir] = b.dataset.nudge.split(',').map(Number);
  edit(() => targets().forEach(c => { c.from[axis] += dir * 0.5; c.pivot[axis] += dir * 0.5; }));
}));

function copies(make, suffix) {
  const at = targets().indexOf(selected()), list = targets().map(c => { const m = make(c); m.name += suffix; return m; });
  if (list.length > 1) newGroup(list);
  model.cubes.push(...list); sel = list[at].id;
}
$('dup').onclick = () => edit(() => copies(c => { const d = structuredClone(c); d.id = C.cube().id; d.from[0] += 1; d.pivot[0] += 1; return d; }, ' cópia'));
$('mir').onclick = () => edit(() => copies(C.mirror, ' (espelho)'));
$('bigger').onclick = () => edit(() => C.scale(targets(), 1.1));
$('smaller').onclick = () => edit(() => C.scale(targets(), 1 / 1.1));
$('del').onclick = () => edit(() => (model.cubes = model.cubes.filter(c => !targets().includes(c))));
$('clear').onclick = () => { if (confirm('Excluir todas as peças?')) { checkpoint(); model.cubes = []; changed(); } };
$('newBtn').onclick = () => { if (confirm('Começar um projeto novo? O atual é apagado (Desfazer recupera).')) { checkpoint(); model = { name: 'Meu Cosmetico', res: 2, cubes: [] }; $('name').value = model.name; $('res').value = 2; fillCape(false); $('capeFx').value = 'none'; changed(); } };
$('name').onchange = e => { model.name = e.target.value; autosave(); };
$('res').onchange = e => { checkpoint(); model.res = +e.target.value; changed(); };
$('undo').onclick = undo; $('redo').onclick = redo;
$('animBtn').onclick = e => { animate = !animate; e.target.classList.toggle('on', animate); };

function setTool(t) { if (tab === 'model' && !['select', 'move'].includes(t)) setPane('paint'); tool = t; all('[data-tool]').forEach(b => b.classList.toggle('on', b.dataset.tool === t)); hint(); }
all('[data-tool]').forEach(b => (b.onclick = () => setTool(b.dataset.tool)));
$('helpBtn').onclick = () => $('help').showModal();
all('#exportMenu button').forEach(b => b.addEventListener('click', () => ($('exportMenu').open = false)));
addEventListener('pointerdown', e => { if (!$('exportMenu').contains(e.target)) $('exportMenu').open = false; });
function hint() {
  $('hint').textContent = tool === 'move' ? 'Arraste uma peça para mover • arraste o fundo para girar'
    : tool === 'select' ? 'Clique numa peça para escolher • arraste o fundo para girar • roda: zoom'
    : 'Pinte no modelo ou no quadro à direita • botão direito: girar';
}
function setTab(t) {
  tab = t; all('.model').forEach(e => e.classList.toggle('hide', t !== 'model')); all('.cape').forEach(e => e.classList.toggle('hide', t !== 'cape'));
  $('tabModel').classList.toggle('on', t === 'model'); $('tabCape').classList.toggle('on', t === 'cape');
  setPane(t === 'cape' ? 'paint' : 'adjust');
  if (t === 'model') showCategory(showCategory.last);
  if (t === 'cape') { cam.yaw = Math.PI; if (tool === 'select' || tool === 'move') setTool('pencil'); }
  ui(); hint();
}
$('tabModel').onclick = () => setTab('model'); $('tabCape').onclick = () => setTab('cape');

const palette = ['#ffffff', '#c9ccd8', '#6b6f82', '#15161c', '#c8474f', '#ff8a3d', '#f5c84c', '#5ecb6b', '#4cd3f0', '#2b59c3', '#8b7bff', '#ff9db5', '#7a4b2a'];
$('swatches').replaceChildren(...palette.map(p => { const b = document.createElement('button'); b.style.cssText = `background:${p};padding:0`; b.title = p; b.setAttribute('aria-label', 'Cor ' + p); b.onclick = () => ($('color').value = p); return b; }));

addEventListener('keydown', e => {
  if (/INPUT|SELECT/.test(e.target.tagName)) return;
  const k = e.key.toLowerCase();
  if (e.ctrlKey && k === 'z') { e.preventDefault(); undo(); }
  else if (e.ctrlKey && k === 'y') { e.preventDefault(); redo(); }
  else if (e.ctrlKey && k === 'd') { e.preventDefault(); if (tab === 'model') $('dup').click(); }
  else if (k === 'delete' && tab === 'model') $('del').click();
  else if ({ v: 'select', m: 'move', b: 'pencil', e: 'eraser', g: 'fill', i: 'pick', s: 'shade' }[k] && !e.ctrlKey) setTool({ v: 'select', m: 'move', b: 'pencil', e: 'eraser', g: 'fill', i: 'pick', s: 'shade' }[k]);
  else {
    const move = { arrowleft: [0, 1], arrowright: [0, -1], pageup: [1, 1], pagedown: [1, -1], arrowup: [2, -1], arrowdown: [2, 1] }[k];
    if (!move || tab !== 'model' || !selected()) return;
    e.preventDefault();
    const step = move[1] * (e.shiftKey ? 0.1 : 0.5);
    edit(() => targets().forEach(c => { c.from[move[0]] += step; c.pivot[move[0]] += step; }));
  }
});

// ---------- pintura (face do modelo ou capa) ----------
// img = {w,h,d}; devolve true se mudou algo
function paint(img, x, y) {
  const at = (x, y) => (y * img.w + x) * 4;
  if (tool === 'pick') {
    const i = at(x, y);
    if (img.d[i + 3]) $('color').value = '#' + [0, 1, 2].map(k => img.d[i + k].toString(16).padStart(2, '0')).join('');
    return false;
  }
  const rgba = tool === 'eraser' ? [0, 0, 0, 0] : [...C.hex($('color').value), 255];
  if (tool === 'fill') {
    const from = img.d.slice(at(x, y), at(x, y) + 4).join(), stack = [[x, y]], seen = new Uint8Array(img.w * img.h);
    while (stack.length) {
      const [a, b] = stack.pop();
      if (a < 0 || b < 0 || a >= img.w || b >= img.h || seen[b * img.w + a] || img.d.slice(at(a, b), at(a, b) + 4).join() !== from) continue;
      seen[b * img.w + a] = 1; img.d.set(rgba, at(a, b));
      stack.push([a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]);
    }
    return true;
  }
  const s = +$('brush').value, off = Math.floor(s / 2);
  for (let b = y - off; b < y - off + s; b++) for (let a = x - off; a < x - off + s; a++) {
    if (a < 0 || b < 0 || a >= img.w || b >= img.h) continue;
    if (tool === 'shade') { // ruido claro/escuro para dar textura
      const k = 1 + (Math.random() - 0.5) * 0.25;
      for (let j = 0; j < 3; j++) img.d[at(a, b) + j] *= k;
    } else img.d.set(rgba, at(a, b));
  }
  return true;
}

const fc = $('faceCanvas'), fx = fc.getContext('2d');
function drawFace() {
  const c = selected(), f = c?.faces?.[face];
  fc.width = f?.w || 1; fc.height = f?.h || 1;
  if (!f) return (fc.style.width = fc.style.height = '0px');
  const s = Math.min(232 / f.w, 232 / f.h);
  fc.style.width = f.w * s + 'px'; fc.style.height = f.h * s + 'px';
  fx.putImageData(new ImageData(f.d.slice(), f.w, f.h), 0, 0);
}
function paintFace(c, f, x, y) { if (c.locked) return say('Camada bloqueada.'); if (paint(c.faces[f], x, y)) { dirty = true; drawFace(); autosave(); } }
function paintCape(x, y) {
  const id = cx.getImageData(0, 0, 160, 256);
  if (paint({ w: 160, h: 256, d: id.data }, x, y)) { cx.putImageData(id, 0, 0); capeBase = null; capeDirty = true; autosave(); }
}
const clamp = (v, max) => Math.max(0, Math.min(max - 1, Math.floor(v)));
function pixelPainter(canvas, apply) {
  let down = false;
  const at = e => { const r = canvas.getBoundingClientRect(); apply(clamp((e.clientX - r.left) / r.width * canvas.width, canvas.width), clamp((e.clientY - r.top) / r.height * canvas.height, canvas.height)); };
  canvas.onpointerdown = e => { if (tool === 'select') return; down = true; canvas.setPointerCapture(e.pointerId); if (tool !== 'pick') checkpoint(); at(e); };
  canvas.onpointermove = e => { if (down && tool !== 'fill') at(e); };
  canvas.onpointerup = canvas.onpointercancel = () => (down = false);
}
pixelPainter(fc, (x, y) => { const c = selected(); if (c) paintFace(c, face, x, y); });
pixelPainter(cape, paintCape);

// ---------- capa ----------
function fillCape(grad) {
  if (grad) { const g = cx.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, $('bg1').value); g.addColorStop(1, $('bg2').value); cx.fillStyle = g; }
  else cx.fillStyle = $('bg1').value;
  cx.fillRect(0, 0, 160, 256); capeImg = capeBase = null; capeDirty = true; autosave();
}
$('bgSolid').onclick = () => { checkpoint(); fillCape(false); };
$('bgGrad').onclick = () => { checkpoint(); fillCape(true); };

const circle = (x, y, r, color) => { cx.fillStyle = color; cx.beginPath(); cx.arc(x, y, r, 0, Math.PI * 2); cx.fill(); };
const ARTS = {
  'Yin-Yang': (a, b) => {
    circle(80, 128, 60, b); cx.fillStyle = a; cx.beginPath(); cx.arc(80, 128, 60, Math.PI / 2, -Math.PI / 2); cx.fill();
    circle(80, 98, 30, a); circle(80, 158, 30, b); circle(80, 98, 9, b); circle(80, 158, 9, a);
    cx.strokeStyle = b; cx.lineWidth = 3; cx.beginPath(); cx.arc(80, 128, 61, 0, Math.PI * 2); cx.stroke();
  },
  'Listras': (a, b) => { cx.fillStyle = b; for (let x = 16; x < 160; x += 48) cx.fillRect(x, 0, 20, 256); },
  'Xadrez': (a, b) => { cx.fillStyle = b; for (let y = 0; y < 16; y++) for (let x = 0; x < 10; x++) if ((x + y) % 2) cx.fillRect(x * 16, y * 16, 16, 16); },
  'Estrelas': (a, b) => { for (let i = 0; i < 70; i++) circle(Math.random() * 160, Math.random() * 256, Math.random() * 2.5 + 0.5, i % 4 ? '#ffffff' : b); },
  'Galáxia': (a, b) => { for (let i = 0; i < 14; i++) { const x = Math.random() * 160, y = Math.random() * 256, g = cx.createRadialGradient(x, y, 0, x, y, 60); g.addColorStop(0, b + '88'); g.addColorStop(1, b + '00'); cx.fillStyle = g; cx.fillRect(0, 0, 160, 256); } ARTS['Estrelas'](a, '#ffd9ff'); },
  'Chamas': (a, b) => { for (const [h, col] of [[150, b], [100, '#ff8a3d'], [55, '#f5c84c']]) { cx.fillStyle = col; cx.beginPath(); cx.moveTo(0, 256); for (let x = 0; x <= 160; x += 16) cx.lineTo(x, 256 - (x % 32 ? h : h * 0.45) * (0.75 + Math.random() * 0.4)); cx.lineTo(160, 256); cx.fill(); } },
  'Borda': (a, b) => { cx.strokeStyle = b; cx.lineWidth = 12; cx.strokeRect(6, 6, 148, 244); },
};
$('arts').replaceChildren(...Object.keys(ARTS).map(k => { const b = document.createElement('button'); b.textContent = k; b.onclick = () => { checkpoint(); ARTS[k]($('bg1').value, $('bg2').value); capeImg = capeBase = null; capeDirty = true; autosave(); }; return b; }));

function placeImage() {
  if (!capeImg) return;
  cx.putImageData(capeBase, 0, 0);
  const s = Math.max(160 / capeImg.width, 256 / capeImg.height) * $('iz').value / 100, w = capeImg.width * s, h = capeImg.height * s;
  cx.drawImage(capeImg, (160 - w) / 2 + +$('ix').value, (256 - h) / 2 + +$('iy').value, w, h);
  capeDirty = true; autosave();
}
for (const id of ['iz', 'ix', 'iy']) $(id).oninput = () => (capeImg && capeBase ? placeImage() : say('Importe uma imagem primeiro.'));
$('txtAdd').onclick = () => {
  const t = $('txt').value.trim(); if (!t) return;
  checkpoint();
  cx.font = `bold ${$('tsize').value}px system-ui, sans-serif`; cx.fillStyle = $('color').value; cx.textAlign = 'center'; cx.textBaseline = 'middle';
  cx.fillText(t, 80, +$('ty').value, 156);
  capeImg = capeBase = null; capeDirty = true; autosave();
};

// ---------- arquivos ----------
function pixels(img, w = img.width, h = img.height) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(img, 0, 0, w, h);
  return { w, h, d: x.getImageData(0, 0, w, h).data };
}
function ask(accept, fn) {
  const f = $('file'); f.accept = accept; f.value = '';
  f.onchange = async () => { const file = f.files[0]; if (!file) return; try { if (file.size > 20e6) throw new Error('Arquivo maior que 20 MB'); await fn(file); } catch (e) { say('Erro: ' + e.message); } };
  f.click();
}
const fileImage = async file => { const u = URL.createObjectURL(file); try { return await loadImage(u); } finally { URL.revokeObjectURL(u); } };
$('voxBtn').onclick = () => ask('image/png,image/gif,image/*', async f => {
  const img = await fileImage(f), k = Math.min(1, 32 / Math.max(img.width, img.height));
  const p = pixels(img, Math.max(1, Math.round(img.width * k)), Math.max(1, Math.round(img.height * k)));
  const list = C.voxelize(p.d, p.w, p.h);
  if (!list.length) throw new Error('A imagem está toda transparente');
  add(list, 'Desenho 3D'); $('scope').value = 'group'; say(list.length + ' peças criadas (grupo selecionado).');
});
$('bbBtn').onclick = () => ask('.bbmodel', async f => {
  const bb = JSON.parse(await f.text()), textures = [];
  for (const t of bb.textures || []) // so texturas embutidas: nada de buscar endereco externo
    textures.push(String(t.source).startsWith('data:image/') ? pixels(await loadImage(t.source)) : null);
  const list = C.fromBbmodel(bb, textures);
  if (!model.cubes.length) { // projeto vazio: adota a resolucao do arquivo
    const c = list.find(c => c.faces.north), d = c ? c.faces.north.w / c.size[0] : model.res;
    model.res = [1, 2, 4, 8].reduce((a, b) => (Math.abs(b - d) < Math.abs(a - d) ? b : a)); $('res').value = model.res;
  }
  add(list, 'Blockbench'); $('scope').value = 'group'; say(list.length + ' peças importadas.');
});
$('openBtn').onclick = () => ask('.json', async f => { const before = snap(); await loadProject(await f.text()); undoStack.push(before); say('Projeto aberto.'); });
$('imgBtn').onclick = () => ask('image/*', async f => { const img = await fileImage(f); checkpoint(); capeImg = img; capeBase = cx.getImageData(0, 0, 160, 256); $('iz').value = 100; $('ix').value = $('iy').value = 0; placeImage(); });
$('skinBtn').onclick = () => ask('image/png', async f => {
  const img = await fileImage(f);
  if (img.width !== 64 || img.height !== 64) throw new Error('A skin precisa ser PNG 64×64');
  skin = img; upload(tex.skin, skin); say('Skin carregada.');
});

function download(name, data, type = 'application/octet-stream') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([data], { type })); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  say('Exportado: ' + name);
}
const toBytes = url => Uint8Array.from(atob(url.split(',')[1]), ch => ch.charCodeAt(0));
function rgbaCanvas(data, w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').putImageData(new ImageData(data, w, h), 0, 0); return c; }
$('saveBtn').onclick = () => download(C.slug(model.name) + '.json', projectText());

all('[data-exp]').forEach(b => (b.onclick = () => {
  const m = { ...model, cubes: model.cubes.filter(c => !c.hidden) };
  if (!m.cubes.length) return say('Não há camadas visíveis para exportar.');
  const a = C.pack(m.cubes), url = rgbaCanvas(a.data, a.W, a.H).toDataURL(), s = C.slug(model.name), kind = b.dataset.exp;
  const java = C.javaModel(m, a);
  const tdir = 'assets/minecraft/textures/item/';
  const javaTex = dir => {
    if (!C.hasFx(m.cubes)) return { [dir + s + '.png']: toBytes(url) };
    const st = C.atlasStrip(m.cubes);
    return { [dir + s + '.png']: toBytes(rgbaCanvas(st.data, st.W, st.H).toDataURL()), [dir + s + '.png.mcmeta']: JSON.stringify({ animation: { frametime: 2 } }) };
  };
  const mtl = `newmtl tex\nKd 1 1 1\nmap_Kd ${s}.png\nmap_d ${s}.png\n`;
  if (kind === 'png') download(s + '.png', toBytes(url));
  if (kind === 'bbmodel') download(s + '.bbmodel', C.bbmodel(m, a, url));
  if (kind === 'bedrock') download(s + '_bedrock.zip', C.zip({ [s + '.geo.json']: C.bedrock(m, a), [s + '.animation.json']: C.animation(m), [s + '.png']: toBytes(url) }));
  if (kind === 'java') download(s + '_java.zip', C.zip({ [`assets/minecraft/models/item/${s}.json`]: java.json, ...javaTex(tdir) }));
  if (kind === 'obj') download(s + '_obj.zip', C.zip({ [s + '.obj']: C.obj(m, a), [s + '.mtl']: mtl, [s + '.png']: toBytes(url) }));
  if (kind === 'zip') download(s + '.zip', C.zip({
    [s + '.png']: toBytes(url), [s + '.bbmodel']: C.bbmodel(m, a, url), [`bedrock/${s}.geo.json`]: C.bedrock(m, a), [`bedrock/${s}.animation.json`]: C.animation(m),
    [`java/assets/minecraft/models/item/${s}.json`]: java.json, ...javaTex('java/' + tdir), [`obj/${s}.obj`]: C.obj(m, a), [`obj/${s}.mtl`]: mtl, [`obj/${s}.png`]: toBytes(url), [s + '_projeto.json']: projectText(),
  }));
  if ((kind === 'java' || kind === 'zip') && java.warnings.length) alert('Exportado. Ajustes feitos no modelo Java:\n\n' + java.warnings.slice(0, 15).join('\n') + (java.warnings.length > 15 ? `\n... e mais ${java.warnings.length - 15}` : ''));
}));

// textura de capa vanilla/OptiFine: capa em (0,0) 10x16x1, elytra em (22,0) 10x20x2
function vanillaCape(k) {
  const c = document.createElement('canvas'); c.width = 64 * k; c.height = 32 * k;
  const x = c.getContext('2d'); x.scale(k, k);
  x.imageSmoothingEnabled = k < 8;
  const put = (sx, sy, sw, sh, dx, dy, dw, dh) => x.drawImage(cape, sx, sy, sw, sh, dx, dy, dw, dh);
  put(0, 0, 160, 256, 1, 1, 10, 16); put(0, 0, 160, 256, 12, 1, 10, 16);
  put(0, 0, 16, 256, 0, 1, 1, 16); put(144, 0, 16, 256, 11, 1, 1, 16);
  put(0, 0, 160, 16, 1, 0, 10, 1); put(0, 240, 160, 16, 11, 0, 10, 1);
  put(0, 0, 160, 256, 24, 2, 10, 20); put(0, 0, 160, 256, 36, 2, 10, 20);
  put(0, 0, 16, 256, 22, 2, 2, 20); put(144, 0, 16, 256, 34, 2, 2, 20);
  put(0, 0, 160, 16, 24, 0, 10, 2); put(0, 240, 160, 16, 34, 0, 10, 2);
  return c;
}
$('expAnim').onclick = () => {
  const type = model.capeFx || 'none';
  if (type === 'none') return say('Escolha uma animação em "5. Animação da capa".');
  const k = +$('hd').value, out = document.createElement('canvas'), base = cx.getImageData(0, 0, 160, 256);
  out.width = 64 * k; out.height = 32 * k * C.FRAMES;
  for (let i = 0; i < C.FRAMES; i++) {
    cx.putImageData(new ImageData(C.effect(base.data, 160, 256, type, i / C.FRAMES), 160, 256), 0, 0);
    out.getContext('2d').drawImage(vanillaCape(k), 0, i * 32 * k);
  }
  cx.putImageData(base, 0, 0);
  download(C.slug(model.name) + '_animada.png', toBytes(out.toDataURL()), 'image/png');
};
$('expYin').onclick = () => download(C.slug(model.name) + '_yin.png', toBytes(cape.toDataURL()), 'image/png');
$('expVan').onclick = () => download(C.slug(model.name) + '_optifine.png', toBytes(vanillaCape(+$('hd').value).toDataURL()), 'image/png');

// ---------- 3D (WebGL puro) ----------
const glc = $('gl'), gl = glc.getContext('webgl', { preserveDrawingBuffer: true });
const prog = gl.createProgram();
for (const [type, src] of [
  [gl.VERTEX_SHADER, 'attribute vec3 p;attribute vec2 t;attribute float s;uniform mat4 m;varying vec2 v;varying float l;varying vec2 q;void main(){gl_Position=m*vec4(p,1.);v=t;l=s;q=p.xz;}'],
  [gl.FRAGMENT_SHADER, 'precision mediump float;uniform sampler2D u;uniform float o;uniform float env;uniform vec3 tint;uniform vec3 fog;varying vec2 v;varying float l;varying vec2 q;void main(){vec4 c=texture2D(u,v);if(c.a<.02)discard;vec3 r=c.rgb*l;if(env>.5){bool e=l>5.;r=e?c.rgb*1.12:r*tint;r=mix(r,fog,smoothstep(190.,350.,length(q))*(e?.5:1.));}gl_FragColor=vec4(r,c.a*o);}'],
]) { const sh = gl.createShader(type); gl.shaderSource(sh, src); gl.compileShader(sh); gl.attachShader(prog, sh); }
gl.linkProgram(prog); gl.useProgram(prog);
const liveBuffer = gl.createBuffer();
function bind(buffer) {
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  [['p', 3, 0], ['t', 2, 12], ['s', 1, 20]].forEach(([n, size, off]) => { const a = gl.getAttribLocation(prog, n); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, size, gl.FLOAT, false, 24, off); });
}
bind(liveBuffer);
const uni = n => gl.getUniformLocation(prog, n);
gl.enable(gl.DEPTH_TEST);
gl.enable(gl.BLEND);
gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

function upload(t, src, w, h) {
  gl.bindTexture(gl.TEXTURE_2D, t);
  if (w) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(src.buffer));
  else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
}
const solid = rgb => { const t = gl.createTexture(); upload(t, new Uint8Array([...rgb, 255]), 1, 1); return t; };
const tex = { blocks: null, atlas: gl.createTexture(), skin: gl.createTexture(), cape: gl.createTexture(), line: solid([255, 255, 255]), ink: solid([12, 12, 20]) };
upload(tex.skin, skin);
tex.blocks = gl.createTexture();
upload(tex.blocks, Scenery.atlas());
tex.shadow = gl.createTexture();
upload(tex.shadow, (() => {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d'), g = x.createRadialGradient(128, 128, 0, 128, 128, 70);
  g.addColorStop(0, '#000000aa'); g.addColorStop(1, '#00000000'); x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  return c;
})());
tex.floor = gl.createTexture();
upload(tex.floor, (() => { // palco: brilho, aneis e sombra sob o boneco
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const x = c.getContext('2d'), disc = (r, stops) => { const g = x.createRadialGradient(256, 256, 0, 256, 256, r); stops.forEach(([o, col]) => g.addColorStop(o, col)); x.fillStyle = g; x.beginPath(); x.arc(256, 256, r, 0, 7); x.fill(); };
  disc(256, [[0, '#8b7bff66'], [0.65, '#4c55b044'], [1, '#4cd3f000']]);
  for (const [r, col, w] of [[190, '#8b7bffcc', 4], [178, '#4cd3f066', 2], [120, '#ffffff22', 2]]) { x.strokeStyle = col; x.lineWidth = w; x.beginPath(); x.arc(256, 256, r, 0, 7); x.stroke(); }
  disc(90, [[0, '#000000bb'], [1, '#00000000']]);
  return c;
})());

// ponto do cubo -> 6 vertices com uv
// luz calculada pela direcao de cada face
function light([a, b, c]) {
  const u = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], v = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], len = Math.hypot(...n) || 1;
  return 0.62 + 0.42 * Math.max(0, dot(n, [0.35, 0.8, -0.48]) / len) + 0.22 * Math.max(0, dot(n, [-0.3, 0.3, 0.9]) / len);
}
function quad(out, pts, uv, shade = light(pts)) { for (const i of [0, 1, 2, 0, 2, 3]) out.push(...pts[i], ...uv[i], shade); }
const rectUV = ([x, y, w, h], W, H) => [[x / W, y / H], [(x + w) / W, y / H], [(x + w) / W, (y + h) / H], [x / W, (y + h) / H]];

const BODY = [ // from, size, uv da skin, uv da 2a camada
  [[-4, 24, -4], [8, 8, 8], [0, 0], [32, 0]], [[-4, 12, -2], [8, 12, 4], [16, 16], [16, 32]],
  [[4, 12, -2], [4, 12, 4], [40, 16], [40, 32]], [[-8, 12, -2], [4, 12, 4], [32, 48], [48, 48]],
  [[0, 0, -2], [4, 12, 4], [0, 16], [0, 32]], [[-4, 0, -2], [4, 12, 4], [16, 48], [0, 48]],
];
function skinRect(f, [u, v], [w, h, d]) {
  return { up: [u + d, v, w, d], down: [u + d + w, v, w, d], east: [u, v + d, d, h], north: [u + d, v + d, w, h], west: [u + d + w, v + d, d, h], south: [u + 2 * d + w, v + d, w, h] }[f];
}

let picks = [], walking = false, lastStep = -1, body = 'solid', edges = false, turntable = false, lastMs = 0;
$('walkBtn').onclick = e => { walking = !walking; e.target.classList.toggle('on', walking); };
all('[data-view]').forEach(b => (b.onclick = () => { cam.yaw = +b.dataset.view; cam.pitch = 0.1; }));
const SWING = { rightArm: 1, leftArm: -1, rightLeg: -1, leftLeg: 1 };
const walk = (p, part, t) => (walking && SWING[part] ? C.rotate(p, [SWING[part] * 35 * Math.sin(t * 5), 0, 0], C.PARTS[part]) : p);
function scene(t) {
  const groups = [], group = tx => { const g = { tx, v: [] }; groups.push(g); return g.v; };
  picks = [];
  if (body === 'solid') quad(group(scene_.name.startsWith('Estúdio') ? tex.floor : tex.shadow), [[-22, 0.12, 22], [22, 0.12, 22], [22, 0.12, -22], [-22, 0.12, -22]], [[0, 0], [1, 0], [1, 1], [0, 1]], 1);
  const out = group(tex.skin);
  if (body === 'ghost') Object.assign(groups[groups.length - 1], { alpha: 0.2, last: true });
  for (const [i, [from, size, uv, over]] of (body === 'none' ? [] : BODY).entries()) {
    const part = Object.keys(C.PARTS)[i], move = p => walk(p, part, t);
    const to = from.map((v, i) => v + size[i]);
    for (const f of C.FACES) quad(out, C.corners(from, to, f).map(move), rectUV(skinRect(f, uv, size), 64, 64));
    for (const f of C.FACES) quad(out, C.corners(from.map(v => v - 0.25), to.map(v => v + 0.25), f).map(move), rectUV(skinRect(f, over, size), 64, 64));
  }
  if (tab === 'cape') {
    const capeOut = group(tex.cape), a = [-5, 8, 2], b = [5, 24, 3], swing = 8 + (animate ? Math.sin(t * 2) * 6 + 6 : 0);
    for (const f of C.FACES) {
      const pts = C.corners(a, b, f).map(p => C.rotate(p, [-swing, 0, 0], [0, 24, 2]));
      const r = f === 'south' || f === 'north' ? [0, 0, 160, 256] : f === 'east' ? [144, 0, 16, 256] : f === 'west' ? [0, 0, 16, 256] : f === 'up' ? [0, 0, 160, 16] : [0, 240, 160, 16];
      quad(capeOut, pts, rectUV(r, 160, 256));
    }
  } else if (atlas) {
    const cubes = group(tex.atlas);
    for (const c of model.cubes) {
      if (c.hidden) continue;
      for (const f of C.FACES) {
        const pts = C.corners(c.from, C.to(c), f).map(p => walk(C.world(c, p, t), c.part, t)), uv = rectUV(atlas.uv[c.id][f], atlas.W, atlas.H);
        quad(cubes, pts, uv);
        picks.push({ c, f, pts });
      }
    }
  }
  if (edges && tab === 'model') {
    const out = group(tex.ink); groups[groups.length - 1].lines = true;
    for (const { pts } of picks) for (const i of [0, 1, 1, 2, 2, 3, 3, 0]) out.push(...pts[i], 0, 0, 1);
  }
  const s = selected();
  if (s && !s.hidden && tab === 'model' && !turntable && !shooting) {
    const out = group(tex.line); Object.assign(groups[groups.length - 1], { lines: true, xray: true });
    for (const f of C.FACES) { const p = C.corners(s.from, C.to(s), f).map(p => walk(C.world(s, p, t), s.part, t)); for (const i of [0, 1, 1, 2, 2, 3, 3, 0]) out.push(...p[i], 0, 0, 1); }
    const [x, y, z] = s.pivot;
    for (const p of [[x - 1, y, z], [x + 1, y, z], [x, y - 1, z], [x, y + 1, z], [x, y, z - 1], [x, y, z + 1]]) out.push(...p, 0, 0, 1);
  }
  return groups;
}

function focus(cubes) {
  if (!cubes.length) return say('Não há peças para focar.');
  const pts = cubes.flatMap(c => C.FACES.flatMap(f => C.corners(c.from, C.to(c), f).map(p => C.rotate(p, c.rot, c.pivot))));
  const mid = [0, 1, 2].map(i => (Math.min(...pts.map(p => p[i])) + Math.max(...pts.map(p => p[i]))) / 2);
  const radius = Math.max(...pts.map(p => Math.hypot(p[0] - mid[0], p[1] - mid[1], p[2] - mid[2])));
  [cam.x, cam.y, cam.z] = mid;
  cam.dist = Math.max(14, Math.min(200, radius * 3.4 / Math.min(1, glc.clientWidth / glc.clientHeight)));
}
const fullBody = () => Object.assign(cam, { x: 0, y: 18, z: 0, dist: 92 });
all('[data-body]').forEach(b => (b.onclick = () => {
  body = b.dataset.body;
  all('[data-body]').forEach(o => o.classList.toggle('on', o === b));
  if (body === 'none' && tab === 'model' && model.cubes.length) focus(model.cubes); else if (body !== 'none') fullBody();
}));
$('focusBtn').onclick = () => focus(targets().length ? targets() : model.cubes.filter(c => !c.hidden));
$('resetBtn').onclick = fullBody;
$('spinBtn').onclick = e => { turntable = !turntable; e.currentTarget.classList.toggle('on', turntable); };
$('edgeBtn').onclick = e => { edges = !edges; e.currentTarget.classList.toggle('on', edges); };
const SCENES = Scenery.SCENES, built = new Map();
let scene_ = SCENES[0], shooting = false, env = null, worldTex = null;
const rgb = hex => C.hex(hex).map(v => v / 255);
// monta o mundo uma vez so: malha na placa de video e ceu como textura
function prepare(item) {
  if (!item.sky) return null;
  if (!built.has(item.name)) {
    const { vertices, lights } = Scenery.build(item), buffer = gl.createBuffer(), sky = gl.createTexture();
    bind(buffer); gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW); bind(liveBuffer);
    const c = document.createElement('canvas'); c.width = Scenery.W; c.height = Scenery.H;
    Scenery.sky(c.getContext('2d'), item);
    upload(sky, c);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    built.set(item.name, { buffer, count: vertices.length / 6, lights, sky, place: item });
  }
  return built.get(item.name);
}
const cssOf = colors => (colors ? `radial-gradient(ellipse at 50% 42%, ${colors[0]} 0%, ${colors[1]} 100%)` : '');
function setScene(item) {
  scene_ = item;
  env = prepare(item);
  $('view').className = item.sky || item.css ? '' : 'checker';
  $('view').style.backgroundImage = cssOf(item.css);
  all('#scenes button').forEach(b => b.classList.toggle('on', b.dataset.scene === item.name));
  localStorage.setItem('estudio_cenario', item.name);
}
// miniaturas: fotos reais de cada mundo, tiradas na primeira vez que o menu abre
function thumbnails() {
  if (thumbnails.done) return;
  thumbnails.done = true;
  const keep = { env, cam: { ...cam } };
  all('#scenes canvas').forEach((mini, i) => {
    const item = SCENES[i], x = mini.getContext('2d');
    if (item.sky) {
      env = prepare(item);
      Object.assign(cam, { yaw: 0.6, pitch: 0.3, dist: 290, x: 0, y: 30, z: 0 });
      gl.viewport(0, 0, glc.width, glc.height); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      drawWorld(glc.width / glc.height);
      drawEffects(1);
      const k = Math.max(160 / glc.width, 100 / glc.height);
      x.drawImage(glc, (160 - glc.width * k) / 2, (100 - glc.height * k) / 2, glc.width * k, glc.height * k);
    } else if (item.css) { x.fillStyle = item.css[0]; x.fillRect(0, 0, 160, 100); }
  });
  env = keep.env; Object.assign(cam, keep.cam); draw(lastMs);
}
$('scenes').replaceChildren(...SCENES.map(item => {
  const mini = document.createElement('canvas'); mini.width = 160; mini.height = 100;
  const b = button(item.name, () => { setScene(item); $('sceneMenu').open = false; }, mini);
  b.dataset.scene = item.name;
  return b;
}));
$('sceneMenu').ontoggle = () => { if ($('sceneMenu').open) thumbnails(); };
addEventListener('pointerdown', e => { if (!$('sceneMenu').contains(e.target)) $('sceneMenu').open = false; });
$('keep').onclick = () => {
  const list = targets(), name = prompt('Nome deste cosmético na coleção:', model.name);
  if (!name || !list.length) return;
  try {
    localStorage.setItem('estudio_meus', JSON.stringify([...mine(), { name: name.slice(0, 40), data: C.serialize({ res: model.res, cubes: list }) }]));
    say('Salvo em Meus.'); if (showCategory.last === 'Meus') showCategory('Meus');
  } catch { say('Sem espaço no navegador. Remova itens antigos de Meus.'); }
};

// ---------- central de ajuda ----------
for (const [, name, selector, text] of HELP) if (selector && !['#gl', '#cats', '#viewbar', '.pad'].includes(selector)) document.querySelectorAll(selector).forEach(el => (el.title = `${name}: ${text}`));
function renderHelp() {
  const q = $('search').value.trim().toLowerCase(), out = [];
  let section = '';
  for (const [sec, name, selector, text] of HELP) {
    if (q && !`${sec} ${name} ${text}`.toLowerCase().includes(q)) continue;
    if (sec !== section) { const t = document.createElement('h3'); t.textContent = section = sec; out.push(t); }
    const row = document.createElement('div'), p = document.createElement('p'), b = document.createElement('b');
    row.className = 'entry'; b.textContent = name; p.append(b, text); row.append(p);
    if (selector) row.append(button('Mostrar', () => locate(sec, selector)));
    out.push(row);
  }
  $('helpList').replaceChildren(...out);
}
// abre a aba certa e pisca o controle
function locate(section, selector) {
  $('manual').close();
  setTab(section === 'Capas' ? 'cape' : 'model');
  const pane = { Ajustar: 'adjust', Pintar: 'paint', Animar: 'anim' }[section];
  if (pane) setPane(pane);
  if (selector === '#voxBtn' || selector === '#bbBtn') showCategory('Formas');
  const el = document.querySelector(selector);
  for (let d = el.closest('details'); d; d = d.parentElement.closest('details')) d.open = true;
  if (!el.getClientRects().length) return say('Selecione uma peça para ver este controle.');
  el.scrollIntoView({ block: 'nearest' });
  el.classList.add('flash');
  setTimeout(() => el.classList.remove('flash'), 2500);
}
$('manualBtn').onclick = () => { $('search').value = ''; renderHelp(); $('manual').showModal(); };
$('search').oninput = renderHelp;
addEventListener('keydown', e => {
  if (e.key === 'F1') { e.preventDefault(); $('manualBtn').click(); }
  else if (e.key.toLowerCase() === 'f' && !e.ctrlKey && !/INPUT|SELECT/.test(e.target.tagName) && !document.querySelector('dialog[open]')) $('focusBtn').click();
});

// camera: orbita em torno de (0, cam.y, 0). yaw 0 = de frente (lado -Z)
function basis() {
  const cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw), cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
  const back = [sy * cp, sp, -cy * cp], right = [-cy, 0, -sy], up = [-sy * sp, cp, cy * sp];
  return { back, right, up, eye: [cam.x + back[0] * cam.dist, cam.y + back[1] * cam.dist, cam.z + back[2] * cam.dist] };
}
const FOV = Math.tan(0.4);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function matrix(aspect) {
  const { back: z, right: x, up: y, eye } = basis(), near = 1, far = 900, f = 1 / FOV;
  const a = (far + near) / (near - far), b = 2 * far * near / (near - far);
  const view = [[...x, -dot(x, eye)], [...y, -dot(y, eye)], [...z, -dot(z, eye)]];
  const rows = [view[0].map(v => v * f / aspect), view[1].map(v => v * f), view[2].map((v, i) => v * a + (i === 3 ? b : 0)), view[2].map(v => -v)];
  return new Float32Array([0, 1, 2, 3].flatMap(col => rows.map(r => r[col])));
}

function send(vertices, texture, lines) {
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertices), gl.STREAM_DRAW);
  gl.drawArrays(lines ? gl.LINES : gl.TRIANGLES, 0, vertices.length / 6);
}
function drawWorld(aspect) {
  if (!env) return;
  const { place } = env;
  // ceu: retangulo na tela inteira que acompanha a camera
  gl.uniform1f(uni('o'), 1); gl.uniform1f(uni('env'), 0);
  gl.disable(gl.DEPTH_TEST);
  gl.uniformMatrix4fv(uni('m'), false, new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]));
  const horizon = Math.tan(cam.pitch) / FOV, u = cam.yaw / (Math.PI * 2), du = 0.09 * aspect;
  const v = y => Scenery.HZ / Scenery.H - (y - horizon) * 0.27, out = [];
  quad(out, [[-1, 1, 0], [1, 1, 0], [1, -1, 0], [-1, -1, 0]], [[u - du, v(1)], [u + du, v(1)], [u + du, v(-1)], [u - du, v(-1)]], 1);
  send(out, env.sky);
  gl.enable(gl.DEPTH_TEST);
  gl.uniformMatrix4fv(uni('m'), false, matrix(aspect));
  gl.uniform1f(uni('env'), 1);
  gl.uniform3fv(uni('tint'), place.tint); gl.uniform3fv(uni('fog'), rgb(place.sky.fog));
  bind(env.buffer); gl.bindTexture(gl.TEXTURE_2D, tex.blocks); gl.drawArrays(gl.TRIANGLES, 0, env.count); bind(liveBuffer);
  gl.uniform1f(uni('env'), 0);
}
// halos de luz e particulas, sempre de frente para a camera
function drawEffects(t) {
  if (!env) return;
  const { right, up, back, eye } = basis(), board = (out, p, size, uv) => quad(out, [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([a, b]) => p.map((v, i) => v + (right[i] * a + up[i] * b) * size)), uv, 1);
  gl.depthMask(false);
  const add = () => gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  add();
  gl.uniform1f(uni('o'), 0.55);
  for (const light of env.lights) {
    const out = [];
    board(out, light.p, light.size * (1 + 0.05 * Math.sin(t * 3 + light.p[0])), [[0, 0], [1, 0], [1, 1], [0, 1]]);
    send(out, glowTexture(light.color));
  }
  const fx = env.place.particles;
  if (fx && fx.n) {
    if (!fx.glow) gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniform1f(uni('o'), 0.9);
    const out = [], uv = Scenery.uvOf(fx.tile), hash = n => { const v = Math.sin(n * 91.7) * 4375.85; return v - Math.floor(v); };
    for (let i = 0; i < fx.n; i++) {
      const y = ((hash(i) * 140 - t * fx.fall * (0.6 + hash(i + 7))) % 140 + 140) % 140;
      const x = (hash(i + 1) - 0.5) * 300 + Math.sin(t * 0.7 + i) * fx.drift, z = (hash(i + 2) - 0.5) * 300 + Math.cos(t * 0.5 + i * 2) * fx.drift;
      // colada na camera, uma particula cobriria a tela
      if (Math.hypot(x, z) > 22 && dot([eye[0] - x, eye[1] - y, eye[2] - z], back) > 70) board(out, [x, y, z], fx.size, uv);
    }
    send(out, tex.blocks);
  }
  gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.depthMask(true); gl.uniform1f(uni('o'), 1);
}
const glows = new Map();
function glowTexture(color) {
  if (!glows.has(color)) {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, color + 'cc'); g.addColorStop(0.35, color + '55'); g.addColorStop(1, color + '00');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    const t = gl.createTexture(); upload(t, c);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    glows.set(color, t);
  }
  return glows.get(color);
}
function frame(ms) {
  requestAnimationFrame(frame);
  draw(ms);
}
function draw(ms) {
  const t = animate ? ms / 1000 : 0, dpr = shooting ? 2 : Math.min(2, devicePixelRatio || 1), w = Math.round(glc.clientWidth * dpr), h = Math.round(glc.clientHeight * dpr);
  if (glc.width !== w || glc.height !== h) { glc.width = w; glc.height = h; }
  if (dirty) {
    atlas = model.cubes.length ? C.pack(model.cubes) : null;
    if (atlas && atlas.W > gl.getParameter(gl.MAX_TEXTURE_SIZE)) { say('Textura grande demais: reduza a resolução.'); atlas = null; }
    if (atlas) upload(tex.atlas, atlas.data, atlas.W, atlas.H);
    dirty = false;
  }
  // efeitos de cor: 20 quadros em um ciclo de 2 s
  const step = Math.floor(t * 10) % C.FRAMES, tick = step !== lastStep;
  lastStep = step;
  if (tick && atlas && C.hasFx(model.cubes)) upload(tex.atlas, C.pack(model.cubes, step / C.FRAMES).data, atlas.W, atlas.H);
  const capeFx = model.capeFx || 'none';
  if (capeDirty || (tick && capeFx !== 'none')) {
    if (capeFx === 'none') upload(tex.cape, cape);
    else upload(tex.cape, C.effect(cx.getImageData(0, 0, 160, 256).data, 160, 256, capeFx, step / C.FRAMES), 160, 256);
    capeDirty = false;
  }
  gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  // nos mundos a camera nao entra no chao
  if (env && !env.place.open) cam.pitch = Math.max(cam.pitch, Math.asin(Math.max(-1, Math.min(1, (6 - cam.y) / cam.dist))));
  drawWorld(w / h || 1);
  gl.uniform1f(uni('env'), 0);
  gl.uniformMatrix4fv(uni('m'), false, matrix(w / h || 1));
  if (turntable && !drag) cam.yaw += Math.min(0.05, (ms - lastMs) / 2500);
  lastMs = ms;
  gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1, 1); // para os contornos nao sumirem nas faces
  for (const g of scene(t).sort((a, b) => !!a.last - !!b.last)) {
    gl.uniform1f(gl.getUniformLocation(prog, 'o'), g.alpha || 1);
    gl.depthMask(!g.last);
    gl.bindTexture(gl.TEXTURE_2D, g.tx);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(g.v), gl.STREAM_DRAW);
    if (g.xray) gl.disable(gl.DEPTH_TEST);
    gl.drawArrays(g.lines ? gl.LINES : gl.TRIANGLES, 0, g.v.length / 6);
    gl.enable(gl.DEPTH_TEST);
  }
  gl.depthMask(true);
  drawEffects(t);
}

// raio da camera contra os triangulos das faces
function pick(e) {
  const r = glc.getBoundingClientRect(), { back, right, up, eye } = basis();
  const nx = ((e.clientX - r.left) / r.width * 2 - 1) * FOV * r.width / r.height, ny = (1 - (e.clientY - r.top) / r.height * 2) * FOV;
  const dir = [0, 1, 2].map(i => right[i] * nx + up[i] * ny - back[i]);
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  let best = null;
  for (const q of picks) {
    if (q.c.locked) continue;
    for (const [i, j, k, uv] of [[0, 1, 2, (a, b) => [a + b, b]], [0, 2, 3, (a, b) => [a, a + b]]]) {
      const e1 = sub(q.pts[j], q.pts[i]), e2 = sub(q.pts[k], q.pts[i]), p = cross(dir, e2), det = dot(e1, p);
      if (Math.abs(det) < 1e-8) continue;
      const s = sub(eye, q.pts[i]), a = dot(s, p) / det, s2 = cross(s, e1), b = dot(dir, s2) / det, d = dot(e2, s2) / det;
      if (a >= 0 && b >= 0 && a + b <= 1 && d > 0 && (!best || d < best.d)) {
        const [u, v] = uv(a, b), f = q.c.faces[q.f];
        // face transparente deixa o clique passar, menos quando se quer selecionar
        if (tool !== 'select' && tool !== 'pencil' && tool !== 'fill' && !f.d[(clamp(v * f.h, f.h) * f.w + clamp(u * f.w, f.w)) * 4 + 3]) continue;
        best = { d, c: q.c, f: q.f, x: clamp(u * f.w, f.w), y: clamp(v * f.h, f.h) };
      }
    }
  }
  return best;
}

let drag = null;
glc.onpointerdown = e => {
  glc.setPointerCapture(e.pointerId);
  const hit = e.button === 0 && tab === 'model' ? pick(e) : null;
  if (hit) {
    sel = hit.c.id; face = hit.f; ui();
    if (tool === 'move') { checkpoint(); drag = { move: targets().map(c => ({ c, from: [...c.from], pivot: [...c.pivot] })), x: e.clientX, y: e.clientY }; return; }
    if (tool !== 'select') { if (tool !== 'pick') checkpoint(); paintFace(hit.c, hit.f, hit.x, hit.y); drag = { paint: true }; return; }
  }
  drag = { x: e.clientX, y: e.clientY };
};
glc.onpointermove = e => {
  if (!drag) return;
  if (drag.move) { // move no plano da tela, em passos de 0.25
    const { right, up } = basis(), k = 2 * FOV * cam.dist / glc.clientHeight, dx = (e.clientX - drag.x) * k, dy = (drag.y - e.clientY) * k;
    const delta = [0, 1, 2].map(i => Math.round((right[i] * dx + up[i] * dy) * 4) / 4);
    for (const { c, from, pivot } of drag.move) { c.from = from.map((v, i) => v + delta[i]); c.pivot = pivot.map((v, i) => v + delta[i]); }
    return;
  }
  if (drag.paint) { const h = pick(e); if (h && tool !== 'fill') { if (h.c.id !== sel || h.f !== face) { sel = h.c.id; face = h.f; ui(); } paintFace(h.c, h.f, h.x, h.y); } return; }
  cam.yaw += (e.clientX - drag.x) * 0.01;
  cam.pitch = Math.max(-1.5, Math.min(1.5, cam.pitch + (e.clientY - drag.y) * 0.01));
  drag = { x: e.clientX, y: e.clientY };
};
glc.onpointerup = glc.onpointercancel = () => { if (drag?.move) { ui(); autosave(); } drag = null; };
glc.oncontextmenu = e => e.preventDefault();
glc.onwheel = e => { e.preventDefault(); cam.dist = Math.max(20, Math.min(200, cam.dist * (e.deltaY > 0 ? 1.1 : 0.9))); };
$('shotBtn').onclick = () => { // em dobro de resolucao, sem a selecao e com o cenario
  shooting = true; draw(lastMs);
  const out = document.createElement('canvas'), x = out.getContext('2d');
  out.width = glc.width; out.height = glc.height;
  if (scene_.css) {
    const g = x.createRadialGradient(out.width / 2, out.height * 0.42, 0, out.width / 2, out.height * 0.42, Math.max(out.width, out.height) * 0.7);
    g.addColorStop(0, scene_.css[0]); g.addColorStop(1, scene_.css[1]); x.fillStyle = g; x.fillRect(0, 0, out.width, out.height);
  }
  x.drawImage(glc, 0, 0);
  shooting = false; draw(lastMs);
  download(C.slug(model.name) + '_foto.png', toBytes(out.toDataURL()), 'image/png');
};

// ---------- inicio ----------
fillCape(false); ARTS['Yin-Yang']($('bg1').value, '#f2f3f7');
(async () => {
  let saved = null;
  try { saved = localStorage.getItem('estudio'); if (saved) await loadProject(saved); }
  catch { if (saved) localStorage.setItem('estudio_recuperar', saved); saved = null; }
  if (!saved) { model.cubes = newGroup(C.TEMPLATES['Asas de anjo']().map(c => Object.assign(c, { layer: 'Asas de anjo' }))); sel = model.cubes[0].id; changed(); }
  cam.yaw = 2.6; hint();
  setScene(SCENES.find(i => i.name === localStorage.getItem('estudio_cenario')) || SCENES[0]);
  requestAnimationFrame(frame);
  if (!localStorage.getItem('estudio_inicio')) { localStorage.setItem('estudio_inicio', '1'); $('help').showModal(); }
})();
