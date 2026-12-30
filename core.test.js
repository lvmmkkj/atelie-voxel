const assert = require('assert'), C = require('./core.js'), Models = require('./models.js');

let total = 0;
for (const [cat, list] of Object.entries(Models)) for (const [name, make] of Object.entries(list)) {
  const m = Object.assign(C.model(name), make());
  C.build(m);
  total += m.cubes.length;
  const back = C.parse(C.serialize(m));
  assert.strictEqual(back.cubes.length, m.cubes.length, name);
  assert.deepStrictEqual(back.tex.d, m.tex.d, name);
  for (const c of m.cubes) for (const f of C.FACES) { const [x, y, w, h] = c.uv[f]; assert.ok(x + w <= m.tex.w && y + h <= m.tex.h, name); }
  const geo = JSON.parse(C.bedrock(m))['minecraft:geometry'][0];
  assert.strictEqual(geo.bones.reduce((s, b) => s + b.cubes.length, 0), m.cubes.length, name);
  JSON.parse(C.animation(m)); JSON.parse(C.bbmodel(m, '')); JSON.parse(C.javaModel(m).json); assert.ok(C.obj(m).includes('\nf '), cat);
}

const m = C.model(); const a = C.cube(); m.cubes.push(a); C.build(m);
C.adjust(m.tex, a.uv.north, 'invert');
const pixel = c => [...m.tex.d.slice((c.uv.north[1] * m.tex.w + c.uv.north[0]) * 4).subarray(0, 4)];
const painted = pixel(a);
a.size = [400, 4, 4]; C.layout(m); assert.deepStrictEqual(pixel(a), painted);
const b = { ...structuredClone(a), id: C.uid() }; m.cubes.push(b); C.layout(m);
assert.notDeepStrictEqual(a.uv.north.slice(0, 2), b.uv.north.slice(0, 2));

const near = (p, q) => p.forEach((v, i) => assert.ok(Math.abs(v - q[i]) < 1e-6, p + ' != ' + q));
near(C.apply(C.pivotMatrix([0, 0, 0], [90, 0, 0]), [0, 1, 0]), [0, 0, 1]);
near(C.apply(C.pivotMatrix([0, 0, 0], [0, 0, 90]), [1, 0, 0]), [0, 1, 0]);
const pai = C.group({ rot: [0, 0, 90] }), filho = C.group({ parent: pai.id }), k = C.cube({ parent: filho.id, from: [0, 0, 0], size: [2, 2, 2] });
near(C.apply(C.matrixOf({ groups: [pai, filho] }, k), [1, 0, 0]), [0, 1, 0]);

const face = { w: 1, h: 1, d: Buffer.from([10, 20, 30, 255]).toString('base64') };
const old = C.parse(JSON.stringify({ name: 'velho', res: 2, cubes: [{ name: 'p', part: 'head', layer: 'Coroa', from: [0, 30, 0], size: [2, 2, 2], rot: [0, 0, 0], pivot: [0, 0, 0], color: '#ffffff', faces: { north: face } }] }));
assert.strictEqual(old.groups[0].name, 'Coroa');
assert.deepStrictEqual([...old.tex.d.slice((old.cubes[0].uv.north[1] * old.tex.w + old.cubes[0].uv.north[0]) * 4).subarray(0, 4)], [10, 20, 30, 255]);

console.log('ok', total, 'cubos nos modelos');

const S = require('./shapes.js');
for (const kind of S.SHAPES) assert.ok(S.shape({ kind, w: 10, h: 10, d: 10, sides: 16 }).length, kind);
assert.deepStrictEqual(S.merge(3, 3, 3, () => true), [[0, 0, 0, 3, 3, 3]]);
const vol = l => l.reduce((s, c) => s + c.size[0] * c.size[1] * c.size[2], 0);
assert.ok(vol(S.shape({ kind: 'Esfera', w: 12, h: 12, d: 12, hollow: true })) < vol(S.shape({ kind: 'Esfera', w: 12, h: 12, d: 12 })));
const um = [C.cube({ from: [4, 0, -1], size: [2, 2, 2] })], roda = S.repeat(um, { radial: true, count: 4, center: [0, 0, 0] });
near(C.originOf(roda[1]), [-5, 1, 0]);
assert.strictEqual(S.fromImage({ w: 2, h: 1, d: new Uint8ClampedArray([9, 9, 9, 255, 9, 9, 9, 255]) }).length, 1);

