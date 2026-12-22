// node core.test.js
const assert = require('assert'), C = require('./core.js');
assert.deepStrictEqual(Object.values(C.CATEGORIES).flat().sort(), Object.keys(C.TEMPLATES).sort());
const model = { name: 'Teste Á', res: 2, cubes: [...Object.values(C.TEMPLATES), ...Object.values(C.PRIMITIVES)].flatMap(f => f()) };
model.cubes.forEach(c => C.syncFaces(c, model.res));
const a = C.pack(model.cubes);
const used = new Set();
for (const faces of Object.values(a.uv)) for (const [x, y, w, h] of Object.values(faces)) {
  assert(x + w <= a.W && y + h <= a.H);
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) { assert(!used.has(j * a.W + i), 'sobreposição no atlas'); used.add(j * a.W + i); }
}
const bb = JSON.parse(C.bbmodel(model, a, 'data:,'));
assert.strictEqual(bb.elements.length, model.cubes.length);
const geo = JSON.parse(C.bedrock(model, a))['minecraft:geometry'][0];
assert.strictEqual(geo.bones.reduce((s, b) => s + b.cubes.length, 0), model.cubes.length);
const names = geo.bones.map(b => b.name);
for (const b of Object.keys(JSON.parse(C.animation(model)).animations['animation.teste_a.idle'].bones)) assert(names.includes(b));
for (const e of JSON.parse(C.javaModel(model, a).json).elements) for (const v of [...e.from, ...e.to]) assert(v >= -16 && v <= 32);
assert(C.obj(model, a).includes('\nf '));
const back = C.parse(C.serialize(model));
assert.deepStrictEqual(back.cubes[0].faces.north.d, model.cubes[0].faces.north.d);
assert.throws(() => C.parse('{"cubes":1}'));
const m = C.mirror(model.cubes[0]);
assert.strictEqual(m.from[0], -(model.cubes[0].from[0] + model.cubes[0].size[0]));
require('fs').writeFileSync(process.argv[2] || require('os').tmpdir() + '/estudio.zip', C.zip({ 'a.txt': 'oi', 'pasta/b.bin': new Uint8Array([1, 2, 3]) }));
const two = [C.cube({ from: [0, 0, 0], size: [2, 2, 2] }), C.cube({ from: [2, 0, 0], size: [2, 2, 2] })];
C.scale(two, 2);
assert.deepStrictEqual([two[0].from[0], two[1].from[0], two[0].size[0]], [-2, 2, 4]);
const art = new Uint8ClampedArray([255, 0, 0, 255, 255, 0, 0, 255, 0, 0, 0, 0, 0, 0, 255, 255]); // 2x2
assert.strictEqual(C.voxelize(art, 2, 2).length, 2);
const tex = { w: a.W, h: a.H, d: a.data }, imported = C.fromBbmodel(bb, [tex]);
assert.strictEqual(imported.length, model.cubes.length);
assert.deepStrictEqual(imported[0].faces.north.d, model.cubes[0].faces.north.d);
assert.strictEqual(imported[0].part, model.cubes[0].part);
assert.throws(() => C.fromBbmodel({}, []));
const fxc = [C.cube({ fx: { type: 'rainbow', speed: 1 }, anim: { type: 'orbit', speed: 1 } })];
C.syncFaces(fxc[0], 1);
assert.strictEqual(C.atlasStrip(fxc).H, C.pack(fxc).W * C.FRAMES);
assert.notDeepStrictEqual(C.pack(fxc, 0).data, C.pack(fxc, 0.5).data);
for (const t of ['rainbow', 'glow', 'wave', 'shine', 'stars', 'blink', 'none']) assert.strictEqual(C.effect(fxc[0].faces.north.d, 4, 4, t, 0.7).length, 64);
const S = require('./scenes.js'), one = S.world();
one.set(0, 0, 0, 'stone'); assert.strictEqual(S.mesh(one).length, 6 * 6 * 6);
one.set(1, 0, 0, 'stone'); assert.strictEqual(S.mesh(one).length, 10 * 6 * 6);
for (const p of S.SCENES.filter(p => p.sky)) { const b = S.build(p); assert(b.vertices.length > 1000 && b.vertices.every(Number.isFinite), p.name); }
console.log('ok', model.cubes.length, 'peças, atlas', a.W);
