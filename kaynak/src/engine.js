// Ada Kolonileri — oyun motoru (saf mantık, DOM yok). Tarayıcıda window.Engine, node'da module.exports.
(function (root) {
'use strict';
const RES = ['wood', 'brick', 'wool', 'grain', 'ore'];
const RTR = { wood: 'Odun', brick: 'Tuğla', wool: 'Yün', grain: 'Saman', ore: 'Cevher' };
const RIC = { wood: '🌲', brick: '🧱', wool: '🐑', grain: '🌾', ore: '⛰️' };
const TRES = { forest: 'wood', hills: 'brick', pasture: 'wool', fields: 'grain', mountains: 'ore', desert: null, sea: null, gold: null };
const TNAME = { forest: 'Orman', hills: 'Tepe', pasture: 'Mera', fields: 'Tarla', mountains: 'Dağ', desert: 'Çöl', sea: 'Deniz', gold: 'Altın Nehri' };
const COST = { road: { wood: 1, brick: 1 }, settlement: { wood: 1, brick: 1, wool: 1, grain: 1 }, city: { grain: 2, ore: 3 }, dev: { wool: 1, grain: 1, ore: 1 }, ship: { wood: 1, wool: 1 } };
const PIPS = { 2: 1, 3: 2, 4: 3, 5: 4, 6: 5, 8: 5, 9: 4, 10: 3, 11: 2, 12: 1 };
const NUMS = [2, 3, 4, 5, 6, 8, 9, 10, 11, 12], NUMW = [1, 2, 2, 2, 2, 2, 2, 2, 2, 1];
const DEV_TR = { knight: 'Şövalye', road: 'Yol Yapımı', plenty: 'Bolluk Yılı', monopoly: 'Tekel', vp: 'Zafer Puanı' };
const DEV_DESC = { knight: 'Hırsızı taşı, komşu bir oyuncudan kart çal.', road: 'Bedava 2 yol yap.', plenty: 'Bankadan istediğin 2 kaynağı al.', monopoly: 'Bir kaynak seç; herkes elindekinin tamamını sana verir.', vp: 'Gizli +1 zafer puanı (otomatik sayılır).' };
const COLORS = [
  { name: 'Kırmızı', hex: '#d63c33' }, { name: 'Mavi', hex: '#2f6fd6' }, { name: 'Turuncu', hex: '#f39219' }, { name: 'Beyaz', hex: '#f1eee6' },
  { name: 'Mor', hex: '#8b4fc8' }, { name: 'Turkuaz', hex: '#14a7b2' }, { name: 'Pembe', hex: '#ec5fa5' }, { name: 'Kahve', hex: '#8b5a2b' },
  { name: 'Yeşil', hex: '#2f9e52' }, { name: 'Sarı', hex: '#f0c419' }, { name: 'Lacivert', hex: '#2a3f9a' }, { name: 'Siyah', hex: '#2e2e33' }];
const colorName = hex => (COLORS.find(c => c.hex.toLowerCase() === String(hex).toLowerCase()) || { name: 'Oyuncu' }).name;
const SQ3 = Math.sqrt(3);
const MAPS = [
  { id: 'classic', name: 'Klasik Ada', desc: '19 arazi · dengeli klasik düzen', min: 2, max: 4, rows: [3, 4, 5, 4, 3] },
  { id: 'wild-s', name: 'Vahşi Ada', desc: '~21 arazi · her seferinde farklı kıyı şekli', min: 2, max: 4, blob: 21 },
  { id: 'wide', name: 'Geniş Ada', desc: '30 arazi · 5–6 kişilik genişletilmiş düzen', min: 4, max: 6, rows: [3, 4, 5, 6, 5, 4, 3] },
  { id: 'wild-m', name: 'Vahşi Kıta', desc: '~31 arazi · rastgele şekilli kıta', min: 4, max: 6, blob: 31 },
  { id: 'big', name: 'Büyük Kıta', desc: '37 arazi · kalabalık masalar için', min: 5, max: 8, rows: [4, 5, 6, 7, 6, 5, 4] },
  { id: 'huge', name: 'Dev Kıta', desc: '44 arazi · 7–8 kişilik dev harita', min: 7, max: 8, rows: [5, 6, 7, 8, 7, 6, 5] },
  { id: 'wild-l', name: 'Vahşi Dev Kıta', desc: '~43 arazi · rastgele şekilli dev kıta', min: 6, max: 8, blob: 43 },
  { id: 'isles-s', name: 'Takımadalar', desc: 'Ana ada + 5 küçük ada · gemilerle keşfet, yeni adaya +2 puan', min: 2, max: 4, isles: { R: 6, home: [17], small: [4, 3, 3, 3, 2], gold: 2 } },
  { id: 'isles-m', name: 'Büyük Takımadalar', desc: 'Ana ada + 6 küçük ada · 4–6 kişi, gemi ve keşif', min: 4, max: 6, isles: { R: 7, home: [24], small: [4, 4, 3, 3, 3, 3], gold: 2 } },
  { id: 'isles-l', name: 'İkiz Adalar', desc: 'İki ana ada + 6 küçük ada · 6–8 kişi, gemi ve keşif', min: 6, max: 8, isles: { R: 8, home: [19, 19], small: [4, 4, 4, 3, 3, 3], gold: 3 } }];

const zero = () => ({ wood: 0, brick: 0, wool: 0, grain: 0, ore: 0 });
const rep = (x, n) => Array(n).fill(x);
const sumObj = o => RES.reduce((s, r) => s + ((o && o[r]) || 0), 0);
const rnd = n => Math.floor(Math.random() * n);
// Zar: tarayıcının kriptografik rastgele sayı üreticisi; 252'nin üstü atılır ki 6 yüz tam eşit olasılıklı olsun
const CR = typeof crypto !== 'undefined' && crypto.getRandomValues ? crypto : null;
function die() { if (!CR) return 1 + rnd(6); const a = new Uint8Array(1); do CR.getRandomValues(a); while (a[0] >= 252); return 1 + a[0] % 6; }
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const fmtRes = o => RES.filter(r => o[r]).map(r => `${o[r]}${RIC[r]}`).join(' ');
function lr(weights, total) {
  const W = weights.reduce((a, b) => a + b, 0), raw = weights.map(w => w * total / W), fl = raw.map(Math.floor);
  const left = total - fl.reduce((a, b) => a + b, 0);
  const ord = raw.map((x, i) => [x - fl[i], i]).sort((a, b) => b[0] - a[0]);
  for (let k = 0; k < left; k++) fl[ord[k][1]]++;
  return fl;
}
const mapsFor = n => MAPS.filter(m => n >= m.min && n <= m.max);
const defaultMap = n => n <= 4 ? 'classic' : n <= 6 ? 'wide' : 'huge';

// ---------------- Harita üretimi ----------------
function rowsCenters(rows) {
  const R = rows.length, out = [];
  rows.forEach((len, i) => { const y = (i - (R - 1) / 2) * 1.5; for (let c = 0; c < len; c++) out.push({ x: (c - (len - 1) / 2) * SQ3, y }); });
  return out;
}
function blob(size) {
  const D = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, -1], [-1, 1]], K = (q, r) => q + ',' + r, R = 7;
  const land = new Map([[K(0, 0), [0, 0]]]);
  const inR = (q, r) => Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r)) <= R;
  const cands = () => {
    const c = new Map();
    for (const [q, r] of land.values()) for (const [dq, dr] of D) {
      const a = q + dq, b = r + dr, k = K(a, b);
      if (land.has(k) || !inR(a, b)) continue;
      if (!c.has(k)) c.set(k, [a, b, 0, 0]);
      c.get(k)[2]++;
    }
    return [...c.values()];
  };
  while (land.size < size) {
    const arr = cands(); let tot = 0;
    for (const c of arr) { c[3] = Math.pow(c[2], 2.2) * (0.35 + Math.random()); tot += c[3]; }
    let x = Math.random() * tot, pick = arr[arr.length - 1];
    for (const c of arr) { x -= c[3]; if (x <= 0) { pick = c; break; } }
    land.set(K(pick[0], pick[1]), [pick[0], pick[1]]);
  }
  for (const c of cands()) if (c[2] >= 5) land.set(K(c[0], c[1]), [c[0], c[1]]);
  const pts = [...land.values()].map(([q, r]) => ({ x: SQ3 * (q + r / 2), y: 1.5 * r }));
  const xs = pts.map(p => p.x), ys = pts.map(p => p.y);
  const mx = (Math.min(...xs) + Math.max(...xs)) / 2, my = (Math.min(...ys) + Math.max(...ys)) / 2;
  return pts.map(p => ({ x: p.x - mx, y: p.y - my }));
}
function islesCenters(cfg) {
  const D = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, -1], [-1, 1]], K = (q, r) => q + ',' + r, R = cfg.R;
  const dist = (q, r) => Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r));
  for (let attempt = 0; attempt < 300; attempt++) {
    const isl = new Map(); let ok = true;
    const foreign = (q, r, idx) => D.some(([dq, dr]) => { const o = isl.get(K(q + dq, r + dr)); return o !== undefined && o !== idx; });
    const grow = (seed, size, idx) => {
      if (dist(...seed) > R - 1 || isl.has(K(...seed)) || foreign(seed[0], seed[1], idx)) return false;
      const cells = [seed]; isl.set(K(...seed), idx);
      while (cells.length < size) {
        const cand = new Map();
        for (const [q, r] of cells) for (const [dq, dr] of D) {
          const a = q + dq, b = r + dr, k = K(a, b);
          if (dist(a, b) > R - 1 || isl.has(k) || foreign(a, b, idx)) continue;
          if (!cand.has(k)) cand.set(k, [a, b, 0, 0]); cand.get(k)[2]++;
        }
        const arr = [...cand.values()]; if (!arr.length) return false;
        let tot = 0; for (const c of arr) { c[3] = Math.pow(c[2], 2) * (.4 + Math.random()); tot += c[3]; }
        let x = Math.random() * tot, pick = arr[arr.length - 1]; for (const c of arr) { x -= c[3]; if (x <= 0) { pick = c; break; } }
        cells.push([pick[0], pick[1]]); isl.set(K(pick[0], pick[1]), idx);
      }
      return true;
    };
    let idx = 0;
    const homes = cfg.home.length === 1 ? [[0, 0]] : [[-Math.ceil(R / 2), 0], [Math.ceil(R / 2), 0]];
    for (let i = 0; i < cfg.home.length && ok; i++) ok = grow(homes[i], cfg.home[i], idx++);
    if (!ok) continue;
    for (const sz of cfg.small) {
      let placed = false;
      for (let t = 0; t < 120 && !placed; t++) {
        const q = rnd(2 * R - 1) - (R - 1), r = rnd(2 * R - 1) - (R - 1); if (dist(q, r) > R - 1) continue;
        let near = false; for (const k of isl.keys()) { const [a, b] = k.split(',').map(Number); if (dist(a - q, b - r) <= (t < 70 ? 2 : 1)) { near = true; break; } }
        if (near) continue;
        const snap = new Map(isl);
        if (grow([q, r], sz, idx)) { placed = true; idx++; } else { isl.clear(); for (const [k, v] of snap) isl.set(k, v); }
      }
      if (!placed) { ok = false; break; }
    }
    if (!ok) continue;
    const out = [];
    for (let q = -R; q <= R; q++) for (let r = -R; r <= R; r++) { if (dist(q, r) > R) continue; const k = K(q, r); out.push({ x: SQ3 * (q + r / 2), y: 1.5 * r, sea: !isl.has(k), island: isl.has(k) ? isl.get(k) : -1 }); }
    return { cells: out, homeCount: cfg.home.length };
  }
  throw new Error('Takımada haritası üretilemedi');
}
function placeNumbers(tiles) {
  const landT = tiles.filter(t => t.terrain !== 'desert' && t.terrain !== 'sea');
  const cnt = lr(NUMW, landT.length), nums = [];
  cnt.forEach((c, i) => { for (let k = 0; k < c; k++) nums.push(NUMS[i]); });
  const hot = nums.filter(x => x === 6 || x === 8), cold = nums.filter(x => x !== 6 && x !== 8);
  const isHot = t => t.number === 6 || t.number === 8;
  for (let at = 0; at < 400; at++) {
    landT.forEach(t => { t.number = null; });
    const hs = shuffle(hot.slice()); let hi = 0;
    for (const t of shuffle(landT.slice())) { if (hi >= hs.length) break; if (t.nb.some(j => isHot(tiles[j]))) continue; t.number = hs[hi++]; }
    if (hi < hs.length && at < 399) continue;
    const rest = shuffle(cold.concat(hs.slice(hi))); let k = 0;
    for (const t of landT) if (t.number == null) t.number = rest[k++];
    const same = landT.filter(t => t.nb.some(j => tiles[j].number === t.number)).length;
    if (same > 2 && at < 300) continue;
    return;
  }
}
function buildBoard(mapId) {
  const map = MAPS.find(m => m.id === mapId) || MAPS[0];
  let C, home = [0];
  if (map.isles) { const r = islesCenters(map.isles); C = r.cells; home = [...Array(r.homeCount).keys()]; }
  else C = (map.rows ? rowsCenters(map.rows) : blob(map.blob)).map(c => ({ x: c.x, y: c.y, sea: false, island: 0 }));
  const n = C.filter(c => !c.sea).length, des = n <= 24 ? 1 : n <= 40 ? 2 : 3, landN = n - des;
  const tc = lr([4, 4, 4, 3, 3], landN);
  const terr = shuffle([...rep('forest', tc[0]), ...rep('pasture', tc[1]), ...rep('fields', tc[2]), ...rep('hills', tc[3]), ...rep('mountains', tc[4]), ...rep('desert', des)]);
  let ti = 0;
  const tiles = C.map((c, i) => ({ id: i, x: +c.x.toFixed(4), y: +c.y.toFixed(4), terrain: c.sea ? 'sea' : terr[ti++], number: null, verts: [], nb: [], island: c.island }));
  for (const a of tiles) for (const b of tiles) if (a !== b && Math.hypot(a.x - b.x, a.y - b.y) < SQ3 + 0.05) a.nb.push(b.id);
  if (map.isles && map.isles.gold) shuffle(tiles.filter(t => t.terrain !== 'sea' && t.terrain !== 'desert' && !home.includes(t.island))).slice(0, map.isles.gold).forEach(t => { t.terrain = 'gold'; });
  placeNumbers(tiles);
  const vertices = [], edges = [];
  const fv = (x, y) => {
    for (const v of vertices) if (Math.abs(v.x - x) < 0.02 && Math.abs(v.y - y) < 0.02) return v;
    const v = { id: vertices.length, x: +x.toFixed(4), y: +y.toFixed(4), tiles: [], adj: [], edges: [], building: null, port: null };
    vertices.push(v); return v;
  };
  for (const t of tiles) for (let i = 0; i < 6; i++) {
    const a = Math.PI / 180 * (60 * i - 30);
    const v = fv(t.x + Math.cos(a), t.y + Math.sin(a)); v.tiles.push(t.id); t.verts.push(v.id);
  }
  const fe = (a, b) => {
    for (const e of edges) if ((e.v1 === a && e.v2 === b) || (e.v1 === b && e.v2 === a)) return e;
    const e = { id: edges.length, v1: a, v2: b, road: -1, ship: -1, tiles: [] }; edges.push(e);
    vertices[a].edges.push(e.id); vertices[b].edges.push(e.id); vertices[a].adj.push(b); vertices[b].adj.push(a);
    return e;
  };
  for (const t of tiles) for (let i = 0; i < 6; i++) fe(t.verts[i], t.verts[(i + 1) % 6]).tiles.push(t.id);
  // limanlar: kıyı kenarlarına eşit aralıklı (en uzak nokta örneklemesi)
  const isSeaT = t => tiles[t].terrain === 'sea';
  const coast = edges.filter(e => e.tiles.filter(t => !isSeaT(t)).length === 1 && (e.tiles.length === 1 || e.tiles.some(isSeaT))).map(e => { const a = vertices[e.v1], b = vertices[e.v2]; return { e, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; });
  const np = map.isles ? Math.round(n * .3) : Math.max(4, Math.round(coast.length * 0.3));
  const chosen = [coast[rnd(coast.length)]];
  const share = (a, b) => a.e.v1 === b.e.v1 || a.e.v1 === b.e.v2 || a.e.v2 === b.e.v1 || a.e.v2 === b.e.v2;
  while (chosen.length < np) {
    let best = null, bd = -1;
    for (const m of coast) {
      if (chosen.includes(m) || chosen.some(c => share(c, m))) continue;
      const d = Math.min(...chosen.map(c => Math.hypot(c.x - m.x, c.y - m.y))) * (0.85 + Math.random() * 0.3);
      if (d > bd) { bd = d; best = m; }
    }
    if (!best) break; chosen.push(best);
  }
  const g = Math.round(chosen.length * 4 / 9), sp = [];
  while (sp.length < chosen.length - g) sp.push(...shuffle(RES.slice()));
  const types = shuffle([...rep('any', g), ...sp.slice(0, chosen.length - g)]);
  const ports = chosen.map((c, i) => {
    const t = tiles[c.e.tiles.find(x => !isSeaT(x))], dx = c.x - t.x, dy = c.y - t.y, d = Math.hypot(dx, dy);
    vertices[c.e.v1].port = types[i]; vertices[c.e.v2].port = types[i];
    return { type: types[i], v1: c.e.v1, v2: c.e.v2, ex: +c.x.toFixed(4), ey: +c.y.toFixed(4), x: +(c.x + dx / d * 0.62).toFixed(4), y: +(c.y + dy / d * 0.62).toFixed(4) };
  });
  return { id: Math.random().toString(36).slice(2, 9), mapId: map.id, sea: !!map.isles, home, tiles, vertices, edges, ports };
}

// ---------------- Oyun kurulumu ----------------
function createGame(o) {
  const n = o.players.length;
  const board = JSON.parse(JSON.stringify(o.board));
  const bankN = n <= 4 ? 19 : n <= 6 ? 24 : 30;
  const dk = n <= 4 ? [14, 5, 2, 2, 2] : n <= 6 ? [20, 5, 3, 3, 3] : [26, 6, 4, 4, 4];
  const des = board.tiles.find(t => t.terrain === 'desert');
  let pirate = -1;
  if (board.sea) { const open = board.tiles.filter(t => t.terrain === 'sea' && t.nb.every(j => board.tiles[j].terrain === 'sea')); const any = board.tiles.filter(t => t.terrain === 'sea'); pirate = (open.length ? open : any)[rnd((open.length ? open : any).length)].id; }
  const S = {
    v: 2, board, vpGoal: o.vpGoal || 10,
    players: o.players.map((p, i) => ({ id: i, name: p.name, color: p.color || COLORS[i].hex, bot: !!p.bot, res: zero(), dev: [], knights: 0, roadsLeft: 15, shipsLeft: board.sea ? 15 : 0, settlementsLeft: 5, citiesLeft: 4, roadLen: 0, bonusVP: 0, islands: [] })),
    bank: { wood: bankN, brick: bankN, wool: bankN, grain: bankN, ore: bankN },
    devDeck: shuffle([...rep('knight', dk[0]), ...rep('vp', dk[1]), ...rep('road', dk[2]), ...rep('plenty', dk[3]), ...rep('monopoly', dk[4])]),
    robber: des ? des.id : 0, pirate, phase: 'order', order: { need: [...Array(n).keys()], keys: {}, result: null }, history: [], shipMoved: false,
    setupOrder: [], setupIndex: 0, setupStep: 'settlement', lastSetupVertex: null,
    current: 0, turnNo: 0, rolled: false, dice: null, devPlayed: false, pending: null, offer: null,
    longestHolder: -1, armyHolder: -1, winner: -1, log: [], seq: 0, fx: null
  };
  log(S, `Oyun başladı: ${n} oyuncu, hedef ${S.vpGoal} puan. Kurulum: herkes sırayla 1 köy + 1 yol koyar, sonra ters sırayla bir tur daha (ikinci köy başlangıç kaynağı verir).`);
  log(S, '🎲 Başlangıç sırası için herkes zar atıyor: en yüksek atan ilk yerleşir.');
  return S;
}
const P = p => '@' + p + '@';
function log(S, t, priv) { S.log.push(priv ? { t, priv } : { t }); if (S.log.length > 220) S.log.splice(0, S.log.length - 220); }
function fx(S, item) { if (S._fx) S._fx.push(item); }

// ---------------- Yardımcılar (görünüm üzerinde de çalışır) ----------------
const handOf = (S, p) => { const Q = S.players[p]; return Q.res ? sumObj(Q.res) : (Q.handCount || 0); };
function has(S, p, cost) { const R = S.players[p].res; return !!R && RES.every(r => R[r] >= (cost[r] || 0)); }
function pay(S, p, cost) { const R = S.players[p].res; for (const r of RES) { const c = cost[r] || 0; R[r] -= c; S.bank[r] += c; } }
function vp(S, p, hidden) {
  let s = 0;
  for (const V of S.board.vertices) if (V.building && V.building.p === p) s += V.building.type === 'city' ? 2 : 1;
  if (S.longestHolder === p) s += 2; if (S.armyHolder === p) s += 2; s += S.players[p].bonusVP || 0;
  const d = S.players[p].dev; if (hidden && d) s += d.filter(c => c.type === 'vp').length;
  return s;
}
function tradeRatio(S, p, r) {
  let best = 4;
  for (const V of S.board.vertices) { if (!V.port || !V.building || V.building.p !== p) continue; if (V.port === r) return 2; if (V.port === 'any') best = 3; }
  return best;
}
const isSea = (S, t) => S.board.tiles[t].terrain === 'sea';
const vLand = (S, V) => V.tiles.some(t => !isSea(S, t));
const eLand = (S, E) => E.tiles.some(t => !isSea(S, t));
const eSea = (S, E) => E.tiles.some(t => isSea(S, t));
// setup: true → kurulum (deniz haritasında yalnız ana ada), 'any' → bağlantı aranmaz
function canPlaceSettlement(S, p, v, setup) {
  const V = S.board.vertices[v]; if (!V || V.building || !vLand(S, V)) return false;
  if (V.adj.some(a => S.board.vertices[a].building)) return false;
  if (setup === true) return !S.board.sea || V.tiles.some(t => !isSea(S, t) && S.board.home.includes(S.board.tiles[t].island));
  if (setup) return true;
  return V.edges.some(e => S.board.edges[e].road === p || S.board.edges[e].ship === p);
}
function canPlaceShip(S, p, e, setupV) {
  const E = S.board.edges[e]; if (!E || E.road !== -1 || E.ship >= 0 || !eSea(S, E)) return false;
  if (S.pirate >= 0 && E.tiles.includes(S.pirate)) return false; // korsanın yanına gemi konamaz
  if (setupV != null) return E.v1 === setupV || E.v2 === setupV;
  for (const v of [E.v1, E.v2]) {
    const V = S.board.vertices[v];
    if (V.building) { if (V.building.p === p) return true; continue; }
    if (V.edges.some(x => x !== e && S.board.edges[x].ship === p)) return true;
  }
  return false;
}
function canPlaceRoad(S, p, e, setupV) {
  const E = S.board.edges[e]; if (!E || E.road !== -1 || E.ship >= 0 || !eLand(S, E)) return false;
  if (setupV != null) return E.v1 === setupV || E.v2 === setupV;
  for (const v of [E.v1, E.v2]) {
    const V = S.board.vertices[v];
    if (V.building) { if (V.building.p === p) return true; continue; }
    if (V.edges.some(x => x !== e && S.board.edges[x].road === p)) return true;
  }
  return false;
}
const validRoadEdges = (S, p) => S.players[p].roadsLeft > 0 ? S.board.edges.filter(e => canPlaceRoad(S, p, e.id)).map(e => e.id) : [];
const validShipEdges = (S, p) => (S.players[p].shipsLeft || 0) > 0 ? S.board.edges.filter(e => canPlaceShip(S, p, e.id)).map(e => e.id) : [];
const settlementSpots = (S, p) => S.board.vertices.filter(V => canPlaceSettlement(S, p, V.id, false)).map(V => V.id);
const ownSettlements = (S, p) => S.board.vertices.filter(V => V.building && V.building.p === p && V.building.type === 'settlement').map(V => V.id);
function canPlayDev(S, p, type) {
  if (S.phase !== 'main' || S.current !== p || S.devPlayed || type === 'vp' || !DEV_TR[type]) return false;
  const d = S.players[p].dev; if (!d || !d.some(c => c.type === type && c.turn < S.turnNo)) return false;
  if (type === 'road' && !validRoadEdges(S, p).length && !validShipEdges(S, p).length) return false;
  if (type === 'plenty' && sumObj(S.bank) < 2) return false;
  return true;
}
function victimsAt(S, t, p) {
  const s = new Set();
  for (const v of S.board.tiles[t].verts) { const b = S.board.vertices[v].building; if (b && b.p !== p && handOf(S, b.p) > 0) s.add(b.p); }
  return [...s];
}
function longestRoadFor(S, p) {
  let best = 0; const used = new Set(), B = S.board;
  const kind = E => E.road === p ? 'r' : E.ship === p ? 's' : null;
  const dfs = (v, len, lt) => {
    if (len > best) best = len;
    const V = B.vertices[v];
    if (len > 0 && V.building && V.building.p !== p) return;
    const mine = V.building && V.building.p === p;
    for (const e of V.edges) {
      const E = B.edges[e], k = kind(E); if (!k || used.has(e)) continue;
      if (lt && k !== lt && !mine) continue; // yol ile gemi ancak köy/şehirde birleşir
      used.add(e); dfs(E.v1 === v ? E.v2 : E.v1, len + 1, k); used.delete(e);
    }
  };
  for (const E of B.edges) if (kind(E)) { dfs(E.v1, 0, null); dfs(E.v2, 0, null); }
  return best;
}
function updateLongest(S) {
  const lens = S.players.map(Q => (Q.roadLen = longestRoadFor(S, Q.id)));
  const max = Math.max(...lens), h = S.longestHolder, c = lens.map((l, i) => i).filter(i => lens[i] === max);
  let nh;
  if (max < 5) nh = -1; else if (h >= 0 && lens[h] === max) nh = h; else if (c.length === 1) nh = c[0]; else nh = -1;
  if (nh !== h) { S.longestHolder = nh; log(S, nh >= 0 ? `🛣️ ${P(nh)} En Uzun Yol'u aldı (${max} parça, +2 puan)` : '🛣️ En Uzun Yol artık kimsede değil'); }
}
function updateArmy(S, p) {
  const Q = S.players[p], h = S.armyHolder;
  if (Q.knights >= 3 && h !== p && (h < 0 || Q.knights > S.players[h].knights)) { S.armyHolder = p; log(S, `⚔️ ${P(p)} En Büyük Ordu'yu aldı (+2 puan)`); }
}
function placeRoad(S, p, e, free) {
  S.board.edges[e].road = p; S.players[p].roadsLeft--;
  fx(S, { k: 'build', what: 'road', at: e, p });
  if (S.phase !== 'setup') log(S, `🛣️ ${P(p)} yol yaptı${free ? ' (bedava)' : ''}`);
  updateLongest(S);
}
function placeShip(S, p, e, free) {
  S.board.edges[e].ship = p; S.board.edges[e].shipTurn = S.turnNo; S.players[p].shipsLeft--;
  fx(S, { k: 'build', what: 'ship', at: e, p });
  if (S.phase !== 'setup') log(S, `⛵ ${P(p)} gemi yaptı${free ? ' (bedava)' : ''}`);
  updateLongest(S);
}
function placeSettlement(S, p, v) {
  const V = S.board.vertices[v], Q = S.players[p];
  V.building = { p, type: 'settlement' }; Q.settlementsLeft--;
  fx(S, { k: 'build', what: 'settlement', at: v, p });
  log(S, `🏠 ${P(p)} köy kurdu`);
  const lt = V.tiles.map(t => S.board.tiles[t]).find(T => T.terrain !== 'sea'), isl = lt ? lt.island : -1;
  if (!Q.islands) Q.islands = [];
  if (isl >= 0 && !Q.islands.includes(isl)) {
    Q.islands.push(isl);
    if (S.board.sea && !S.board.home.includes(isl)) { Q.bonusVP = (Q.bonusVP || 0) + 2; fx(S, { k: 'island', at: v, p }); log(S, `🏝️ ${P(p)} yeni bir adaya ilk köyünü kurdu: +2 puan!`); }
  }
  updateLongest(S);
}
function produce(S, sum) {
  const n = S.players.length, dem = {}; RES.forEach(r => { dem[r] = rep(0, n); });
  const src = {}; RES.forEach(r => { src[r] = []; }); const gold = {};
  for (const T of S.board.tiles) {
    if (T.number !== sum || T.id === S.robber) continue;
    if (T.terrain === 'gold') { for (const v of T.verts) { const b = S.board.vertices[v].building; if (b) { const k = b.type === 'city' ? 2 : 1; gold[b.p] = (gold[b.p] || 0) + k; fx(S, { k: 'gold', t: T.id, p: b.p, n: k }); } } continue; }
    const r = TRES[T.terrain];
    for (const v of T.verts) { const b = S.board.vertices[v].building; if (b) { const k = b.type === 'city' ? 2 : 1; dem[r][b.p] += k; src[r].push({ t: T.id, p: b.p, n: k }); } }
  }
  const got = S.players.map(() => zero());
  for (const r of RES) {
    const d = dem[r], tot = d.reduce((a, b) => a + b, 0); if (!tot) continue;
    const who = d.map((x, i) => i).filter(i => d[i] > 0);
    if (tot <= S.bank[r]) who.forEach(i => { got[i][r] += d[i]; });
    else if (who.length === 1) got[who[0]][r] += S.bank[r];
    else { log(S, `⚠️ Bankada yeterli ${RTR[r]} yok — kimse alamadı`); continue; }
    who.forEach(i => { S.players[i].res[r] += got[i][r]; S.bank[r] -= got[i][r]; });
    for (const s of src[r]) fx(S, { k: 'prod', t: s.t, r, p: s.p, n: s.n });
  }
  const parts = got.map((o, i) => sumObj(o) ? `${P(i)} +${fmtRes(o)}` : null).filter(Boolean);
  log(S, parts.length ? `📦 ${parts.join(' · ')}` : (Object.keys(gold).length ? '📦 Kaynak yok, ama altın var!' : '📦 Kimse kaynak alamadı'));
  return { got, gold };
}
function pirateVictims(S, t, p) {
  const s = new Set();
  for (const E of S.board.edges) if (E.ship >= 0 && E.ship !== p && E.tiles.includes(t) && handOf(S, E.ship) > 0) s.add(E.ship);
  return [...s];
}
function shipOpen(S, p, E) {
  return [E.v1, E.v2].some(v => { const V = S.board.vertices[v]; if (V.building && V.building.p === p) return false; return !V.edges.some(x => x !== E.id && S.board.edges[x].ship === p); });
}
function movableShips(S, p) {
  return S.board.edges.filter(E => E.ship === p && !(S.pirate >= 0 && E.tiles.includes(S.pirate)) && E.shipTurn !== S.turnNo && shipOpen(S, p, E)).map(E => E.id);
}
function shipMoveTargets(S, p, from) {
  const E = S.board.edges[from]; if (!E || E.ship !== p) return [];
  E.ship = -1; const out = S.board.edges.filter(x => x.id !== from && canPlaceShip(S, p, x.id)).map(x => x.id); E.ship = p; return out;
}
function doSteal(S, p, v) {
  const R = S.players[v].res, pool = [];
  RES.forEach(r => { for (let i = 0; i < R[r]; i++) pool.push(r); });
  if (!pool.length) return;
  const r = pool[rnd(pool.length)]; R[r]--; S.players[p].res[r]++;
  const txt = `🫳 ${P(p)}, ${P(v)} oyuncusundan 1 kart çaldı`, sec = `🫳 ${P(p)}, ${P(v)} oyuncusundan 1${RIC[r]} ${RTR[r]} çaldı`;
  log(S, txt, { [p]: sec, [v]: sec });
}
function startTurn(S) {
  S.turnNo++; S.rolled = false; S.devPlayed = false; S.pending = null; S.offer = null; S.shipMoved = false;
  log(S, `— Sıra: ${P(S.current)} —`);
}
function checkWin(S) {
  if (S.phase !== 'main') return;
  const p = S.current;
  if (vp(S, p, true) >= S.vpGoal) { S.phase = 'over'; S.winner = p; S.pending = null; S.offer = null; log(S, `🏆 ${P(p)} ${vp(S, p, true)} puanla kazandı!`); }
}

// ---------------- Eylemler ----------------
const isInt = (x, n) => Number.isInteger(x) && x >= 0 && x < n;
const isRes = r => RES.includes(r);
function cleanCounts(o, max) {
  if (!o || typeof o !== 'object') return null; const c = zero();
  for (const r of RES) { const v = o[r] == null ? 0 : o[r]; if (!Number.isInteger(v) || v < 0 || v > (max || 99)) return null; c[r] = v; }
  return c;
}
const myMain = (S, p) => S.phase === 'main' && S.current === p && !S.pending;
const H = {
  orderRoll(S, p) {
    const O = S.order; if (S.phase !== 'order' || !O || !O.need.includes(p)) return 'Şu an sıra zarı atman gerekmiyor.';
    const d1 = die(), d2 = die(); (O.keys[p] || (O.keys[p] = [])).push(d1 + d2); O.need = O.need.filter(x => x !== p);
    S.dice = [d1, d2]; fx(S, { k: 'dice', d: [d1, d2] }); log(S, `🎲 ${P(p)} sıra zarı: ${d1} + ${d2} = ${d1 + d2}`);
    if (O.need.length) return;
    const n = S.players.length, key = q => O.keys[q] || [], cmp = (a, b) => { const A = key(a), B = key(b); for (let i = 0; i < Math.max(A.length, B.length); i++) { const d = (B[i] || 0) - (A[i] || 0); if (d) return d; } return 0; };
    const ord = [...Array(n).keys()].sort(cmp), tied = new Set();
    for (let i = 0; i + 1 < n; i++) if (cmp(ord[i], ord[i + 1]) === 0) { tied.add(ord[i]); tied.add(ord[i + 1]); }
    if (tied.size) { O.need = [...tied]; log(S, `🤝 Berabere: ${O.need.map(P).join(', ')} tekrar atıyor.`); return; }
    O.result = ord.map(q => ({ p: q, key: key(q).slice() }));
    S.setupOrder = ord.concat(ord.slice().reverse()); S.phase = 'setup'; S.current = ord[0]; S.setupIndex = 0;
    log(S, `📋 Yerleşim sırası: ${ord.map(P).join(' → ')}`);
  },
  setupSettlement(S, p, a) {
    if (S.phase !== 'setup' || S.current !== p || S.setupStep !== 'settlement') return 'Şu an köy koyma sırası sende değil.';
    if (!isInt(a.v, S.board.vertices.length) || !canPlaceSettlement(S, p, a.v, true)) return 'Buraya köy konamaz (komşu köşeler boş olmalı).';
    placeSettlement(S, p, a.v); S.lastSetupVertex = a.v; S.setupStep = 'road';
    if (S.setupIndex >= S.players.length) {
      const g = zero();
      for (const t of S.board.vertices[a.v].tiles) { const r = TRES[S.board.tiles[t].terrain]; if (r && S.bank[r] > 0) { S.bank[r]--; S.players[p].res[r]++; g[r]++; } }
      if (sumObj(g)) log(S, `📦 ${P(p)} başlangıç kaynağı: ${fmtRes(g)}`);
    }
  },
  setupRoad(S, p, a) {
    if (S.phase !== 'setup' || S.current !== p || S.setupStep !== 'road') return 'Şu an yol koyma sırası sende değil.';
    if (!isInt(a.e, S.board.edges.length)) return 'Geçersiz kenar.';
    if (a.kind === 'ship') { if (!canPlaceShip(S, p, a.e, S.lastSetupVertex)) return 'Gemi, yeni köyüne bitişik bir deniz kenarında olmalı.'; placeShip(S, p, a.e, true); }
    else { if (!canPlaceRoad(S, p, a.e, S.lastSetupVertex)) return 'Yol, yeni köyüne bitişik olmalı.'; placeRoad(S, p, a.e, true); }
    S.setupIndex++; S.setupStep = 'settlement';
    if (S.setupIndex >= S.setupOrder.length) { S.phase = 'main'; S.current = S.setupOrder[0]; log(S, 'Kurulum bitti — oyun başlıyor!'); startTurn(S); }
    else S.current = S.setupOrder[S.setupIndex];
  },
  roll(S, p) {
    if (!myMain(S, p) || S.rolled) return 'Şu an zar atamazsın.';
    const d1 = die(), d2 = die(), s = d1 + d2; S.dice = [d1, d2]; S.rolled = true;
    fx(S, { k: 'dice', d: [d1, d2] });
    log(S, `🎲 ${P(p)} zar attı: ${d1} + ${d2} = ${s}`);
    if (s === 7) {
      const need = {}; S.players.forEach(Q => { const h = sumObj(Q.res); if (h > 7) need[Q.id] = Math.floor(h / 2); });
      log(S, '🦹 7 geldi! Hırsız harekete geçiyor.');
      if (Object.keys(need).length) { S.pending = { kind: 'discard', need }; log(S, `🗑️ Kart atması gerekenler: ${Object.keys(need).map(q => P(+q) + ' (' + need[q] + ')').join(', ')}`); }
      else S.pending = { kind: 'robber' };
      S.history.push({ turn: S.turnNo, p, d: [d1, d2], s, gains: {}, gold: {} });
    } else {
      const r = produce(S, s), h = { turn: S.turnNo, p, d: [d1, d2], s, gains: {}, gold: {} };
      r.got.forEach((o, i) => { if (sumObj(o)) h.gains[i] = o; });
      S.history.push(h);
      const need = {}; for (const q of Object.keys(r.gold)) { const k = Math.min(r.gold[q], sumObj(S.bank)); if (k > 0) need[q] = k; }
      if (Object.keys(need).length) { S.pending = { kind: 'gold', need }; log(S, `✨ Altın nehri: ${Object.keys(need).map(q => P(+q) + ' (' + need[q] + ')').join(', ')} istediği kaynağı seçiyor`); }
    }
    if (S.history.length > 24) S.history.shift();
  },
  pickGold(S, p, a) {
    const pd = S.pending; if (!pd || pd.kind !== 'gold' || pd.need[p] == null) return 'Seçecek altının yok.';
    const n = Math.min(pd.need[p], sumObj(S.bank));
    if (!Array.isArray(a.res) || a.res.length !== n || !a.res.every(isRes)) return `${n} kaynak seçmelisin.`;
    const c = zero(); a.res.forEach(r => c[r]++); if (RES.some(r => c[r] > S.bank[r])) return 'Bankada o kadar kaynak yok.';
    RES.forEach(r => { S.bank[r] -= c[r]; S.players[p].res[r] += c[r]; });
    const h = S.history[S.history.length - 1]; if (h) h.gold[p] = c;
    log(S, `✨ ${P(p)} altınla aldı: ${fmtRes(c)}`); delete pd.need[p];
    if (!Object.keys(pd.need).length) S.pending = null;
  },
  discard(S, p, a) {
    const pd = S.pending; if (!pd || pd.kind !== 'discard' || pd.need[p] == null) return 'Kart atman gerekmiyor.';
    const c = cleanCounts(a.cards); if (!c) return 'Geçersiz seçim.';
    const R = S.players[p].res; if (RES.some(r => c[r] > R[r])) return 'Elinde o kadar kart yok.';
    if (sumObj(c) !== pd.need[p]) return `Tam ${pd.need[p]} kart seçmelisin.`;
    RES.forEach(r => { R[r] -= c[r]; S.bank[r] += c[r]; }); delete pd.need[p];
    log(S, `🗑️ ${P(p)} ${sumObj(c)} kart attı`, { [p]: `🗑️ ${P(p)} ${sumObj(c)} kart attı: ${fmtRes(c)}` });
    if (!Object.keys(pd.need).length) S.pending = { kind: 'robber' };
  },
  moveRobber(S, p, a) {
    if (!S.pending || S.pending.kind !== 'robber' || S.current !== p) return 'Şu an hırsızı taşıyamazsın.';
    if (!isInt(a.t, S.board.tiles.length)) return 'Geçersiz arazi.';
    const T = S.board.tiles[a.t]; let vs;
    if (T.terrain === 'sea') {
      if (S.pirate < 0 || a.t === S.pirate) return 'Korsanı başka bir deniz alanına taşımalısın.';
      S.pirate = a.t; fx(S, { k: 'pirate', t: a.t }); log(S, `🏴‍☠️ ${P(p)} korsan gemisini taşıdı`); vs = pirateVictims(S, a.t, p);
    } else {
      if (a.t === S.robber) return 'Hırsızı başka bir araziye taşımalısın.';
      S.robber = a.t; fx(S, { k: 'robber', t: a.t });
      log(S, `🦹 ${P(p)} hırsızı ${TNAME[T.terrain]}${T.number ? ' (' + T.number + ')' : ''} arazisine taşıdı`); vs = victimsAt(S, a.t, p);
    }
    if (!vs.length) S.pending = null;
    else if (vs.length === 1) { doSteal(S, p, vs[0]); S.pending = null; }
    else S.pending = { kind: 'steal', victims: vs };
  },
  steal(S, p, a) {
    if (!S.pending || S.pending.kind !== 'steal' || S.current !== p) return 'Şu an kart çalamazsın.';
    if (!S.pending.victims.includes(a.victim)) return 'Bu oyuncudan çalamazsın.';
    doSteal(S, p, a.victim); S.pending = null;
  },
  build(S, p, a) {
    if (!myMain(S, p) || !S.rolled) return S.current === p && !S.rolled ? 'Önce zar atmalısın.' : 'Şu an inşa edemezsin.';
    const Q = S.players[p];
    if (a.what === 'road') {
      if (!isInt(a.at, S.board.edges.length) || !canPlaceRoad(S, p, a.at)) return 'Buraya yol yapılamaz.';
      if (Q.roadsLeft <= 0) return 'Yol stoğun bitti.'; if (!has(S, p, COST.road)) return 'Kaynağın yetmiyor.';
      pay(S, p, COST.road); placeRoad(S, p, a.at, false);
    } else if (a.what === 'ship') {
      if (!isInt(a.at, S.board.edges.length) || !canPlaceShip(S, p, a.at)) return 'Buraya gemi konamaz (deniz kenarı olmalı ve köyüne/gemine bağlanmalı).';
      if ((Q.shipsLeft || 0) <= 0) return 'Gemi stoğun bitti.'; if (!has(S, p, COST.ship)) return 'Kaynağın yetmiyor.';
      pay(S, p, COST.ship); placeShip(S, p, a.at, false);
    } else if (a.what === 'settlement') {
      if (!isInt(a.at, S.board.vertices.length) || !canPlaceSettlement(S, p, a.at, false)) return 'Buraya köy kurulamaz.';
      if (Q.settlementsLeft <= 0) return 'Köy stoğun bitti.'; if (!has(S, p, COST.settlement)) return 'Kaynağın yetmiyor.';
      pay(S, p, COST.settlement); placeSettlement(S, p, a.at);
    } else if (a.what === 'city') {
      const V = isInt(a.at, S.board.vertices.length) && S.board.vertices[a.at];
      if (!V || !V.building || V.building.p !== p || V.building.type !== 'settlement') return 'Şehir sadece kendi köyünün yerine kurulur.';
      if (Q.citiesLeft <= 0) return 'Şehir stoğun bitti.'; if (!has(S, p, COST.city)) return 'Kaynağın yetmiyor.';
      pay(S, p, COST.city); V.building.type = 'city'; Q.citiesLeft--; Q.settlementsLeft++;
      fx(S, { k: 'build', what: 'city', at: a.at, p }); log(S, `🏰 ${P(p)} şehir kurdu`);
    } else return 'Geçersiz inşa.';
  },
  buyDev(S, p) {
    if (!myMain(S, p) || !S.rolled) return 'Şu an kart alamazsın.';
    if (!S.devDeck.length) return 'Gelişim kartı kalmadı.'; if (!has(S, p, COST.dev)) return 'Kaynağın yetmiyor.';
    pay(S, p, COST.dev); const t = S.devDeck.pop(); S.players[p].dev.push({ type: t, turn: S.turnNo });
    log(S, `📜 ${P(p)} gelişim kartı aldı`, { [p]: `📜 ${P(p)} gelişim kartı aldı: ${DEV_TR[t]}` });
  },
  playDev(S, p, a) {
    if (S.phase !== 'main' || S.current !== p || S.pending) return 'Şu an kart oynayamazsın.';
    if (!canPlayDev(S, p, a.card)) return 'Bu kartı şu an oynayamazsın (yeni aldığın kart bir sonraki turda oynanır, turda en fazla 1 kart).';
    if (a.card === 'plenty') {
      if (!Array.isArray(a.res) || a.res.length !== 2 || !a.res.every(isRes)) return 'İki kaynak seç.';
      const nd = zero(); a.res.forEach(r => nd[r]++); if (RES.some(r => nd[r] > S.bank[r])) return 'Bankada o kadar kaynak yok.';
    }
    if (a.card === 'monopoly' && !isRes(a.res)) return 'Bir kaynak seç.';
    const Q = S.players[p], i = Q.dev.findIndex(c => c.type === a.card && c.turn < S.turnNo);
    Q.dev.splice(i, 1); S.devPlayed = true; log(S, `✨ ${P(p)} ${DEV_TR[a.card]} kartı oynadı`);
    if (a.card === 'knight') { Q.knights++; updateArmy(S, p); S.pending = { kind: 'robber' }; }
    else if (a.card === 'road') S.pending = { kind: 'roadBuilding', left: Math.min(2, Q.roadsLeft + (Q.shipsLeft || 0)) };
    else if (a.card === 'plenty') { const g = zero(); a.res.forEach(r => { Q.res[r]++; S.bank[r]--; g[r]++; }); log(S, `🎁 ${P(p)} bankadan aldı: ${fmtRes(g)}`); }
    else if (a.card === 'monopoly') {
      let tot = 0; for (const O of S.players) { if (O.id === p) continue; tot += O.res[a.res]; O.res[a.res] = 0; }
      Q.res[a.res] += tot; log(S, `💰 ${P(p)} tekelle ${tot}${RIC[a.res]} topladı`);
    }
  },
  freeRoad(S, p, a) {
    const pd = S.pending; if (!pd || pd.kind !== 'roadBuilding' || S.current !== p) return 'Bedava yol hakkın yok.';
    if (!isInt(a.e, S.board.edges.length)) return 'Geçersiz kenar.';
    if (a.kind === 'ship') { if (!canPlaceShip(S, p, a.e) || (S.players[p].shipsLeft || 0) <= 0) return 'Buraya gemi konamaz.'; placeShip(S, p, a.e, true); }
    else { if (!canPlaceRoad(S, p, a.e) || S.players[p].roadsLeft <= 0) return 'Buraya yol yapılamaz.'; placeRoad(S, p, a.e, true); }
    pd.left--;
    if (pd.left <= 0 || (!validRoadEdges(S, p).length && !validShipEdges(S, p).length)) S.pending = null;
  },
  skipFree(S, p) { if (!S.pending || S.pending.kind !== 'roadBuilding' || S.current !== p) return 'Geçersiz.'; S.pending = null; },
  bankTrade(S, p, a) {
    if (!myMain(S, p) || !S.rolled) return 'Önce zar atmalısın.';
    if (!isRes(a.give) || !isRes(a.get) || a.give === a.get) return 'Geçersiz takas.';
    const ra = tradeRatio(S, p, a.give), R = S.players[p].res;
    if (R[a.give] < ra) return `${ra} ${RTR[a.give]} gerekiyor.`; if (S.bank[a.get] < 1) return 'Bankada o kaynak kalmadı.';
    R[a.give] -= ra; S.bank[a.give] += ra; S.bank[a.get]--; R[a.get]++;
    if (ra < 4) { const want = ra === 2 ? a.give : 'any', port = S.board.ports.findIndex(P => P.type === want && [P.v1, P.v2].some(v => { const b = S.board.vertices[v].building; return b && b.p === p; })); fx(S, { k: 'trade', p, give: a.give, n: ra, get: a.get, port }); }
    log(S, `🔁 ${P(p)} ${ra === 4 ? 'bankayla' : 'limanda'} takas yaptı: ${ra}${RIC[a.give]} → 1${RIC[a.get]}`);
  },
  offer(S, p, a) {
    if (!myMain(S, p) || !S.rolled) return 'Önce zar atmalısın.';
    const give = cleanCounts(a.give, 19), want = cleanCounts(a.want, 19);
    if (!give || !want || !sumObj(give) || !sumObj(want) || RES.some(r => give[r] && want[r])) return 'Teklif geçersiz.';
    if (!has(S, p, give)) return 'Verdiğin kaynaklar elinde yok.';
    S.offer = { from: p, give, want, resp: {} };
    log(S, `🤝 ${P(p)} teklif ediyor: ${fmtRes(give)} verir, ${fmtRes(want)} ister`);
  },
  respond(S, p, a) {
    const O = S.offer; if (!O || O.from === p || S.phase !== 'main') return 'Yanıt verilecek teklif yok.';
    if (a.accept && !has(S, p, O.want)) return 'İstenen kaynaklar elinde yok.';
    O.resp[p] = !!a.accept;
  },
  confirmTrade(S, p, a) {
    const O = S.offer; if (!O || O.from !== p || !myMain(S, p)) return 'Onaylanacak teklif yok.';
    if (!isInt(a.with, S.players.length) || O.resp[a.with] !== true) return 'Bu oyuncu teklifi kabul etmedi.';
    if (!has(S, p, O.give)) return 'Verdiğin kaynaklar artık elinde yok.';
    if (!has(S, a.with, O.want)) { O.resp[a.with] = false; return 'Karşı tarafın kaynakları artık yetmiyor.'; }
    const A = S.players[p].res, B = S.players[a.with].res;
    for (const r of RES) { A[r] -= O.give[r]; B[r] += O.give[r]; B[r] -= O.want[r]; A[r] += O.want[r]; }
    log(S, `🤝 ${P(p)} ⇄ ${P(a.with)}: ${fmtRes(O.give)} karşılığında ${fmtRes(O.want)}`); S.offer = null;
  },
  moveShip(S, p, a) {
    if (!myMain(S, p) || !S.rolled) return 'Önce zar atmalısın.';
    if (!S.board.sea) return 'Bu haritada gemi yok.'; if (S.shipMoved) return 'Bu tur zaten bir gemi taşıdın.';
    if (!isInt(a.from, S.board.edges.length) || !isInt(a.to, S.board.edges.length)) return 'Geçersiz kenar.';
    if (!movableShips(S, p).includes(a.from)) return 'Bu gemi taşınamaz (açık rotanın ucunda olmalı, bu tur yapılmamış ve korsanın yanında olmamalı).';
    if (!shipMoveTargets(S, p, a.from).includes(a.to)) return 'Gemi oraya taşınamaz.';
    const A = S.board.edges[a.from], B = S.board.edges[a.to]; B.ship = p; B.shipTurn = A.shipTurn; A.ship = -1; S.shipMoved = true;
    fx(S, { k: 'build', what: 'ship', at: a.to, p }); log(S, `⛵ ${P(p)} bir gemisini taşıdı`); updateLongest(S);
  },
  cancelOffer(S, p) { if (!S.offer || S.offer.from !== p) return 'Teklif yok.'; S.offer = null; },
  endTurn(S, p) {
    if (!myMain(S, p) || !S.rolled) return S.current === p && !S.rolled ? 'Önce zar atmalısın.' : 'Şu an turu bitiremezsin.';
    S.offer = null; S.current = (S.current + 1) % S.players.length; startTurn(S);
  }
};
function act(S, p, a) {
  if (!a || typeof a !== 'object' || typeof a.type !== 'string' || !Object.prototype.hasOwnProperty.call(H, a.type)) return 'Bilinmeyen eylem.';
  if (S.phase === 'over') return 'Oyun bitti.';
  if (!isInt(p, S.players.length)) return 'Geçersiz oyuncu.';
  S._fx = [];
  let err;
  try { err = H[a.type](S, p, a); } catch (e) { err = 'Hata: ' + e.message; }
  const items = S._fx; delete S._fx;
  if (err) return err;
  S.seq++; S.fx = { seq: S.seq, items };
  checkWin(S);
  return null;
}
function whoMustAct(S) {
  if (S.phase === 'over') return [];
  if (S.phase === 'order') return S.order.need.slice();
  const pd = S.pending;
  if (pd && (pd.kind === 'discard' || pd.kind === 'gold')) return Object.keys(pd.need).map(Number);
  const out = [S.current];
  if (S.offer) S.players.forEach(Q => { if (Q.id !== S.offer.from && S.offer.resp[Q.id] === undefined) out.push(Q.id); });
  return out;
}
function view(S, p) {
  const V = JSON.parse(JSON.stringify(S));
  V.me = p; V.devDeck = S.devDeck.length;
  V.players.forEach(Q => {
    Q.handCount = sumObj(Q.res); Q.devCount = Q.dev.length;
    if (Q.id !== p && S.phase !== 'over') { Q.res = null; Q.dev = null; }
  });
  V.log = S.log.map(e => (e.priv && e.priv[p] != null) ? e.priv[p] : e.t);
  return V;
}

function staticBoard(b) { const c = JSON.parse(JSON.stringify(b)); c.vertices.forEach(V => { V.building = null; }); c.edges.forEach(E => { E.road = -1; E.ship = -1; }); return c; }
function packBoard(b) { return { id: b.id, v: b.vertices.filter(V => V.building).map(V => [V.id, V.building.p, V.building.type === 'city' ? 1 : 0]), r: b.edges.filter(E => E.road >= 0).map(E => [E.id, E.road]), s: b.edges.filter(E => E.ship >= 0).map(E => [E.id, E.ship, E.shipTurn || 0]) }; }
function unpackBoard(st, pk) {
  const c = JSON.parse(JSON.stringify(st));
  for (const [v, p, ci] of pk.v) c.vertices[v].building = { p, type: ci ? 'city' : 'settlement' };
  for (const [e, p] of pk.r) c.edges[e].road = p; for (const [e, p, tn] of pk.s) { c.edges[e].ship = p; c.edges[e].shipTurn = tn; } return c;
}
const Engine = {
  RES, RTR, RIC, TRES, TNAME, COST, PIPS, DEV_TR, DEV_DESC, COLORS, MAPS, SQ3, colorName, staticBoard, packBoard, unpackBoard,
  canPlaceShip, validShipEdges, eLand, eSea, vLand, movableShips, shipMoveTargets, pirateVictims,
  zero, sumObj, fmtRes, shuffle, rnd, mapsFor, defaultMap, buildBoard, createGame, act, whoMustAct, view,
  handOf, has, vp, tradeRatio, canPlaceSettlement, canPlaceRoad, validRoadEdges, settlementSpots, ownSettlements, canPlayDev, victimsAt, longestRoadFor
};
if (typeof module !== 'undefined' && module.exports) module.exports = Engine; else root.Engine = Engine;
})(typeof window !== 'undefined' ? window : globalThis);
