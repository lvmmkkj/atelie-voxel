
let vertexKey = '';
function vertexHandles() {
  const layer = document.getElementById('overlay'), list = mode === 'edit' && tool === 'vertex' ? editable() : [], c = list.length === 1 ? list[0] : null;
  const key = c ? c.id : '';
  let group = document.getElementById('verts');
  if (!group || group.parentNode !== layer || key !== vertexKey) {
    group?.remove(); vertexKey = key;
    group = svg('g', { id: 'verts' }); layer.append(group);
    if (c) for (let i = 0; i < 8; i++) { const dot = svg('circle', { r: 6, fill: '#ffd25e', stroke: '#000', 'stroke-width': 1 }); dot.onpointerdown = e => dragVertex(e, i); group.append(dot); }
  }
  if (!c) return;
  const mx = C.matrixOf(model, c);
  [...group.children].forEach((dot, i) => {
    const p = [0, 1, 2].map(k => c.from[k] + (i >> k & 1) * c.size[k] + (c.verts?.[i][k] || 0)), s = V.project(C.apply(mx, p));
    dot.setAttribute('cx', s[0]); dot.setAttribute('cy', s[1]);
  });
}
function dragVertex(e, i) {
  e.preventDefault(); e.stopPropagation();
  const c = editable()[0]; if (!c) return;
  checkpoint();
  c.verts ||= Array.from({ length: 8 }, () => [0, 0, 0]);
  const start = [...c.verts[i]], x = e.clientX, y = e.clientY;
  V.mainPane();
  const { right, up } = V.basis(), k = 2 * V.FOV * V.cam.dist / (V.canvas.clientHeight * (V.opts.split ? 0.5 : 1));
  const move = ev => {
    const dx = ev.clientX - x, dy = ev.clientY - y, step = ev.shiftKey ? 0.1 : grid();
    c.verts[i] = start.map((v, n) => v + Math.round((right[n] * dx - up[n] * dy) * k / step) * step);
  };
  addEventListener('pointermove', move);
  addEventListener('pointerup', () => { removeEventListener('pointermove', move); syncTwins(); refresh(); }, { once: true });
}
function resetVerts() { change(() => editable().forEach(c => delete c.verts)); }

let uvFace = null;
function uvEdit(e) {
  const canvas = document.getElementById('uv'), at = ev => { const r = canvas.getBoundingClientRect(); return [Math.round((ev.clientX - r.left) / r.width * model.tex.w), Math.round((ev.clientY - r.top) / r.height * model.tex.h)]; };
  const [x, y] = at(e), inside = c => C.FACES.find(f => { const [a, b, w, h] = c.uv[f]; return x >= a && y >= b && x <= a + w && y <= b + h; });
  const c = [...selected(), ...model.cubes].find(o => inside(o) && !C.lockedIn(model, o));
  if (!c) return;
  const f = inside(c), start = [...c.uv[f]], near = model.tex.w / canvas.clientWidth * 10;
  const resize = Math.abs(x - start[0] - start[2]) <= near && Math.abs(y - start[1] - start[3]) <= near;
  checkpoint(); uvFace = { id: c.id, f }; sel = new Set([c.id]); selGroup = null; refresh();
  const move = ev => {
    const [nx, ny] = at(ev), dx = nx - x, dy = ny - y;
    if (!dx && !dy && !model.uvManual) return;
    model.uvManual = true;
    const cube = model.cubes.find(o => o.id === c.id), [a, b, w, h] = start;
    cube.uv[f] = resize ? [a, b, C.clamp(w + dx, 1, model.tex.w - a), C.clamp(h + dy, 1, model.tex.h - b)] : [C.clamp(a + dx, 0, model.tex.w - w), C.clamp(b + dy, 0, model.tex.h - h), w, h];
    V.touch(); drawUV();
  };
  addEventListener('pointermove', move);
  addEventListener('pointerup', () => { removeEventListener('pointermove', move); autosave(); }, { once: true });
}
function autoUV() { change(() => { model.uvManual = false; model.repack = true; }); V.touch(); say('Textura reorganizada automaticamente.'); }

function addTexture() {
  change(() => {
    model.alts ||= [];
    model.alts.push({ name: model.texName || 'original', d: model.tex.d.slice() });
    model.texName = 'variação ' + (model.alts.length + 1);
  });
  say(`Editando “${model.texName}”. A anterior foi guardada.`);
}
function nextTexture() {
  if (!model.alts?.length) return say('Só há uma textura. Use “Nova textura alternativa”.');
  change(() => { const next = model.alts.shift(); model.alts.push({ name: model.texName || 'original', d: model.tex.d }); model.tex.d = next.d; model.texName = next.name; });
  V.touch(); say('Textura: ' + model.texName);
}
async function renameTexture() { const o = await form('Renomear textura', [['n', 'Nome', model.texName || 'original']]); if (o?.n) change(() => (model.texName = o.n.slice(0, 40))); }
function removeTexture() {
  if (!model.alts?.length) return say('A única textura não pode ser apagada.');
  change(() => { const next = model.alts.shift(); model.tex.d = next.d; model.texName = next.name; });
  V.touch();
}
function exportTextures() {
  const files = {}, mine = model.tex.d;
  for (const t of [{ name: model.texName || 'original', d: mine }, ...(model.alts || [])]) {
    model.tex.d = t.d;
    let file = C.slug(t.name); while (files[file + '.png']) file += '_2';
    files[file + '.png'] = bytes(pngURL());
  }
  model.tex.d = mine;
  download(C.slug(model.name) + '_texturas.zip', C.zip(files));
}

