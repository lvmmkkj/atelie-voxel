(function (G) {
  const C = typeof module !== 'undefined' ? require('./core.js') : G.Core;

  function kit(bone, name, origin = C.BONES[bone]) {
    const root = C.group({ name, bone, origin: [...origin] }), groups = [root], cubes = [];
    const box = (n, from, size, color, o = {}) => cubes.push(C.cube({ name: n, parent: o.in?.id || root.id, bone, from, size, color, rot: o.rot || [0, 0, 0], origin: o.at || null }));
    const sub = (n, at, rot = [0, 0, 0]) => { const g = C.group({ name: n, parent: root.id, bone, origin: at, rot }); groups.push(g); return g; };
    const ring = (n, y, r, t, h, color, sides = 16, o = {}) => {
      const len = 2 * r * Math.tan(Math.PI / sides) + 0.05;
      for (let i = 0; i < sides; i++) box(n, [-len / 2, y, -r - t / 2], [len, h, t], color, { ...o, rot: [0, i * 360 / sides, 0], at: [0, y, 0] });
    };
    const pair = (n, from, size, color, o = {}) => {
      box(n + ' D', from, size, color, o);
      box(n + ' E', [-from[0] - size[0], from[1], from[2]], size, color, { ...o, rot: o.rot && [o.rot[0], -o.rot[1], -o.rot[2]], at: o.at && [-o.at[0], o.at[1], o.at[2]] });
    };
    return { root, groups, cubes, box, sub, ring, pair };
  }
  const done = k => ({ groups: k.groups, cubes: k.cubes });
  const make = (bone, name, fn, origin) => () => { const k = kit(bone, name, origin); fn(k); return done(k); };

  function wings(name, color, tip, shape) {
    return () => {
      const k = kit('body', name);
      for (const s of [1, -1]) {
        const g = k.sub(s > 0 ? 'asa direita' : 'asa esquerda', [s * 2, 20, 3]);
        shape((n, x, y, w, h, c, z = 3, rz = 0) => k.box(n, [s > 0 ? x : -x - w, y, z], [w, h, 0.6], c === 1 ? color : tip, { in: g, rot: [0, 0, s * rz], at: [s * x, y + h, z] }));
      }
      const [l, r] = k.groups.slice(1);
      const anim = { name: 'bater asas', len: 1.2, loop: 'loop', tracks: {} };
      for (const [g, s] of [[l, 1], [r, -1]]) anim.tracks[g.id] = [[0, 0], [0.6, 40], [1.2, 0]].map(([t, a]) => ({ t, rot: [0, -s * a, 0], pos: [0, 0, 0], scale: 1, ease: 'smooth' }));
      return { ...done(k), anims: [anim] };
    };
  }

  const MODELS = {
    'Cabeça': {
      'Coroa': make('head', 'Coroa', k => {
        k.ring('aro', 31.6, 4.6, 0.8, 1.8, '#f2b631', 20);
        for (let i = 0; i < 8; i++) {
          const rot = [0, i * 45, 0], at = [0, 33, 0];
          [[2, 1], [1.2, 1], [0.5, 1]].forEach(([w, h], j) => k.box('ponta', [-w / 2, 33.4 + j, -5.1], [w, h, 0.8], '#f2b631', { rot, at }));
          k.box('gema', [-0.6, 32, -5.4], [1.2, 1.2, 0.5], i % 2 ? '#3d7df0' : '#e2455b', { rot, at });
        }
      }),
      'Cartola': make('head', 'Cartola', k => {
        k.box('aba', [-6, 31.8, -6], [12, 0.8, 12], '#1b1c26');
        k.box('copa', [-4, 32.6, -4], [8, 7, 8], '#23242f');
        k.box('fita', [-4.2, 32.8, -4.2], [8.4, 1.6, 8.4], '#8b5cf6');
      }),
      'Chapéu de mago': make('head', 'Chapéu de mago', k => {
        k.box('aba', [-7, 31.8, -7], [14, 0.7, 14], '#3b2d86');
        [[9, 0], [7.4, 0.3], [6, 0.8], [4.6, 1.4], [3.2, 2.1], [2, 2.9], [1, 3.8]].forEach(([w, z], i) => k.box('cone ' + (i + 1), [-w / 2, 32.5 + i * 1.8, -w / 2 + z], [w, 1.8, w], i === 1 ? '#f2b631' : '#4a3aa0'));
      }),
      'Boné': make('head', 'Boné', k => {
        k.box('copa', [-4.3, 30.5, -4.3], [8.6, 2.6, 8.6], '#7c5cff');
        k.box('topo', [-3.4, 33.1, -3.4], [6.8, 0.8, 6.8], '#7c5cff');
        k.box('aba', [-3.6, 30.5, -8.3], [7.2, 0.6, 4], '#2b2d3a');
        k.box('botão', [-0.6, 33.9, -0.6], [1.2, 0.5, 1.2], '#2b2d3a');
      }),
      'Auréola': () => {
        const k = kit('head', 'Auréola', [0, 36, 0]); k.ring('luz', 35.6, 4, 1, 0.8, '#ffe27a', 24);
        const spin = { name: 'girar', len: 4, loop: 'loop', tracks: { [k.root.id]: [{ t: 0, rot: [0, 0, 0], pos: [0, 0, 0], scale: 1 }, { t: 2, rot: [0, 180, 0], pos: [0, 0.8, 0], scale: 1 }, { t: 4, rot: [0, 360, 0], pos: [0, 0, 0], scale: 1 }] } };
        return { ...done(k), anims: [spin] };
      },
      'Chifres': make('head', 'Chifres', k => {
        k.pair('base', [1.6, 32, -3], [2.2, 2, 2.2], '#c92f45');
        k.pair('meio', [2.6, 33.8, -2.8], [1.6, 2, 1.6], '#a9243a', { rot: [0, 0, -18], at: [3.4, 33.8, -2] });
        k.pair('ponta', [3.6, 35.4, -2.6], [1, 1.8, 1], '#3a1620', { rot: [0, 0, -34], at: [4, 35.4, -2] });
      }),
      'Orelhas de gato': make('head', 'Orelhas de gato', k => {
        [[3.2, 32, 1], [2.2, 33, 1], [1.2, 34, 1]].forEach(([w, y, h], i) => k.pair('orelha ' + (i + 1), [2.4 - w / 2, y, -1], [w, h, 1.6], '#30313d'));
        k.pair('rosa', [1.8, 32, -1.2], [1.2, 1.6, 0.3], '#ff8fb8');
      }),
      'Fones': make('head', 'Fones', k => {
        k.box('arco', [-5, 32.4, -1], [10, 0.9, 2], '#2b2d3a');
        k.pair('haste', [4.2, 28.5, -0.6], [0.8, 4.2, 1.2], '#2b2d3a');
        k.pair('concha', [4.2, 26, -2.2], [1.8, 4.4, 4.4], '#8b5cf6');
        k.pair('luz', [6, 27.2, -1], [0.3, 2, 2], '#63e6ff');
      }),
    },
    'Rosto': {
      'Óculos': make('head', 'Óculos', k => {
        k.pair('lente', [0.6, 27.4, -4.6], [2.8, 2, 0.3], '#63e6ff');
        k.pair('aro cima', [0.4, 29.4, -4.8], [3.2, 0.4, 0.6], '#1b1c26');
        k.pair('aro baixo', [0.4, 27, -4.8], [3.2, 0.4, 0.6], '#1b1c26');
        k.box('ponte', [-0.6, 28.8, -4.7], [1.2, 0.4, 0.4], '#1b1c26');
        k.pair('haste', [4.1, 28.8, -4.6], [0.4, 0.5, 5.4], '#1b1c26');
      }),
      'Máscara': make('head', 'Máscara', k => {
        k.box('pano', [-4.25, 24, -4.5], [8.5, 3.6, 0.5], '#22232e');
        k.pair('lado', [4, 24.6, -4.4], [0.4, 2.4, 6], '#1a1b24');
        k.box('marca', [-1.2, 25.2, -4.7], [2.4, 1.2, 0.3], '#8b5cf6');
      }),
      'Bandana': make('head', 'Bandana', k => {
        k.ring('faixa', 29.6, 4.35, 0.4, 1.4, '#c8474f', 4);
        k.box('nó', [-1.2, 29.4, 4.4], [2.4, 1.8, 1], '#a9343c');
        k.pair('ponta', [0.2, 26.4, 4.8], [1.1, 3.2, 0.4], '#c8474f', { rot: [12, 0, -14], at: [0.7, 29.6, 5] });
      }),
    },
    'Corpo': {
      'Mochila': make('body', 'Mochila', k => {
        k.box('bolsa', [-3.5, 14, 2.2], [7, 8.5, 3.4], '#4b6fd6');
        k.box('tampa', [-3.7, 20.6, 2.1], [7.4, 2.2, 3.7], '#35509c');
        k.box('bolso', [-2.4, 14.6, 5.6], [4.8, 3.4, 1.2], '#5d84ee');
        k.box('fivela', [-0.6, 19.8, 5.7], [1.2, 1.4, 0.4], '#f2b631');
        k.pair('alça', [2, 16, -2.4], [1.1, 8.2, 0.4], '#2b2d3a');
        k.pair('alça cima', [2, 23.9, -2.4], [1.1, 0.4, 4.8], '#2b2d3a');
      }),
      'Espada nas costas': make('body', 'Espada nas costas', k => {
        const g = k.sub('espada', [0, 18, 3], [0, 0, 40]), o = { in: g };
        k.box('lâmina', [-1, 8, 2.6], [2, 16, 0.7], '#cfe7ff', o);
        k.box('fio', [-0.3, 9, 2.5], [0.6, 14, 0.9], '#63e6ff', o);
        k.box('ponta', [-0.6, 6.8, 2.6], [1.2, 1.2, 0.7], '#cfe7ff', o);
        k.box('guarda', [-3, 24, 2.3], [6, 1.2, 1.3], '#f2b631', o);
        k.box('cabo', [-0.6, 25.2, 2.5], [1.2, 3.6, 0.9], '#4b2d22', o);
        k.box('pomo', [-1, 28.8, 2.3], [2, 1.6, 1.3], '#8b5cf6', o);
      }),
      'Escudo': make('leftArm', 'Escudo', k => {
        [[8, 3, 18], [9, 6, 12], [6, 2, 10], [3, 1.4, 8.6]].forEach(([w, h, y], i) => {
          k.box('borda ' + (i + 1), [-9.6, y, -w / 2], [0.8, h, w], '#f2b631');
          if (w > 3) k.box('face ' + (i + 1), [-9.9, y, -w / 2 + 0.8], [0.4, h, w - 1.6], '#4a3aa0');
        });
        k.box('emblema', [-10.3, 14, -1.5], [0.5, 4, 3], '#e8ecf6');
      }),
      'Capa': make('body', 'Capa', k => {
        const g = k.sub('pano', [0, 24, 2.3], [-10, 0, 0]);
        k.box('capa', [-5, 8, 2.3], [10, 16, 1], '#6d4bd8', { in: g });
      }),
      'Cauda': () => {
        const k = kit('body', 'Cauda', [0, 13, 2]); let parent = k.root.id; const anim = { name: 'balançar', len: 2, loop: 'loop', tracks: {} };
        for (let i = 0; i < 6; i++) {
          const g = C.group({ name: 'gomo ' + (i + 1), parent, bone: 'body', origin: [0, 13 + i * 0.8, 2 + i * 2.4], rot: [i ? -4 : 0, 0, 0] });
          k.groups.push(g); parent = g.id;
          const w = 2.6 - i * 0.3; k.box('pelo', [-w / 2, 13 - w / 2 + i * 0.8, 2 + i * 2.4], [w, w, 2.8], i > 4 ? '#f4f6ff' : '#e8833a', { in: g });
          anim.tracks[g.id] = [0, 0.5, 1, 1.5, 2].map((t, j) => ({ t, rot: [0, [0, 14, 0, -14, 0][(j + i) % 4], 0], pos: [0, 0, 0], scale: 1, ease: 'smooth' }));
        }
        return { ...done(k), anims: [anim] };
      },
    },
    'Asas': {
      'Asas de anjo': wings('Asas de anjo', '#f4f6ff', '#c9d2ea', w => {
        [[2, 20, 4, 3], [6, 21, 4, 3.2], [10, 22.5, 4, 3], [14, 23.5, 3, 2.4]].forEach(([x, y, a, h], i) => w('osso ' + i, x, y, a, h, 1));
        for (let i = 0; i < 9; i++) w('pena ' + i, 2.5 + i * 1.6, 12 - Math.sin(i / 8 * 2.4) * 3 + i * 0.9, 1.5, 9, i % 2 ? 1 : 2, 3.2 + i * 0.02, i * 4);
      }),
      'Asas de dragão': wings('Asas de dragão', '#4a1f2b', '#b3344a', w => {
        [[2, 20, 4, 2], [6, 21.5, 4, 2], [10, 23, 4, 2], [14, 24.5, 4, 1.6]].forEach(([x, y, a, h], i) => w('osso ' + i, x, y, a, h, 1, 2.8));
        [[3, 11, 3, 10], [6, 13, 3, 9], [9, 12, 3, 11], [12, 16, 3, 8], [15, 14, 2.6, 11]].forEach(([x, y, a, h], i) => w('membrana ' + i, x, y, a, h, 2, 3.3));
        [3, 9, 15, 17.6].forEach((x, i) => w('dedo ' + i, x, 11 + i, 0.8, 11 + i * 0.6, 1, 2.9));
      }),
      'Asas de borboleta': wings('Asas de borboleta', '#2b2154', '#63e6ff', w => {
        [[2, 21, 3, 4], [5, 21, 3, 7], [8, 22, 4, 8], [12, 25, 3, 5], [2, 14, 3, 6], [5, 11, 4, 8], [9, 13, 2, 4]].forEach(([x, y, a, h], i) => w('borda ' + i, x, y, a, h, 1));
        [[5.5, 23, 2.5, 3], [8.5, 24, 3, 4], [5.5, 13, 3, 4]].forEach(([x, y, a, h], i) => w('brilho ' + i, x, y, a, h, 2, 3.4));
      }),
    },
    'Auras e pets': {
      'Aura orbital': () => {
        const k = kit('root', 'Aura orbital', [0, 16, 0]);
        for (let i = 0; i < 8; i++) {
          const a = i * Math.PI / 4, x = Math.sin(a) * 13, z = Math.cos(a) * 13, y = 14 + (i % 2) * 6;
          k.box('cristal', [x - 0.9, y, z - 0.9], [1.8, 1.8, 1.8], i % 2 ? '#63e6ff' : '#8b5cf6', { rot: [45, 0, 45] });
        }
        const spin = { name: 'orbitar', len: 6, loop: 'loop', tracks: { [k.root.id]: [{ t: 0, rot: [0, 0, 0], pos: [0, 0, 0], scale: 1 }, { t: 3, rot: [0, 180, 0], pos: [0, 2, 0], scale: 1 }, { t: 6, rot: [0, 360, 0], pos: [0, 0, 0], scale: 1 }] } };
        return { ...done(k), anims: [spin] };
      },
      'Fantasminha': () => {
        const k = kit('body', 'Fantasminha', [9, 27, 0]);
        k.box('cabeça', [7, 27, -2], [4, 3, 4], '#eef2ff'); k.box('corpo', [7.3, 24.6, -1.7], [3.4, 2.4, 3.4], '#eef2ff');
        [[7.3, -1.7], [9.5, -1.7], [8.4, -0.5], [7.3, 0.6], [9.5, 0.6]].forEach(([x, z]) => k.box('barra', [x, 23.6, z], [1.2, 1, 1.1], '#dfe6ff'));
        k.box('olho', [7.8, 28, -2.2], [0.8, 1, 0.3], '#1b1c26'); k.box('olho', [9.4, 28, -2.2], [0.8, 1, 0.3], '#1b1c26');
        const bob = { name: 'flutuar', len: 2, loop: 'loop', tracks: { [k.root.id]: [{ t: 0, rot: [0, 0, 0], pos: [0, 0, 0], scale: 1, ease: 'smooth' }, { t: 1, rot: [0, 0, 6], pos: [0, 1.6, 0], scale: 1, ease: 'smooth' }, { t: 2, rot: [0, 0, 0], pos: [0, 0, 0], scale: 1 }] } };
        return { ...done(k), anims: [bob] };
      },
    },
  };

  if (typeof module !== 'undefined') module.exports = MODELS; else G.Models = MODELS;
})(this);
