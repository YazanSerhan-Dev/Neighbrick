// What everything is made of. `kind`: 1 floor boards, 2 wood, 3 cloth, 4 plaster, 5 skin, 6 hair, 7 glass, 8 leaf, 9 knitted
export const TEX = ['tv', 'code', 'code2', 'poster', 'poster2', 'painting', 'laptop', 'rug', 'city', 'photo', 'record', 'runner', 'sign'];
const T = (n) => TEX.indexOf(n);
const ALL = {
  fan: { c: '#ffffff', emi: [0.9, 2.2, 4.2] },
  white: { c: '#ffffff', rough: 0.5 },
  wall: { c: '#7f9a8f', rough: 0.95, kind: 4 }, hall: { c: '#d9b27c', rough: 0.95, kind: 4 }, corner: { c: '#7f9a8f', rough: 0.95, kind: 4 }, trim: { c: '#efe6d6', rough: 0.45 }, ceiling: { c: '#e9e0d0', rough: 0.95, kind: 4 },
  floor: { c: '#c4935f', rough: 0.38, kind: 1 }, oak: { c: '#b98a58', rough: 0.45, kind: 2 }, walnut: { c: '#6b442b', rough: 0.4, kind: 2 }, paint: { c: '#ffffff', rough: 0.4 },
  cloth: { c: '#ffffff', rough: 1, kind: 3, sheen: 0.35 }, knit: { c: '#ffffff', rough: 1, kind: 9, sheen: 0.3 }, velvet: { c: '#ffffff', rough: 1, kind: 3, sheen: 0.8 }, denim: { c: '#ffffff', rough: 1, kind: 3, sheen: 0.12 },
  skin: { c: '#ffffff', rough: 0.52, kind: 5 }, hair: { c: '#ffffff', rough: 0.42, kind: 6 }, eye: { c: '#ffffff', rough: 0.08 }, rubber: { c: '#ffffff', rough: 0.6 }, fur: { c: '#ffffff', rough: 1, kind: 6, sheen: 0.4 },
  m_cloth: { c: '#ffffff', rough: 1, sheen: 0.35 }, m_knit: { c: '#ffffff', rough: 1, sheen: 0.3 }, m_denim: { c: '#ffffff', rough: 1, sheen: 0.12 }, m_skin: { c: '#ffffff', rough: 0.52 }, m_hair: { c: '#ffffff', rough: 0.7 }, m_rubber: { c: '#ffffff', rough: 0.8 },
  black: { c: '#141418', rough: 0.35 }, plastic: { c: '#ffffff', rough: 0.3 }, ceramic: { c: '#ffffff', rough: 0.12 }, leaf: { c: '#ffffff', rough: 0.4, kind: 8 }, soil: { c: '#33241c', rough: 1 },
  steel: { c: '#b9bcc4', rough: 0.28, metal: 1 }, gold: { c: '#e8b04a', rough: 0.22, metal: 1 }, brass: { c: '#c99a4e', rough: 0.3, metal: 1 }, alu: { c: '#c9ccd2', rough: 0.35, metal: 1 },
  glass: { c: '#ffffff', rough: 0, kind: 7 },
  paper: { c: '#ffffff', rough: 0.9 },
  globe: { c: '#ffffff', emi: [17, 11.4, 6.6], nee: 1 }, bulb: { c: '#ffffff', emi: [60, 32, 12], nee: 1 }, shade: { c: '#f3d9ae', rough: 1, emi: [3.6, 2.0, 0.9] }, coffee: { c: '#2a1409', rough: 0.05 },
  beacon: { c: '#ffffff', emi: [22, 14, 5] }, led: { c: '#ffffff', emi: [0.4, 3, 3] },
  tv: { tex: T('tv'), emi: [2.6, 2.6, 2.6], nee: 1 }, code: { tex: T('code'), emi: [2, 2, 2], nee: 1 }, code2: { tex: T('code2'), emi: [2, 2, 2], nee: 1 }, laptop: { tex: T('laptop'), emi: [2.4, 2.4, 2.4], nee: 1 }, city: { tex: T('city'), emi: [1.5, 1.5, 1.5] },
  poster: { c: '#ffffff', tex: T('poster'), rough: 0.6 }, poster2: { c: '#ffffff', tex: T('poster2'), rough: 0.6 }, painting: { c: '#ffffff', tex: T('painting'), rough: 0.7 }, photo: { c: '#ffffff', tex: T('photo'), rough: 0.6 }, record: { c: '#ffffff', tex: T('record'), rough: 0.25 },
  rug: { c: '#ffffff', tex: T('rug'), rough: 1, kind: 9, sheen: 0.3 },
  starlight: { c: '#ffffff', emi: [7, 8.5, 13] }, ember: { c: '#ffffff', emi: [9, 3.2, 0.6] }, marquee: { c: '#ffffff', emi: [5, 1.6, 2.6] },
  // Only in the game
  sign: { tex: T('sign'), emi: [2.1, 2.1, 2.1] }, mirror: { c: '#cfd9de', rough: 0.06, metal: 1 }, arcade: { c: '#10131c', emi: [1.7, 1.7, 1.7] }, passage: { c: '#dccdb0', rough: 0.95, kind: 4 }, runner: { c: '#ffffff', tex: T('runner'), rough: 1, kind: 9, sheen: 0.3 },
};
const NAMES = Object.keys(ALL);
export const MAT = (name) => { const i = NAMES.indexOf(name); if (i < 0) throw new Error('no material ' + name); return i; };
const lin = (c) => [1, 3, 5].map((i) => (parseInt(c.slice(i, i + 2), 16) / 255) ** 2.2);
/** The same for the game, as plain numbers. */
export const plainMats = () => NAMES.map((name) => { const m = ALL[name]; return { name, c: lin(m.c ?? '#ffffff').map((v) => +v.toFixed(4)), rough: m.rough ?? 1, metal: m.metal ?? 0, kind: m.kind ?? 0, sheen: m.sheen ?? 0, emi: m.emi ?? null, tex: m.tex === undefined ? null : TEX[m.tex] }; });
/** 12 numbers each: colour, rough, light, metal, texture, kind, sheen, flags. */
export function packMats({ corner, dark = false } = {}) {
  const MATS = { ...ALL, corner: { ...ALL.corner, c: corner ?? ALL.corner.c } }; if (dark) for (const n of ['globe', 'bulb', 'shade', 'led', 'fan']) MATS[n] = { c: { globe: '#efe6d8', bulb: '#8d7f6a', shade: '#d8c09a', led: '#1c2a2c', fan: '#23262e' }[n], rough: 0.6 };
  const f = new Float32Array(NAMES.length * 12), u = new Uint32Array(f.buffer);
  NAMES.forEach((name, i) => { const m = MATS[name], o = i * 12; f.set(lin(m.c ?? '#ffffff'), o); f[o + 3] = m.rough ?? 1; f.set(m.emi ?? [0, 0, 0], o + 4); f[o + 7] = m.metal ?? 0; f[o + 8] = m.tex ?? -1; u[o + 9] = m.kind ?? 0; f[o + 10] = m.sheen ?? 0; u[o + 11] = (m.nee ? 1 : 0) | (m.kind === 7 ? 2 : 0) | (m.emi ? 4 : 0); });
  return f;
}