function leftTab(tab) {
  document.querySelectorAll('[data-left]').forEach(b => b.classList.toggle('on', b.dataset.left === tab));
  document.getElementById('paintPanel').hidden = tab !== 'tex'; document.getElementById('addPanel').hidden = tab !== 'models';
}
function textureList() {
  const row = (name, d, on, pick) => {
    const c = el('canvas', { width: model.tex.w, height: model.tex.h }); c.getContext('2d').putImageData(new ImageData(d.slice(), c.width, c.height), 0, 0);
    return el('div', { className: 'texrow' + (on ? ' on' : ''), onclick: pick || null, tabIndex: 0 }, c, el('div', {}, name + '.png', el('small', {}, `${model.tex.w} x ${model.tex.h}px`)));
  };
  document.getElementById('texList').replaceChildren(row(model.texName || 'original', model.tex.d, true), ...(model.alts || []).map((a, i) => row(a.name, a.d, false, () => useTexture(i))));
}
function useTexture(i) {
  change(() => { const next = model.alts[i]; model.alts[i] = { name: model.texName || 'original', d: model.tex.d }; model.tex.d = next.d; model.texName = next.name; });
  V.touch();
}

let hsv = [260, 0.62, 0.96];
const hsvHex = ([h, s, v]) => C.toHex([5, 3, 1].map(n => { const k = (n + h / 60) % 6; return Math.round(255 * v * (1 - s * Math.max(0, Math.min(k, 4 - k, 1)))); }));
function hexHsv(hex) {
  const [r, g, b] = C.hex(hex).map(x => x / 255), max = Math.max(r, g, b), d = max - Math.min(r, g, b);
  const h = !d ? hsv[0] : max === r ? (((g - b) / d) % 6 + 6) % 6 * 60 : max === g ? ((b - r) / d + 2) * 60 : ((r - g) / d + 4) * 60;
  return [h, max ? d / max : 0, max];
}
function syncPicker(force) {
  const input = document.getElementById('color');
  if (force) input.value = hsvHex(hsv); else if (hsvHex(hsv) !== input.value) hsv = hexHsv(input.value);
  const sv = document.getElementById('sv').getContext('2d'), hue = document.getElementById('hue').getContext('2d');
  sv.fillStyle = hsvHex([hsv[0], 1, 1]); sv.fillRect(0, 0, 256, 200);
  for (const [x1, y1, c0, c1] of [[256, 0, '#fff', '#fff0'], [0, 200, '#0000', '#000']]) { const g = sv.createLinearGradient(0, 0, x1, y1); g.addColorStop(0, c0); g.addColorStop(1, c1); sv.fillStyle = g; sv.fillRect(0, 0, 256, 200); }
  sv.strokeStyle = hsv[2] > 0.6 ? '#000' : '#fff'; sv.lineWidth = 2; sv.beginPath(); sv.arc(hsv[1] * 256, (1 - hsv[2]) * 200, 6, 0, 7); sv.stroke();
  const g = hue.createLinearGradient(0, 0, 0, 200); for (let i = 0; i <= 6; i++) g.addColorStop(i / 6, hsvHex([i * 60 % 360, 1, 1]));
  hue.fillStyle = g; hue.fillRect(0, 0, 20, 200); hue.fillStyle = '#fff'; hue.fillRect(0, hsv[0] / 360 * 200 - 2, 20, 4);
}
for (const id of ['sv', 'hue']) document.getElementById(id).onpointerdown = e => {
  const target = e.currentTarget, move = ev => {
    const r = target.getBoundingClientRect(), x = C.clamp((ev.clientX - r.left) / r.width, 0, 1), y = C.clamp((ev.clientY - r.top) / r.height, 0, 1);
    hsv = id === 'sv' ? [hsv[0], x, 1 - y] : [Math.min(359.9, y * 360), hsv[1], hsv[2]];
    syncPicker(true);
  };
  move(e); addEventListener('pointermove', move);
  addEventListener('pointerup', () => { removeEventListener('pointermove', move); remember(document.getElementById('color').value); }, { once: true });
};

