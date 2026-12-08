// Ada Kolonileri — botlar. decide(S,p) tam durumu görür ve tek bir eylem döndürür.
(function (root) {
'use strict';
const E = (typeof module !== 'undefined' && module.exports) ? require('./engine.js') : root.Engine;
const { RES, COST, PIPS, TRES } = E;
const RW = { wood: 1, brick: 1, wool: .85, grain: 1.05, ore: 1.05 };
const pick = a => a[Math.floor(Math.random() * a.length)];

function productionOf(S, p) {
  const o = E.zero();
  for (const V of S.board.vertices) {
    const b = V.building; if (!b || b.p !== p) continue;
    for (const t of V.tiles) { const T = S.board.tiles[t], r = TRES[T.terrain]; if (r) o[r] += PIPS[T.number] * (b.type === 'city' ? 2 : 1); }
  }
  return o;
}
function vertexScore(S, v, p, prod) {
  const V = S.board.vertices[v]; prod = prod || productionOf(S, p);
  let s = 0; const seen = new Set();
  for (const t of V.tiles) {
    const T = S.board.tiles[t], r = TRES[T.terrain];
    if (T.terrain === 'gold') { s += PIPS[T.number] * 1.35 * (t === S.robber ? .6 : 1); continue; }
    if (!r) continue;
    let w = PIPS[T.number] * RW[r]; if (prod[r] < 3) w *= 1.25; if (t === S.robber) w *= .6;
    s += w; seen.add(r);
  }
  s += seen.size * .8;
  if (V.port) s += V.port === 'any' ? 1.2 : (prod[V.port] >= 5 ? 2.5 : .5);
  return s;
}
function setupVertex(S, p) {
  let best = null, bs = -1; const prod = productionOf(S, p);
  for (const V of S.board.vertices) { if (!E.canPlaceSettlement(S, p, V.id, true)) continue; const s = vertexScore(S, V.id, p, prod) + Math.random() * .6; if (s > bs) { bs = s; best = V.id; } }
  return best;
}
function setupRoad(S, p, v) {
  let best = null, bs = -1;
  for (const e of S.board.vertices[v].edges) {
    if (!E.canPlaceRoad(S, p, e, v)) continue;
    const Ed = S.board.edges[e], u = Ed.v1 === v ? Ed.v2 : Ed.v1; let s = 0;
    for (const w of S.board.vertices[u].adj) if (w !== v && E.canPlaceSettlement(S, p, w, true)) s = Math.max(s, vertexScore(S, w, p));
    s += Math.random() * .5; if (s > bs) { bs = s; best = e; }
  }
  return best;
}
// Genişleme planı: kara (yol) ya da deniz (gemi) üzerinden en iyi yeni köy yerine giden ilk kenar
function plan(S, p, ship) {
  const Q = S.players[p]; if ((ship ? (Q.shipsLeft || 0) : Q.roadsLeft) <= 0) return null;
  const B = S.board, dist = new Map(), first = new Map(), q = [], maxD = ship ? 7 : 3;
  for (const V of B.vertices) {
    const b = V.building; if (b && b.p !== p) continue;
    if ((b && b.p === p) || V.edges.some(e => (ship ? B.edges[e].ship : B.edges[e].road) === p)) { dist.set(V.id, 0); q.push(V.id); }
  }
  while (q.length) {
    const v = q.shift(), d = dist.get(v); if (d >= maxD) continue;
    const V = B.vertices[v]; if (d > 0 && V.building && V.building.p !== p) continue;
    for (const e of V.edges) {
      const Ed = B.edges[e]; if (Ed.road !== -1 || Ed.ship >= 0) continue;
      if (ship ? !E.eSea(S, Ed) : !E.eLand(S, Ed)) continue;
      if (ship && S.pirate >= 0 && Ed.tiles.includes(S.pirate)) continue; // korsanın yanına gemi konamaz
      const u = Ed.v1 === v ? Ed.v2 : Ed.v1; if (dist.has(u)) continue;
      dist.set(u, d + 1); first.set(u, d === 0 ? e : first.get(v)); q.push(u);
    }
  }
  let best = null, bs = -1; const prod = productionOf(S, p);
  for (const [u, d] of dist) {
    if (!d || !E.canPlaceSettlement(S, p, u, 'any')) continue;
    let s = vertexScore(S, u, p, prod);
    if (B.sea) { const lt = B.vertices[u].tiles.map(t => B.tiles[t]).find(T => T.terrain !== 'sea'); if (lt && !B.home.includes(lt.island) && !(Q.islands || []).includes(lt.island)) s += 6; }
    s /= (1 + (ship ? .3 : .6) * (d - 1)); if (s > bs) { bs = s; best = first.get(u); }
  }
  return best == null ? null : { e: best, s: bs, ship: !!ship };
}
function expansion(S, p) {
  const r = plan(S, p, false), s = S.board.sea ? plan(S, p, true) : null;
  if (r && s) return s.s > r.s * 1.15 ? s : r; return r || s;
}
function roadPlan(S, p) { const r = plan(S, p, false); return r ? r.e : null; }
function target(S, p) {
  const Q = S.players[p];
  if (Q.settlementsLeft > 0 && E.settlementSpots(S, p).length) return 'settlement';
  if (Q.citiesLeft > 0 && E.ownSettlements(S, p).length) return 'city';
  if (Q.settlementsLeft > 0) { const x = expansion(S, p); if (x) return x.ship ? 'ship' : 'road'; }
  if (S.devDeck.length) return 'dev';
  return null;
}
function bankTradeAction(S, p, need) {
  const R = S.players[p].res;
  const missing = RES.filter(r => (need[r] || 0) > R[r] && S.bank[r] > 0); if (!missing.length) return null;
  let best = null, bs = 0;
  for (const r of RES) { const sur = R[r] - (need[r] || 0), ra = E.tradeRatio(S, p, r); if (sur >= ra && sur - ra + 1 > bs) { bs = sur - ra + 1; best = r; } }
  if (!best) return null;
  return { type: 'bankTrade', give: best, get: missing.sort((a, b) => S.bank[b] - S.bank[a])[0] };
}
const robberHurts = (S, p) => S.board.tiles[S.robber].verts.some(v => { const b = S.board.vertices[v].building; return b && b.p === p; });
function wantsKnight(S, p, pre) {
  if (!E.canPlayDev(S, p, 'knight')) return false;
  if (robberHurts(S, p)) return true; if (pre) return false;
  const Q = S.players[p], h = S.armyHolder;
  if (h !== p && Q.knights + 1 >= 3 && (h < 0 || Q.knights + 1 > S.players[h].knights)) return true;
  return Math.random() < .12;
}
function monoRes(S, p) { let best = null, bt = 0; for (const r of RES) { let t = 0; for (const Q of S.players) if (Q.id !== p) t += Q.res[r]; if (t > bt) { bt = t; best = r; } } return bt >= 3 ? best : null; }
function plentyPick(S, p) {
  const t = target(S, p), R = S.players[p].res, out = []; const bank = Object.assign({}, S.bank);
  if (t && t !== 'road' && t !== 'ship') { const need = COST[t]; for (const r of RES) while (out.length < 2 && (need[r] || 0) > R[r] + out.filter(x => x === r).length && bank[r] > 0) { out.push(r); bank[r]--; } }
  for (const r of ['ore', 'grain', 'wool', 'brick', 'wood']) while (out.length < 2 && bank[r] > 0) { out.push(r); bank[r]--; }
  return out;
}
function plentyUseful(S, p) {
  const t = target(S, p); if (!t || t === 'road' || t === 'ship' || E.sumObj(S.bank) < 2) return false;
  const R = S.players[p].res, need = COST[t]; const m = RES.reduce((s, r) => s + Math.max(0, (need[r] || 0) - R[r]), 0);
  return m > 0 && m <= 2;
}
function robberTile(S, p) {
  let best = null, bs = -Infinity;
  if (S.pirate >= 0) for (const T of S.board.tiles) {
    if (T.terrain !== 'sea' || T.id === S.pirate) continue; let s = Math.random() * .3 - 1;
    for (const Ed of S.board.edges) if (Ed.ship >= 0 && Ed.tiles.includes(T.id)) s += Ed.ship === p ? -6 : 1.5 + E.vp(S, Ed.ship, false) / 3 + (E.handOf(S, Ed.ship) > 0 ? 1 : 0);
    if (s > bs) { bs = s; best = T.id; }
  }
  for (const T of S.board.tiles) {
    if (T.id === S.robber || T.terrain === 'sea') continue; const pip = T.number ? PIPS[T.number] : 0; let s = Math.random() * .3;
    for (const v of T.verts) {
      const b = S.board.vertices[v].building; if (!b) continue; const m = b.type === 'city' ? 2 : 1;
      if (b.p === p) s -= pip * m * 3 + 5; else s += pip * m * (1 + E.vp(S, b.p, false) / 4) + (E.handOf(S, b.p) > 0 ? 1 : 0);
    }
    if (s > bs) { bs = s; best = T.id; }
  }
  return best;
}
function discardCards(S, p, n) {
  const R = Object.assign({}, S.players[p].res), c = E.zero();
  for (let i = 0; i < n; i++) { const r = RES.slice().sort((a, b) => R[b] - R[a])[0]; R[r]--; c[r]++; }
  return c;
}
function bestCity(S, p) { let best = null, bs = -1; for (const v of E.ownSettlements(S, p)) { let s = 0; for (const t of S.board.vertices[v].tiles) { const T = S.board.tiles[t]; if (T.number && t !== S.robber) s += PIPS[T.number]; } if (s > bs) { bs = s; best = v; } } return best; }
function bestSpot(S, p) { let best = null, bs = -1; const prod = productionOf(S, p); for (const v of E.settlementSpots(S, p)) { const s = vertexScore(S, v, p, prod); if (s > bs) { bs = s; best = v; } } return best; }
function value(S, b, r) { const Q = S.players[b], t = target(S, b), need = t ? COST[t] : {}; let v = 1; if ((need[r] || 0) > Q.res[r]) v += 1.2; if (Q.res[r] >= 3) v -= .4; if (Q.res[r] === 0) v += .3; return v; }
function accepts(S, b) {
  const O = S.offer; if (!O) return false;
  if (E.vp(S, O.from, false) >= S.vpGoal - 2) return false;
  if (!E.has(S, b, O.want)) return false;
  let gain = 0, loss = 0; for (const r of RES) { gain += O.give[r] * value(S, b, r); loss += O.want[r] * value(S, b, r); }
  return gain >= loss + .25;
}

function goldPick(S, p, n) {
  const t = target(S, p), R = S.players[p].res, out = [], bank = Object.assign({}, S.bank);
  if (t && COST[t]) { const need = COST[t]; for (const r of RES) while (out.length < n && (need[r] || 0) > R[r] + out.filter(x => x === r).length && bank[r] > 0) { out.push(r); bank[r]--; } }
  for (const r of ['ore', 'grain', 'wool', 'brick', 'wood']) while (out.length < n && bank[r] > 0) { out.push(r); bank[r]--; }
  return out;
}
function decide(S, p) {
  if (S.phase === 'over') return null;
  if (S.phase === 'order') return S.order.need.includes(p) ? { type: 'orderRoll' } : null;
  const Q = S.players[p], pd = S.pending;
  if (pd && pd.kind === 'gold') return pd.need[p] != null ? { type: 'pickGold', res: goldPick(S, p, Math.min(pd.need[p], E.sumObj(S.bank))) } : null;
  if (pd && pd.kind === 'discard') return pd.need[p] != null ? { type: 'discard', cards: discardCards(S, p, pd.need[p]) } : null;
  if (S.offer && S.offer.from !== p && S.offer.resp[p] === undefined) return { type: 'respond', accept: accepts(S, p) };
  if (S.current !== p) return null;
  if (S.phase === 'setup') return S.setupStep === 'settlement' ? { type: 'setupSettlement', v: setupVertex(S, p) } : { type: 'setupRoad', e: setupRoad(S, p, S.lastSetupVertex) };
  if (pd) {
    if (pd.kind === 'robber') return { type: 'moveRobber', t: robberTile(S, p) };
    if (pd.kind === 'steal') return { type: 'steal', victim: pd.victims.slice().sort((a, b) => (E.vp(S, b, false) + E.handOf(S, b) * .3) - (E.vp(S, a, false) + E.handOf(S, a) * .3))[0] };
    if (pd.kind === 'roadBuilding') {
      const x = expansion(S, p), vr = E.validRoadEdges(S, p), vs = E.validShipEdges(S, p);
      if (x && (x.ship ? Q.shipsLeft > 0 : Q.roadsLeft > 0)) return { type: 'freeRoad', e: x.e, kind: x.ship ? 'ship' : 'road' };
      if (vr.length) return { type: 'freeRoad', e: pick(vr) }; if (vs.length) return { type: 'freeRoad', e: pick(vs), kind: 'ship' }; return { type: 'skipFree' };
    }
  }
  if (S.offer && S.offer.from === p) return { type: 'cancelOffer' };
  if (!S.rolled) return wantsKnight(S, p, true) ? { type: 'playDev', card: 'knight' } : { type: 'roll' };
  if (!S.devPlayed) {
    if (wantsKnight(S, p, false)) return { type: 'playDev', card: 'knight' };
    if (E.canPlayDev(S, p, 'monopoly')) { const r = monoRes(S, p); if (r) return { type: 'playDev', card: 'monopoly', res: r }; }
    if (E.canPlayDev(S, p, 'plenty') && plentyUseful(S, p)) return { type: 'playDev', card: 'plenty', res: plentyPick(S, p) };
    if (E.canPlayDev(S, p, 'road') && Q.settlementsLeft > 0 && !E.settlementSpots(S, p).length && expansion(S, p)) return { type: 'playDev', card: 'road' };
  }
  if (Q.citiesLeft > 0 && E.has(S, p, COST.city)) { const v = bestCity(S, p); if (v != null) return { type: 'build', what: 'city', at: v }; }
  if (Q.settlementsLeft > 0 && E.has(S, p, COST.settlement)) { const v = bestSpot(S, p); if (v != null) return { type: 'build', what: 'settlement', at: v }; }
  if (Q.settlementsLeft > 0 && !E.settlementSpots(S, p).length) {
    const x = expansion(S, p);
    if (x && !x.ship && E.has(S, p, COST.road)) return { type: 'build', what: 'road', at: x.e };
    if (x && x.ship && E.has(S, p, COST.ship)) return { type: 'build', what: 'ship', at: x.e };
  }
  const t = target(S, p), hand = E.sumObj(Q.res);
  if (S.devDeck.length && E.has(S, p, COST.dev) && (t === 'dev' || t === 'road' || t == null || hand >= 8)) return { type: 'buyDev' };
  if (t === 'ship' && S.devDeck.length && E.has(S, p, { wool: 2, grain: 1, ore: 1 }) && hand >= 6) return { type: 'buyDev' };
  if (t) { const a = bankTradeAction(S, p, COST[t]); if (a) return a; }
  if (hand >= 8 && Q.roadsLeft > 0 && E.has(S, p, COST.road)) { const vr = E.validRoadEdges(S, p); if (vr.length) { const e = roadPlan(S, p); return { type: 'build', what: 'road', at: e != null ? e : pick(vr) }; } }
  return { type: 'endTurn' };
}
// Bir bot hamlesi reddedilirse oyunu kilitlememek için en basit güvenli hamle
function fallback(S, p) {
  if (S.phase === 'order') return S.order.need.includes(p) ? { type: 'orderRoll' } : null;
  const pd = S.pending;
  if (pd && pd.kind === 'gold' && pd.need[p] != null) return { type: 'pickGold', res: goldPick(S, p, Math.min(pd.need[p], E.sumObj(S.bank))) };
  if (pd && pd.kind === 'discard' && pd.need[p] != null) return { type: 'discard', cards: discardCards(S, p, pd.need[p]) };
  if (S.offer && S.offer.from !== p && S.offer.resp[p] === undefined) return { type: 'respond', accept: false };
  if (S.current !== p) return null;
  if (S.phase === 'setup') {
    if (S.setupStep === 'settlement') return { type: 'setupSettlement', v: pick(S.board.vertices.filter(V => E.canPlaceSettlement(S, p, V.id, true))).id };
    return { type: 'setupRoad', e: pick(S.board.edges.filter(e => E.canPlaceRoad(S, p, e.id, S.lastSetupVertex))).id };
  }
  if (pd && pd.kind === 'robber') return { type: 'moveRobber', t: pick(S.board.tiles.filter(t => t.id !== S.robber && t.terrain !== 'sea')).id };
  if (pd && pd.kind === 'steal') return { type: 'steal', victim: pd.victims[0] };
  if (pd && pd.kind === 'roadBuilding') return { type: 'skipFree' };
  if (S.offer && S.offer.from === p) return { type: 'cancelOffer' };
  if (!S.rolled) return { type: 'roll' };
  return { type: 'endTurn' };
}
const Bots = { decide, fallback };
if (typeof module !== 'undefined' && module.exports) module.exports = Bots; else root.Bots = Bots;
})(typeof window !== 'undefined' ? window : globalThis);