const wing = Object.assign(C.model('a'), Models['Asas']['Asas de anjo']()); C.build(wing);
const volta = S.fromBbmodel(JSON.parse(C.bbmodel(wing, '')), [wing.tex]);
assert.strictEqual(volta.cubes.length, wing.cubes.length);
assert.strictEqual(volta.groups.length, wing.groups.length);
assert.strictEqual(volta.anims[0].tracks[Object.keys(volta.anims[0].tracks)[0]].length, 3);
console.log('ok formas e bbmodel');

for (const f of C.FACES) C.corners([0, 0, 0], [1, 1, 1], f).forEach((p, i) => assert.strictEqual(C.vertexIndex(p, [0, 0, 0], [1, 1, 1]), C.CORNER[f][i], f));
const bent = C.model(), v = C.cube(); bent.cubes.push(v); C.build(bent);
v.verts = Array.from({ length: 8 }, () => [0, 0, 0]); v.verts[7] = [2, 1, 0];
near(C.corners(v.from, v.size, 'up', v.verts)[2], v.from.map((x, i) => x + v.size[i] + v.verts[7][i]));
assert.deepStrictEqual(C.mirrorVerts(v.verts)[6].map(x => x + 0), [-2, 1, 0]);
assert.deepStrictEqual(S.fromBbmodel(JSON.parse(C.bbmodel(bent, '')), [bent.tex]).cubes[0].verts, v.verts);

bent.alts = [{ name: 'b', d: bent.tex.d.slice() }]; bent.uvManual = true;
const where = v.uv.north.join(); for (let i = 0; i < 40; i++) bent.cubes.push(C.cube()); C.layout(bent);
assert.strictEqual(v.uv.north.join(), where);
assert.strictEqual(bent.alts[0].d.length, bent.tex.d.length);
assert.strictEqual(C.parse(C.serialize(bent)).alts.length, 1);
console.log('ok vertices, uv e texturas');

const e1 = C.cube({ from: [0, 0, 0], size: [2, 4, 2] });
const ex = S.extrude(e1, 'up', 3, 0);
assert.deepStrictEqual(ex.from, [0, 4, 0]);
near(C.corners(ex.from, ex.size, 'up', ex.verts)[0], [1, 7, 1]);
const parts = S.split(ex, 1, 3);
near(C.corners(parts[0].from, parts[0].size, 'up', parts[0].verts)[0], C.corners(parts[1].from, parts[1].size, 'down', parts[1].verts)[3]);
const cm = C.model(); cm.cubes.push(e1); C.build(cm);
const [fx, fy, fw, fh] = e1.uv.south;
for (let j = 0; j < fh; j++) for (let i = 0; i < fw; i++) cm.tex.d.set([j < fh / 2 ? 200 : 10, 0, 0, 255], ((fy + j) * cm.tex.w + fx + i) * 4);
const before = { d: cm.tex.d, w: cm.tex.w }, uvs = e1.uv, halves = S.split(e1, 1, 2);
halves.forEach(h => (h.uv = {})); cm.cubes = halves; C.layout(cm); halves.forEach((h, k) => S.slicePaint(cm.tex, h, before, uvs, 1, k, 2));
const red = h => cm.tex.d[(h.uv.south[1] * cm.tex.w + h.uv.south[0]) * 4];
assert.strictEqual(red(halves[0]), 10); assert.strictEqual(red(halves[1]), 200);
const geo = JSON.parse(C.bedrock(bent))['minecraft:geometry'][0].bones.find(b => b.poly_mesh);
assert.strictEqual(geo.poly_mesh.polys.length, 6);
console.log('ok extrusao, corte e malha');