let showCurves = false, channel = 'rot';
const AXES = ['#ff5d6c', '#5ff2c0', '#4d9bff'];
function curveData() {
  const canvas = document.getElementById('curves'), g = groupById(selGroup), a = anim(), keys = (g && a?.tracks[g.id]) || [];
  const max = Math.max(channel === 'rot' ? 45 : 4, ...keys.flatMap(k => k[channel].map(Math.abs))) * 1.15;
  const w = canvas.clientWidth, h = canvas.clientHeight, X = t => 10 + t / (a?.len || 1) * (w - 20), Y = v => h / 2 - v / max * (h / 2 - 8);
  return { canvas, g, a, keys, max, w, h, X, Y };
}
function curves() {
  const canvas = document.getElementById('curves'), on = showCurves && mode === 'anim';
  canvas.hidden = !on; document.getElementById('tracks').hidden = showCurves;
  if (!on) return;
  const { a, keys, max, w, h, X, Y } = curveData(), c = canvas.getContext('2d');
  canvas.width = w; canvas.height = h;
  c.font = '11px Segoe UI'; c.fillStyle = '#8e89a8'; c.strokeStyle = '#2d2940';
  c.beginPath(); c.moveTo(0, h / 2); c.lineTo(w, h / 2); c.stroke();
  c.fillText(`${channel === 'rot' ? 'Giro' : 'Posição'} (clique aqui para trocar) · vermelho X, verde Y, azul Z · ±${Math.round(max)}`, 8, 12);
  if (!keys.length) return c.fillText('Escolha um grupo com quadros-chave.', 8, 30);
  AXES.forEach((color, axis) => {
    c.strokeStyle = c.fillStyle = color; c.beginPath();
    for (let i = 0; i <= 120; i++) { const t = a.len * i / 120; c[i ? 'lineTo' : 'moveTo'](X(t), Y(C.sample(keys, t)[channel][axis])); }
    c.stroke();
    for (const k of keys) c.fillRect(X(k.t) - 4, Y(k[channel][axis]) - 4, 8, 8);
  });
  c.strokeStyle = '#ffffff66'; c.beginPath(); c.moveTo(X(C.animTime(a, time)), 16); c.lineTo(X(C.animTime(a, time)), h); c.stroke();
}
document.getElementById('curves').onpointerdown = e => {
  if (e.offsetY < 18) { channel = channel === 'rot' ? 'pos' : 'rot'; return curves(); }
  const { g, keys, max, h, w, X, Y, a } = curveData();
  let hit = null;
  for (const k of keys) k[channel].forEach((v, axis) => { const d = Math.hypot(X(k.t) - e.offsetX, Y(v) - e.offsetY); if (d < 12 && (!hit || d < hit.d)) hit = { d, t: k.t, axis }; });
  if (!hit) return;
  checkpoint();
  const rect = e.target.getBoundingClientRect(), id = g.id;
  const move = ev => {
    const key = anim().tracks[id].find(k => k.t === hit.t); if (!key) return;
    const v = (h / 2 - (ev.clientY - rect.top)) / (h / 2 - 8) * max;
    key[channel] = key[channel].map((x, i) => (i === hit.axis ? (channel === 'rot' ? Math.round(v) : Math.round(v * 4) / 4) : x));
    const t = +C.clamp((ev.clientX - rect.left - 10) / (w - 20) * a.len, 0, a.len).toFixed(2);
    if (!anim().tracks[id].some(k => k !== key && Math.abs(k.t - t) < 0.03)) { key.t = t; hit.t = t; anim().tracks[id].sort((x, y) => x.t - y.t); }
    curves();
  };
  addEventListener('pointermove', move);
  addEventListener('pointerup', () => { removeEventListener('pointermove', move); refresh(); }, { once: true });
};

const extensions = () => idb('readonly', s => s.get('extensoes')).then(v => v || []).catch(() => []);
function extensionApi(owner) {
  return Object.freeze({
    get model() { return model; }, core: C, shapes: Shapes, say, change, form,
    selection: () => editable(),
    action(label, fn) {
      const drop = [...document.querySelectorAll('#menus details')].find(d => d.firstChild.textContent === 'Extensões').lastChild;
      drop.append(btn(label, () => { drop.parentNode.open = false; try { fn(); } catch (e) { say(owner + ': ' + e.message); } }));
    },
  });
}
function runExtension({ name, code }) { try { new Function('atelie', code)(extensionApi(name)); } catch (e) { say(`Extensão “${name}” falhou: ${e.message}`); } }
async function startExtensions() { (await extensions()).forEach(runExtension); }
function loadExtension() {
  ask('.js', async f => {
    if (!confirm(`A extensão “${f.name}” vai rodar com acesso aos seus projetos neste programa. Só carregue arquivos em que você confia. Continuar?`)) return;
    const ext = { name: f.name, code: await f.text() }, list = (await extensions()).filter(x => x.name !== f.name);
    await idb('readwrite', s => s.put([...list, ext], 'extensoes'));
    runExtension(ext); say('Extensão carregada: ' + f.name);
  });
}
async function listExtensions() {
  const list = await extensions();
  info('Extensões', ...(list.length ? list.map(x => el('div', { className: 'field' }, el('span', {}, x.name), btn('Remover', async () => { await idb('readwrite', s => s.put(list.filter(y => y !== x), 'extensoes')); location.reload(); }))) : [el('p', {}, 'Nenhuma extensão. Exemplo de uma: atelie.action("Olá", () => atelie.say("oi"))')]));
}
