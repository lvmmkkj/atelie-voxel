(function (G) {
  const C = G.Core;
  const canvas = document.getElementById('gl'), gl = canvas.getContext('webgl', { preserveDrawingBuffer: true, antialias: true });
  const FAR = 16000, FOV = Math.tan(0.4);
  const cam = { yaw: 0.6, pitch: 0.22, dist: 90, at: [0, 18, 0] };
  const opts = { player: true, grid: true, shade: true, edges: true, spin: false, ortho: false, split: false, pose: 'parado' };

  const prog = gl.createProgram();
  for (const [type, src] of [
    [gl.VERTEX_SHADER, 'attribute vec3 p;attribute vec2 t;attribute vec4 c;uniform mat4 m;varying vec2 v;varying vec4 k;void main(){gl_Position=m*vec4(p,1.);v=t;k=c;}'],
    [gl.FRAGMENT_SHADER, 'precision mediump float;uniform sampler2D u;varying vec2 v;varying vec4 k;void main(){vec4 c=texture2D(u,v)*k;if(c.a<.02)discard;gl_FragColor=c;}'],
  ]) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(prog, s); }
  gl.linkProgram(prog); gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  [['p', 3, 0], ['t', 2, 12], ['c', 4, 20]].forEach(([name, size, off]) => { const a = gl.getAttribLocation(prog, name); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, size, gl.FLOAT, false, 36, off); });
  gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

  function texture(w = 1, h = 1, d = new Uint8Array([255, 255, 255, 255])) {
    const t = gl.createTexture();
    upload(t, w, h, d);
    return t;
  }
  function upload(t, w, h, d) {
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(d.buffer, d.byteOffset, d.length));
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  }
  const white = texture(), atlas = texture();
  let atlasDirty = true;

  const skin = texture();
  let hasSkin = false;
  const SKIN_UV = { head: [0, 0], body: [16, 16], rightArm: [40, 16], leftArm: [32, 48], rightLeg: [0, 16], leftLeg: [16, 48] };
  function skinUV(bone, [w, h, d], f) {
    const [u, v] = SKIN_UV[bone], [x, y, a, b] = { up: [u + d, v, w, d], down: [u + d + w, v, w, d], east: [u, v + d, d, h], north: [u + d, v + d, w, h], west: [u + d + w, v + d, d, h], south: [u + 2 * d + w, v + d, w, h] }[f];
    return [[x, y], [x + a, y], [x + a, y + b], [x, y + b]].map(([i, j]) => [i / 64, j / 64]);
  }
  const PLAYER = [['head', [-4, 24, -4], [8, 8, 8]], ['body', [-4, 12, -2], [8, 12, 4]], ['rightArm', [4, 12, -2], [4, 12, 4]], ['leftArm', [-8, 12, -2], [4, 12, 4]], ['rightLeg', [0, 0, -2], [4, 12, 4]], ['leftLeg', [-4, 0, -2], [4, 12, 4]]];
  const swing = (t, k) => Math.sin(t * k);
  const POSES = {
    parado: () => ({}),
    andando: t => ({ rightArm: [swing(t, 5) * 35, 0, 0], leftArm: [-swing(t, 5) * 35, 0, 0], rightLeg: [-swing(t, 5) * 35, 0, 0], leftLeg: [swing(t, 5) * 35, 0, 0] }),
    correndo: t => ({ rightArm: [swing(t, 9) * 70, 0, 0], leftArm: [-swing(t, 9) * 70, 0, 0], rightLeg: [-swing(t, 9) * 60, 0, 0], leftLeg: [swing(t, 9) * 60, 0, 0] }),
    sentado: () => ({ rightLeg: [-85, 8, 0], leftLeg: [-85, -8, 0], rightArm: [-20, 0, 0], leftArm: [-20, 0, 0] }),
    acenando: t => ({ rightArm: [0, 0, 150 + swing(t, 7) * 20], head: [0, 0, 6] }),
  };
  const PIVOT = { head: [0, 24, 0], body: [0, 24, 0], rightArm: [5, 22, 0], leftArm: [-5, 22, 0], rightLeg: [2, 12, 0], leftLeg: [-2, 12, 0], root: [0, 0, 0] };
  const boneMatrices = t => { const p = POSES[opts.pose](t); return Object.fromEntries(Object.keys(PIVOT).map(b => [b, p[b] ? C.pivotMatrix(PIVOT[b], p[b]) : C.ident()])); };

  const MAIN = { area: [0, 0, 1, 1] };
  const panes = () => (opts.split ? [{ area: [0, 0, 0.5, 0.5] }, { area: [0.5, 0, 0.5, 0.5], yaw: 0, pitch: 1.5707, ortho: true }, { area: [0, 0.5, 0.5, 0.5], yaw: 0, pitch: 0, ortho: true }, { area: [0.5, 0.5, 0.5, 0.5], yaw: Math.PI / 2, pitch: 0, ortho: true }] : [MAIN]);
  let pane = MAIN;
  const paneAt = (x, y) => { const r = canvas.getBoundingClientRect(), u = (x - r.left) / r.width, v = (y - r.top) / r.height; return panes().find(p => u >= p.area[0] && v >= p.area[1] && u <= p.area[0] + p.area[2] && v <= p.area[1] + p.area[3]) || panes()[0]; };
  const isOrtho = () => pane.ortho ?? opts.ortho;
  function basis() {
    const yaw = pane.yaw ?? cam.yaw, pitch = pane.pitch ?? cam.pitch;
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    const back = [sy * cp, sp, -cy * cp], right = [-cy, 0, -sy], up = [-sy * sp, cp, cy * sp];
    return { back, right, up, eye: cam.at.map((v, i) => v + back[i] * cam.dist) };
  }
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  function viewProj(aspect) {
    const { back: z, right: x, up: y, eye } = basis(), near = Math.max(0.5, cam.dist / 300), f = 1 / FOV, a = (FAR + near) / (near - FAR), b = 2 * FAR * near / (near - FAR);
    const view = [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1];
    if (isOrtho()) { const h = cam.dist * FOV; return C.mul([1 / (h * aspect), 0, 0, 0, 0, 1 / h, 0, 0, 0, 0, -2 / (FAR - near), 0, 0, 0, -(FAR + near) / (FAR - near), 1], view); }
    return C.mul([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, a, -1, 0, 0, b, 0], view);
  }
  function project(p) {
    pane = panes()[0];
    const [, , pw, ph] = pane.area, m = viewProj(canvas.clientWidth * pw / (canvas.clientHeight * ph));
    const q = [0, 1, 3].map(r => m[r] * p[0] + m[4 + r] * p[1] + m[8 + r] * p[2] + m[12 + r]);
    return [(q[0] / q[2] + 1) / 2 * canvas.clientWidth * pw, (1 - q[1] / q[2]) / 2 * canvas.clientHeight * ph];
  }

  let picks = [];
  const SHADE = { north: 0.86, south: 0.86, east: 0.7, west: 0.7, up: 1, down: 0.55 };
  function quad(out, pts, uv, col) { for (const i of [0, 1, 2, 0, 2, 3]) out.push(...pts[i], ...uv[i], ...col); }
  const ZERO = [[0, 0], [0, 0], [0, 0], [0, 0]];
  function draw(tex, data, lines, depth = true) {
    if (!data.length) return;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    depth ? gl.enable(gl.DEPTH_TEST) : gl.disable(gl.DEPTH_TEST);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STREAM_DRAW);
    gl.drawArrays(lines ? gl.LINES : gl.TRIANGLES, 0, data.length / 9);
  }
  const line = (out, a, b, col) => out.push(...a, 0, 0, ...col, ...b, 0, 0, ...col);

  function render(m, pose, selected, t, clean) {
    const dpr = Math.min(2, devicePixelRatio || 1), w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (atlasDirty) { upload(atlas, m.tex.w, m.tex.h, m.tex.d); atlasDirty = false; }
    for (const current of panes()) {
    pane = current;
    const [ax, ay, aw, ah] = pane.area;
    gl.viewport(ax * w, (1 - ay - ah) * h, aw * w, ah * h);
    gl.uniformMatrix4fv(gl.getUniformLocation(prog, 'm'), false, new Float32Array(viewProj(w * aw / (h * ah) || 1)));
    const bones = boneMatrices(t);
    if (opts.grid && !clean) {
      const g = [];
      for (let i = -48; i <= 48; i += 4) { const col = [0.55, 0.45, 0.9, i % 16 ? 0.16 : 0.4]; line(g, [i, 0, -48], [i, 0, 48], col); line(g, [-48, 0, i], [48, 0, i], col); }
      draw(white, g, true);
    }
    if (opts.player) {
      const body = [], face = [];
      for (const [bone, from, size] of PLAYER) for (const f of C.FACES) {
        const s = opts.shade ? SHADE[f] : 1;
        quad(body, C.corners(from, size, f).map(p => C.apply(bones[bone], p)), hasSkin ? skinUV(bone, size, f) : ZERO, hasSkin ? [s, s, s, 1] : [0.36 * s, 0.34 * s, 0.48 * s, 1]);
      }
      for (const x of [1, -3]) quad(face, C.corners([x, 27, -4.05], [2, 1, 0], 'north').map(p => C.apply(bones.head, p)), ZERO, [0.37, 0.95, 0.75, 1]);
      draw(hasSkin ? skin : white, body); if (!hasSkin) draw(white, face);
    }
    const solid = [], edges = [], marked = [];
    picks = [];
    for (const c of m.cubes) {
      if (C.hiddenIn(m, c)) continue;
      const mx = C.mul(bones[C.boneOf(m, c)], C.matrixOf(m, c, pose));
      for (const f of C.FACES) {
        const pts = C.corners(c.from, c.size, f, c.verts).map(p => C.apply(mx, p)), [x, y, fw, fh] = c.uv[f], s = opts.shade ? SHADE[f] : 1;
        const uv = [[x, y], [x + fw, y], [x + fw, y + fh], [x, y + fh]].map(([u, v]) => [u / m.tex.w, v / m.tex.h]);
        quad(solid, pts, uv, [s, s, s, 1]);
        picks.push({ c, f, pts });
        if (selected.has(c.id)) for (let i = 0; i < 4; i++) line(marked, pts[i], pts[(i + 1) % 4], [0.37, 0.95, 0.75, 1]);
        else if (opts.edges) for (let i = 0; i < 4; i++) line(edges, pts[i], pts[(i + 1) % 4], [0, 0, 0, 0.28]);
      }
    }
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1, 1);
    draw(atlas, solid);
    if (!clean) { draw(white, edges, true); draw(white, marked, true, false); }
    }
    pane = panes()[0];
  }

  function pick(x, y, mirror) {
    const box = canvas.getBoundingClientRect();
    pane = paneAt(x, y);
    const [px, py, pw, ph] = pane.area, r = { left: box.left + px * box.width, top: box.top + py * box.height, width: pw * box.width, height: ph * box.height };
    const { back, right, up, eye } = basis();
    const nx = ((x - r.left) / r.width * 2 - 1) * FOV * r.width / r.height, ny = (1 - (y - r.top) / r.height * 2) * FOV;
    let dir = [0, 1, 2].map(i => right[i] * nx + up[i] * ny - back[i]), from = eye;
    if (isOrtho()) { dir = back.map(v => -v); from = eye.map((v, i) => v + (right[i] * nx + up[i] * ny) * cam.dist); }
    if (mirror) { dir = [-dir[0], dir[1], dir[2]]; from = [-from[0], from[1], from[2]]; }
    const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    let best = null;
    for (const q of picks) {
      for (const [j, k, uv] of [[1, 2, (a, b) => [a + b, b]], [2, 3, (a, b) => [a, a + b]]]) {
        const e1 = sub(q.pts[j], q.pts[0]), e2 = sub(q.pts[k], q.pts[0]), p = cross(dir, e2), det = dot(e1, p);
        if (Math.abs(det) < 1e-8) continue;
        const s = sub(from, q.pts[0]), a = dot(s, p) / det, s2 = cross(s, e1), b = dot(dir, s2) / det, d = dot(e2, s2) / det;
        if (a >= 0 && b >= 0 && a + b <= 1 && d > 0 && (!best || d < best.d)) { const [u, v] = uv(a, b); best = { d, u, v, c: q.c, f: q.f }; }
      }
    }
    return best;
  }

  function focus(points) {
    if (!points.length) return Object.assign(cam, { at: [0, 18, 0], dist: 90 });
    const mid = [0, 1, 2].map(i => (Math.min(...points.map(p => p[i])) + Math.max(...points.map(p => p[i]))) / 2);
    const radius = Math.max(...points.map(p => Math.hypot(p[0] - mid[0], p[1] - mid[1], p[2] - mid[2])));
    cam.at = mid; cam.dist = C.clamp(radius * 3.2 / Math.min(1, canvas.clientWidth / canvas.clientHeight), 20, FAR / 2);
  }

  G.View = { paneAt, usePane: (x, y) => (pane = paneAt(x, y)), mainPane: () => (pane = panes()[0]), canvas, cam, opts, POSES, FAR, FOV, basis, project, render, pick, focus, maxTexture: gl.getParameter(gl.MAX_TEXTURE_SIZE), touch: () => (atlasDirty = true), setSkin: img => { upload(skin, img.w, img.h, img.d); hasSkin = true; } };
})(this);
