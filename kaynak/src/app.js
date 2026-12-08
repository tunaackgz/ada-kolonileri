// ================= Ada Kolonileri — uygulama (menü, lobi, ağ, arayüz) =================
const E = window.Engine, Bots = window.Bots, Net = window.Net;
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } },
  del(k) { try { localStorage.removeItem(k); } catch (e) { } }
};
const SPEEDS = { fast: 280, normal: 700, slow: 1200 };
const cleanName = s => String(s || '').replace(/[\u0000-\u001f<>@]/g, '').trim().slice(0, 16) || 'Oyuncu';
const newCid = () => { const c = 'u' + Math.random().toString(36).slice(2, 12); store.set('ak-cid', c); return c; };

const app = { mode: 'boot', role: null, mySeat: 0, name: store.get('ak-name', ''), cid: store.get('ak-cid', null) || newCid(), code: null, net: null,
  S: null, V: null, lobby: null, conns: new Map(), hostConn: null, chat: [], speed: store.get('ak-speed', 'normal'), lastHostMsg: 0, netStatus: '', waitAct: false, resumeCode: null };
const ui = { build: null, logTab: 'log', logOpen: true, modal: null, trade: null, dc: E.zero(), shownKey: null, plenty: E.zero(), winSeen: false, unread: 0, lastFx: 0 };

// ---------- 3D ----------
await Promise.race([document.fonts ? document.fonts.ready : Promise.resolve(), new Promise(r => setTimeout(r, 1500))]);
const ICONS = makeResourceIcons();
const loadImg = src => new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });
if (ICONS) { const imgs = {}; for (const k of Object.keys(ICONS)) imgs[k] = await loadImg(ICONS[k]); setIconImages(imgs); }
let board3d = null, dice3d = null;
try { board3d = new Board3D($('stage'), { onPick }); }
catch (e) { $('boot').innerHTML = 'Bu tarayıcı 3D (WebGL) desteklemiyor görünüyor.<br><small style="font-size:15px">Güncel Chrome, Edge ya da Firefox ile dene.</small>'; throw e; }
try { $('dicebox').innerHTML = '<div id="dsumov"></div>'; dice3d = new Dice3D($('dicebox')); $('dicebox').classList.add('tray'); } catch (e) { console.warn('zar', e); }
const icon = r => ICONS ? `<img src="${ICONS[r]}" alt="${E.RTR[r]}">` : `<span class="emo">${E.RIC[r]}</span>`;
const costHtml = c => `<span class="cost">${E.RES.flatMap(r => Array(c[r] || 0).fill(icon(r))).join('')}</span>`;
const resHtml = o => `<span class="ofres">${E.RES.filter(r => o[r]).map(r => `${o[r]}${icon(r)}`).join(' ')}</span>`;
window.__appStarted = true; $('boot').classList.add('hidden');

// ---------- Sesler (WebAudio ile üretilir, dosya yok) ----------
const sfx = (() => {
  let ctx = null, master = null, amb = null, nbuf = null, muted = store.get('ak-mute', false);
  const ensure = () => {
    if (ctx) return ctx; const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
    ctx = new AC(); master = ctx.createGain(); master.gain.value = muted ? 0 : .8; master.connect(ctx.destination);
    nbuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = nbuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return ctx;
  };
  const ok = () => ensure() && !muted && ctx.state === 'running';
  function click(t, vol, freq) {
    const s = ctx.createBufferSource(); s.buffer = nbuf; const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 2.5;
    const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + .06); s.connect(f).connect(g).connect(master); s.start(t, Math.random() * .5); s.stop(t + .08);
    const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(freq * .3, t); o.frequency.exponentialRampToValueAtTime(freq * .18, t + .05);
    const g2 = ctx.createGain(); g2.gain.setValueAtTime(vol * .45, t); g2.gain.exponentialRampToValueAtTime(.001, t + .07); o.connect(g2).connect(master); o.start(t); o.stop(t + .09);
  }
  function tone(t, f, dur, vol, type, f2) {
    const o = ctx.createOscillator(); o.type = type || 'sine'; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g).connect(master); o.start(t); o.stop(t + dur + .02);
  }
  // ara sıra çalan bölge sesleri: meleme, kuş, balta, kazma, çekiç, tırpan
  function baa(v) {
    const t = ctx.currentTime, o = ctx.createOscillator(); o.type = 'sawtooth'; const f0 = 380 + Math.random() * 120; o.frequency.setValueAtTime(f0, t); o.frequency.linearRampToValueAtTime(f0 * .86, t + .55);
    const vib = ctx.createOscillator(); vib.frequency.value = 7 + Math.random() * 2; const vg = ctx.createGain(); vg.gain.value = f0 * .05; vib.connect(vg).connect(o.frequency);
    const g = ctx.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .06); g.gain.setValueAtTime(v, t + .4); g.gain.exponentialRampToValueAtTime(.0001, t + .62);
    const b1 = ctx.createBiquadFilter(); b1.type = 'bandpass'; b1.frequency.value = 1050; b1.Q.value = 5; const b2 = ctx.createBiquadFilter(); b2.type = 'bandpass'; b2.frequency.value = 2400; b2.Q.value = 6;
    o.connect(b1).connect(g); o.connect(b2).connect(g); g.connect(master); o.start(t); vib.start(t); o.stop(t + .7); vib.stop(t + .7);
  }
  function bird(v) { const t = ctx.currentTime, n = 2 + Math.floor(Math.random() * 3), f = 2600 + Math.random() * 1500; for (let i = 0; i < n; i++) tone(t + i * .11, f, .07, v, 'sine', f * (1.3 + Math.random() * .3)); }
  function chop(v) { const t = ctx.currentTime; click(t, v, 900); tone(t, 150, .09, v * .7, 'triangle', 85); }
  function clink(v) { const t = ctx.currentTime; tone(t, 2650, .28, v); tone(t, 3920, .22, v * .6); tone(t, 5310, .15, v * .4); click(t, v * .5, 3000); }
  function hammer(v) { const t = ctx.currentTime; tone(t, 230, .07, v, 'triangle', 140); click(t, v * .6, 1600); }
  function swish(v) {
    const t = ctx.currentTime, s = ctx.createBufferSource(); s.buffer = nbuf; const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.2; f.frequency.setValueAtTime(1800, t); f.frequency.exponentialRampToValueAtTime(5200, t + .28);
    const g = ctx.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .12); g.gain.exponentialRampToValueAtTime(.0001, t + .32); s.connect(f).connect(g).connect(master); s.start(t, Math.random() * .5); s.stop(t + .35);
  }
  function cricket(v) { const t = ctx.currentTime, f = 4100 + Math.random() * 600, n = 3 + Math.floor(Math.random() * 3); for (let i = 0; i < n; i++) tone(t + i * .055, f, .035, v, 'sine'); }
  // 5. alan: gece ne kadar susar (iş sesleri gece tamamen kesilir; işçiler evde)
  const EV = [['pasture', .3, baa, .1, .6], ['forest', .55, bird, .035, .95], ['forest', .45, chop, .3, 1], ['mountains', .6, clink, .05, 1], ['hills', .8, hammer, .25, 1], ['fields', .45, swish, .12, 1]];
  const zf = z => { const k = Math.max(0, Math.min(1, (z - .3) / .3)); return k * k * (3 - 2 * k); };   // yakınlaşma eşiği
  function events() {
    if (!amb || !amb.mix || muted || ctx.state !== 'running') return; const z = zf(amb.mix.zoom), nt = amb.mix.night || 0;
    if (z < .05) return;   // uzaktayken yalnız deniz ve rüzgâr
    if (nt > .3 && Math.random() < .5 * nt * z) cricket((.015 + .025 * nt) * z);
    for (const [k, rate, fn, vol, atNight] of EV) { const w = (amb.mix.w[k] || 0) * z * Math.max(0, 1 - nt * atNight * 1.15); if (w > .05 && Math.random() < rate * .28 * w) fn(Math.min(.5, vol * 1.8 * w)); }
  }
  return {
    unlock() { const c = ensure(); if (c && c.state === 'suspended') c.resume(); },
    get muted() { return muted; },
    setMuted(m) { muted = m; store.set('ak-mute', m); if (master) master.gain.value = m ? 0 : .8; },
    // kupada çalkalanma → dökülme → keçede yuvarlanma (zar animasyonuyla aynı zamanlama)
    dice(quick) {
      if (!ok()) return; const sc = quick ? .55 : 1, t = ctx.currentTime + .03;
      for (let x = .08 * sc; x < 1.22 * sc; x += (.05 + Math.random() * .06) * sc) click(t + x, .12 + Math.random() * .12, 1300 + Math.random() * 1100);
      tone(t + 1.5 * sc, 110, .16, .18, 'triangle', 70);
    },
    // fizikteki her çarpışmada: keçeye düşüş boğuk, tahta duvara çarpma daha tok ve parlak
    diceHit(v, wall) { if (!ok()) return; const t = ctx.currentTime; if (wall) { click(t, .12 + .4 * v, 900 + Math.random() * 400); tone(t, 210 + Math.random() * 40, .05, .12 * v, 'triangle', 150); } else click(t, .08 + .38 * v, 1500 + Math.random() * 1400); },
    build() { if (!ok()) return; const t = ctx.currentTime; tone(t, 190, .12, .35, 'triangle', 110); click(t, .25, 1200); tone(t + .09, 160, .1, .2, 'triangle', 100); },
    construct() { if (!ok()) return; const t = ctx.currentTime + .3; for (let i = 0; i < 6; i++) { const u = t + i * .22 + Math.random() * .04; tone(u, 240 + Math.random() * 40, .07, .22, 'triangle', 140); click(u, .18, 1500 + Math.random() * 500); } },
    gain() { if (!ok()) return; const t = ctx.currentTime; tone(t, 880, .5, .12); tone(t + .07, 1318, .55, .09); },
    turn() { if (!ok()) return; const t = ctx.currentTime; tone(t, 659, .3, .14); tone(t + .14, 988, .45, .14); },
    offer() { if (!ok()) return; const t = ctx.currentTime; [784, 988, 1175].forEach((f, i) => tone(t + i * .09, f, .22, .1)); },
    robber() { if (!ok()) return; const t = ctx.currentTime; tone(t, 130, .6, .22, 'sawtooth', 60); tone(t, 98, .7, .18, 'triangle', 55); },
    win() { if (!ok()) return; const t = ctx.currentTime; [523, 659, 784, 1047].forEach((f, i) => tone(t + i * .14, f, .5, .16, 'triangle')); tone(t + .56, 1319, .9, .12); },
    ambience(on) {
      if (!ensure()) return;
      if (on && !amb) {
        const nodes = [], L = {};
        const brown = (() => { const b = ctx.createBuffer(1, ctx.sampleRate * 6, ctx.sampleRate), d = b.getChannelData(0); let last = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; last = (last + .02 * w) / 1.02; d[i] = last * 3.2; } return b; })();
        const white = (() => { const b = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; })();
        // katman: gürültü → filtre → yavaş dalgalanan iç kazanç → dış kazanç (yakınlığa göre)
        const layer = (name, buf, ftype, freq, q, lfoHz, depth, base, fLfo) => {
          const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true; src.loopStart = Math.random();
          const f = ctx.createBiquadFilter(); f.type = ftype; f.frequency.value = freq; f.Q.value = q;
          const inner = ctx.createGain(); inner.gain.value = base; const lfo = ctx.createOscillator(); lfo.frequency.value = lfoHz; const lg = ctx.createGain(); lg.gain.value = depth; lfo.connect(lg).connect(inner.gain);
          const out = ctx.createGain(); out.gain.value = 0; src.connect(f).connect(inner).connect(out).connect(master); src.start(); lfo.start(); nodes.push(src, lfo);
          if (fLfo) { const o2 = ctx.createOscillator(); o2.frequency.value = fLfo[0]; const g2 = ctx.createGain(); g2.gain.value = fLfo[1]; o2.connect(g2).connect(f.frequency); o2.start(); nodes.push(o2); }
          L[name] = out;
        };
        layer('sea', brown, 'lowpass', 650, .7, .11, .5, .9);
        layer('fields', white, 'bandpass', 4200, .6, .23, .45, .6);
        layer('forest', white, 'bandpass', 1900, .5, .13, .4, .6);
        layer('mountains', white, 'bandpass', 480, 7, .07, .5, .7, [.05, 220]);
        layer('desert', white, 'highpass', 1600, .5, .09, .3, .5);
        layer('hills', brown, 'lowpass', 420, .7, .15, .3, .6);
        layer('pasture', white, 'bandpass', 3000, .4, .17, .3, .5);
        layer('wind', white, 'bandpass', 520, 1.1, .06, .45, .6, [.035, 260]);
        amb = { nodes, L, mix: null, timer: setInterval(() => events(), 150) };
      } else if (!on && amb) { for (const n of amb.nodes) { try { n.stop(); } catch (e) { } } for (const g of Object.values(amb.L)) try { g.disconnect(); } catch (e) { } clearInterval(amb.timer); amb = null; }
    },
    // kameranın odaklandığı araziye göre katmanların sesini ayarla
    ambientMix(mx) {
      if (!amb || !mx || !ctx) return; amb.mix = mx; const z = zf(mx.zoom), w = mx.w, now = ctx.currentTime;
      // uzakta: deniz + rüzgâr; yakında: ortadaki arazinin sesi baskın
      const tgt = { sea: .11 * (1 - z) + .03 * z + .1 * w.sea * z, wind: .075 * (1 - z) + .01, fields: .26 * w.fields * z, forest: .2 * w.forest * z, mountains: .2 * w.mountains * z, desert: .14 * w.desert * z, hills: .14 * (w.hills + w.gold * .5) * z, pasture: .13 * w.pasture * z };
      for (const k in tgt) amb.L[k].gain.setTargetAtTime(tgt[k], now, .35);
    }
  };
})();
document.addEventListener('pointerdown', () => sfx.unlock(), true);
document.addEventListener('keydown', () => sfx.unlock(), true);

// ---------- Grafik ayarları ----------
const gfx = { q: store.get('ak-q', 'low'), cycle: store.get('ak-daycycle', true), time: store.get('ak-daytime', .4) };
const DAY_MS = 15 * 60 * 1000;   // bir tam gün–gece döngüsü 15 dakika
setInterval(() => { if (app.mode === 'game' && gfx.cycle && !document.body.classList.contains('photo')) board3d.setDay(dayFor()); }, 1000);
const DAYS = [['Sabah', .16], ['Öğle', .4], ['Akşamüstü', .72], ['Gece', .9]];
if (gfx.q !== board3d.quality()) board3d.setQuality(gfx.q);
// Seçim önce ekranda işaretlenir; harita yeniden kurulumu (ağır iş) bir sonraki karede yapılır.
// Eskiden önce harita kuruluyordu, ayrıca oyun içi menü hiç yenilenmiyordu: düğme basılmamış gibi görünüyordu.
function setGfxQuality(q) {
  if (q === gfx.q && q === board3d.quality()) return; gfx.q = q; store.set('ak-q', q);
  if (app.mode === 'menu') renderMenu(); if (ui.modal === 'menu') renderModal();
  const name = { low: 'Düşük', med: 'Orta', high: 'Yüksek' }[q]; toast(`Grafik kalitesi: ${name} — uygulanıyor…`, 1500);
  clearTimeout(ui.gfxT);
  ui.gfxT = setTimeout(() => requestAnimationFrame(() => requestAnimationFrame(() => {
    if (gfx.q !== q) return; board3d.setQuality(q);
    if (board3d.board) { board3d.setBoard(board3d.board, true); if (app.mode === 'game' && app.V) board3d.update(app.V, highlights()); }
  })), 30);
}
function dayFor() {
  if (!gfx.cycle) return gfx.time;
  if (app.mode !== 'game' || !app.V) return .62;
  return .18 + (performance.now() - (ui.dayT0 || performance.now())) / DAY_MS;   // gerçek zamanlı: sabahtan başlar
}
function setFixedTime(f) { gfx.cycle = false; gfx.time = f; store.set('ak-daycycle', false); store.set('ak-daytime', f); }
function daySeg(attr) { const near = v => !gfx.cycle && Math.abs(gfx.time - v) < .005; return `<div class="seg">${attr === 'm' ? `<button data-m="cycle" class="${gfx.cycle ? 'sel' : ''}">🔄 Döngü</button>` : ''}${DAYS.map(([t, v]) => `<button data-${attr}="dayt" data-r="${v}" class="${near(v) ? 'sel' : ''}">${t}</button>`).join('')}</div>`; }
function gfxSeg() { return `<div class="lbl">Grafik kalitesi</div><div class="seg">${[['low', 'Düşük'], ['med', 'Orta'], ['high', 'Yüksek']].map(([k, t]) => `<button data-g="q" data-r="${k}" class="${gfx.q === k ? 'sel' : ''}">${t}</button>`).join('')}</div>`; }
// Fotoğraf modu: arayüz gizlenir, saat kaydırıcısıyla ışık ayarlanır
function photoMode(on) {
  document.body.classList.toggle('photo', on); $('photobar').classList.toggle('hidden', !on);
  if (on) { ui.modal = null; hideModal(); const f = ((board3d.dayTarget % 1) + 1) % 1; $('photoTime').value = Math.round(f * 1000); $('photoDays').innerHTML = daySeg('p'); }
  else if (app.mode === 'game') { board3d.setDay(dayFor()); renderGame(); }
}
// Fotoğraf modunda seçilen saat kalıcı olur (döngü kapanır)
$('photoTime').addEventListener('input', e => { const f = +e.target.value / 1000; setFixedTime(f); board3d.day = board3d.dayTarget = Math.floor(board3d.day) + f; $('photoDays').innerHTML = daySeg('p'); });
$('photoDays').addEventListener('click', e => { const b = e.target.closest('[data-p]'); if (!b) return; const f = +b.dataset.r; setFixedTime(f); board3d.setDay(f); $('photoTime').value = Math.round(f * 1000); $('photoDays').innerHTML = daySeg('p'); });
$('photoExit').onclick = () => photoMode(false);

// ---------- Ekranlar ----------
function showScreen(name) {
  app.mode = name;
  $('menu').classList.toggle('hidden', name !== 'menu'); $('lobby').classList.toggle('hidden', name !== 'lobby'); $('hud').classList.toggle('hidden', name !== 'game');
  board3d.setAutoRotate(name !== 'game'); sfx.ambience(name === 'game'); if (name !== 'game') { board3d.setDay(dayFor()); photoMode(false); }
  if (name !== 'game') board3d.setHighlights({});
}
function toast(msg, ms) {
  const d = document.createElement('div'); d.className = 'tst'; d.textContent = msg; $('toast').appendChild(d);
  setTimeout(() => d.remove(), ms || 3600); while ($('toast').children.length > 4) $('toast').firstChild.remove();
}
function renderMenu() {
  $('inName').value = app.name; $('inCode').value = store.get('ak-lastcode', '');
  const sv = store.get('ak-save', null);
  $('resumeBox').innerHTML = sv && sv.S && sv.S.phase !== 'over' ? `<button class="b big gold" id="btnResume">Kayıtlı oyunu sürdür<small>${sv.role === 'solo' ? 'tek kişilik' : 'oda ' + esc(sv.code)} · ${sv.S.players.length} oyuncu · ${sv.S.turnNo}. tur</small></button>` : '';
  $('menuGfx').innerHTML = gfxSeg();
  $('menuNote').textContent = window.Peer ? (Net.LOCAL ? 'Test modu: yerel ağ (aynı tarayıcı).' : 'Online oyunda odayı kuranın sekmesi açık kalmalı; oyun onun tarayıcısında döner.') : 'Online oyun için gereken ağ kütüphanesi yüklenemedi; şimdilik yalnız botlarla oynayabilirsin.';
}
function goMenu() {
  if (app.net) { try { app.net.close(); } catch (e) { } } app.net = null;
  for (const o of app.conns.values()) try { o.c.close(); } catch (e) { }
  app.conns.clear(); app.hostConn = null; clearTimeout(botTimer); botTimer = null;
  Object.assign(app, { role: null, S: null, V: null, lobby: null, code: null, chat: [], resumeCode: null, waitAct: false });
  ui.modal = null; ui.build = null; hideModal();
  board3d.setBoard(E.buildBoard('wild-m')); showScreen('menu'); renderMenu();
}
const needName = () => { const n = $('inName').value.trim(); if (!n) { toast('Önce adını yaz.'); $('inName').focus(); return false; } app.name = cleanName(n); store.set('ak-name', app.name); return true; };
$('btnHost').onclick = () => { if (!needName()) return; if (!window.Peer && !Net.LOCAL) return toast('Ağ kütüphanesi yüklenemedi; internet bağlantını kontrol et.'); startHosting(false); };
$('btnSolo').onclick = () => { app.name = cleanName($('inName').value); startHosting(true); };
$('btnJoin').onclick = () => { if (!needName()) return; joinRoom($('inCode').value); };
$('inCode').addEventListener('keydown', e => { if (e.key === 'Enter') $('btnJoin').click(); });
$('resumeBox').addEventListener('click', e => { if (e.target.closest('#btnResume')) resumeGame(); });

// ---------- Kurucu (host) ----------
function startHosting(solo) {
  app.role = solo ? 'solo' : 'host'; app.mySeat = 0; app.S = null; app.chat = []; app.code = null;
  const n = 4;
  app.lobby = { code: null, count: n, mapId: E.defaultMap(n), vpGoal: 10, board: null, started: false,
    seats: [{ kind: 'host', name: app.name, connected: true }, ...Array.from({ length: n - 1 }, () => solo ? { kind: 'bot' } : { kind: 'open' })].map((s, i) => Object.assign(s, { color: E.COLORS[i].hex })) };
  regenBoard(); showScreen('lobby'); renderLobby();
  if (!solo) openRoom(Net.genCode(), 0);
}
function openRoom(code, tries) {
  app.netStatus = tries ? 'Oda kodu hâlâ meşgul, tekrar deneniyor…' : 'Oda açılıyor…'; rerender();
  app.net = Net.host(code, {
    onReady(c) { app.code = c; app.lobby.code = c; app.netStatus = ''; rerender(); if (app.mode === 'game') broadcastState(); },
    onConn(c) { onHostConn(c); },
    onError(msg) {
      if (msg === 'unavailable') {
        try { app.net.close(); } catch (e) { }
        if (app.resumeCode === code && tries < 5) setTimeout(() => openRoom(code, tries + 1), 3000);
        else { if (app.resumeCode) toast('Eski oda kodu kullanılamadı; yeni kod oluşturuldu. Arkadaşlarına yeni kodu gönder.', 6000); app.resumeCode = null; openRoom(Net.genCode(), 0); }
      } else { app.netStatus = msg; toast(msg); rerender(); }
    }
  });
}
function rerender() { if (app.mode === 'lobby') renderLobby(); else if (app.mode === 'game') renderGame(); }
function regenBoard() { app.lobby.board = E.buildBoard(app.lobby.mapId); board3d.setBoard(app.lobby.board); broadcastLobby(); }
function lobbyPublic() {
  const L = app.lobby;
  return { code: L.code, count: L.count, mapId: L.mapId, vpGoal: L.vpGoal, board: L.board, seats: L.seats.map(s => ({ kind: s.kind, name: s.kind === 'bot' ? '' : (s.name || ''), connected: !!s.connected, color: s.color })) };
}
function broadcastLobby() { if (app.role !== 'host') return; const m = { t: 'lobby', lobby: lobbyPublic() }; for (const o of app.conns.values()) if (o.seat >= 0) o.c.send(m); }
function onHostConn(c) {
  const info = { c, seat: -1, cid: null, last: Date.now() }; app.conns.set(c.id, info);
  c.onData(m => hostMsg(info, m)); c.onClose(() => hostClose(info));
}
function hostMsg(info, m) {
  if (!m || typeof m !== 'object') return; info.last = Date.now();
  const L = app.lobby; if (!L) return;
  if (m.t === 'hello') {
    const name = cleanName(m.name), cid = String(m.cid || '').slice(0, 40); info.cid = cid;
    let seat = L.seats.findIndex((s, i) => i > 0 && s.cid === cid);
    if (L.started) {
      if (seat < 0) { info.c.send({ t: 'reject', reason: 'Bu odada oyun çoktan başladı.' }); setTimeout(() => info.c.close(), 400); return; }
      Object.assign(L.seats[seat], { kind: 'human', connected: true }); app.S.players[seat].bot = false;
      sysNote(`${app.S.players[seat].name} yeniden bağlandı`);
    } else {
      if (seat < 0) seat = L.seats.findIndex(s => s.kind === 'open');
      if (seat < 0) { info.c.send({ t: 'reject', reason: 'Oda dolu.' }); setTimeout(() => info.c.close(), 400); return; }
      Object.assign(L.seats[seat], { kind: 'human', name, cid, connected: true });
      toast(`${name} odaya katıldı`);
    }
    info.seat = seat;
    for (const o of [...app.conns.values()]) if (o !== info && o.seat === seat) { o.seat = -1; o.c.close(); }
    info.c.send({ t: 'welcome', seat, code: app.code });
    info.c.send({ t: 'chatlog', chat: app.chat.slice(-40) });
    if (L.started && app.S) info.c.send({ t: 'board', board: E.staticBoard(app.S.board) });
    if (L.started) afterChange(); else { broadcastLobby(); renderLobby(); }
  } else if (m.t === 'act') {
    if (!L.started || info.seat < 0 || !app.S) return;
    const err = E.act(app.S, info.seat, m.a);
    if (err) info.c.send({ t: 'error', msg: err }); else afterChange();
  } else if (m.t === 'color') {
    if (L.started || info.seat < 0) return; const e = setSeatColor(info.seat, String(m.color || '')); if (e) info.c.send({ t: 'error', msg: e }); broadcastLobby(); renderLobby();
  } else if (m.t === 'needBoard') {
    if (L.started && app.S) { info.c.send({ t: 'board', board: E.staticBoard(app.S.board) }); info.c.send({ t: 'state', v: viewFor(info.seat, true) }); }
  } else if (m.t === 'chat') {
    if (info.seat < 0) return; const text = String(m.text || '').trim().slice(0, 200); if (text) hostChat(info.seat, text);
  }
}
function hostClose(info) {
  app.conns.delete(info.c.id); const L = app.lobby; if (!L || info.seat < 0) return;
  if ([...app.conns.values()].some(o => o.seat === info.seat)) return;
  const s = L.seats[info.seat];
  if (L.started) { if (s.kind === 'human') { s.connected = false; sysNote(`${app.S.players[info.seat].name} bağlantısı koptu`); } afterChange(); }
  else { toast(`${s.name || 'Bir oyuncu'} odadan ayrıldı`); Object.assign(s, { kind: 'open', name: '', cid: null, connected: false }); broadcastLobby(); renderLobby(); }
}
function reindexConns() {
  for (const o of app.conns.values()) {
    if (!o.cid) continue; const i = app.lobby.seats.findIndex((s, k) => k > 0 && s.cid === o.cid && s.kind === 'human');
    if (i !== o.seat) { o.seat = i; if (i >= 0) o.c.send({ t: 'welcome', seat: i, code: app.code }); }
  }
}
function setCount(n) {
  const L = app.lobby, humans = L.seats.filter((s, i) => i > 0 && s.kind === 'human').length;
  if (n < 1 + humans) return toast('Bu sayıya inmek için önce bazı oyuncuları çıkarmalısın.');
  const seats = L.seats.slice();
  while (seats.length > n) { let k = -1; for (let i = seats.length - 1; i > 0; i--) if (seats[i].kind !== 'human') { k = i; break; } seats.splice(k, 1); }
  while (seats.length < n) { const used = seats.map(x => x.color), col = E.COLORS.find(c => !used.includes(c.hex)).hex; seats.push(app.role === 'solo' ? { kind: 'bot', color: col } : { kind: 'open', color: col }); }
  L.seats = seats; L.count = n; reindexConns();
  if (!E.mapsFor(n).some(m => m.id === L.mapId)) { L.mapId = E.defaultMap(n); regenBoard(); }
  broadcastLobby(); renderLobby();
}
function startGame() {
  const L = app.lobby; L.seats.forEach(s => { if (s.kind === 'open') s.kind = 'bot'; });
  const players = L.seats.map((s, i) => ({ name: s.kind === 'bot' ? `${E.colorName(s.color)} Bot` : cleanName(s.name), bot: s.kind === 'bot', color: s.color || E.COLORS[i].hex }));
  app.S = E.createGame({ board: L.board, players, vpGoal: L.vpGoal }); L.started = true;
  enterGame(); afterChange();
}
function enterGame() {
  Object.assign(ui, { build: null, modal: null, winSeen: false, shownKey: null, lastFx: 0, winSfx: false, turnKey: null, offerKey: '' });
  showScreen('game'); board3d.resetCamera(); ui.dayT0 = performance.now();
  if (!/[?&]autotest/.test(location.search) || /[?&]intro/.test(location.search)) board3d.intro();
  ui.logOpen = innerWidth > 860; applyLogOpen();
}
function viewFor(seat, compact) {
  const V = E.view(app.S, seat);
  if (compact) { V.boardPack = E.packBoard(app.S.board); V.board = null; }
  V.seats = app.lobby.seats.map(s => ({ kind: s.kind, connected: s.kind !== 'human' || !!s.connected }));
  V.code = app.role === 'host' ? app.code : null; return V;
}
function broadcastState() { if (app.role !== 'host' || !app.S) return; for (const o of app.conns.values()) if (o.seat >= 0) o.c.send({ t: 'state', v: viewFor(o.seat, true) }); }
function afterChange() { if (!app.S) return; app.V = viewFor(app.mySeat); renderGame(); broadcastState(); save(); scheduleBots(); }
function save() {
  if ((app.role !== 'host' && app.role !== 'solo') || !app.S) return;
  if (app.S.phase === 'over') { store.del('ak-save'); return; }
  store.set('ak-save', { role: app.role, code: app.code, lobby: Object.assign({}, app.lobby, { board: null }), S: app.S, chat: app.chat.slice(-40), at: Date.now() });
}
function resumeGame() {
  const sv = store.get('ak-save', null); if (!sv || !sv.S) return;
  if (sv.role === 'host' && !window.Peer && !Net.LOCAL) return toast('Ağ kütüphanesi yüklenemedi; online oyunu sürdürmek için internet gerekli.');
  app.role = sv.role; app.S = sv.S; app.lobby = sv.lobby; app.lobby.board = sv.S.board; app.chat = sv.chat || []; app.mySeat = 0; app.code = null;
  app.lobby.seats.forEach(s => { if (s.kind === 'human') s.connected = false; });
  board3d.setBoard(app.S.board); enterGame();
  if (app.role === 'host') { app.resumeCode = sv.code; openRoom(sv.code, 0); toast('Oda yeniden açılıyor. Arkadaşların aynı kodla tekrar katılabilir.', 5000); }
  afterChange();
}
function hostSetBot(seat) {
  if (app.role !== 'host' || !app.S) return; const s = app.lobby.seats[seat]; if (!s || s.kind !== 'human') return;
  s.kind = 'bot'; app.S.players[seat].bot = true; sysNote(`${app.S.players[seat].name} koltuğunu artık bot oynuyor (geri bağlanırsa devralır)`); afterChange();
}
function backToLobby() {
  clearTimeout(botTimer); botTimer = null; store.del('ak-save');
  const L = app.lobby; app.S = null; app.V = null; L.started = false;
  L.seats.forEach(s => { if (s.kind === 'human' && !s.connected) Object.assign(s, { kind: 'open', name: '', cid: null }); if (s.kind === 'bot') s.cid = null; });
  if (app.role === 'solo') L.seats.forEach((s, i) => { if (i) s.kind = 'bot'; });
  ui.modal = null; hideModal(); regenBoard(); showScreen('lobby'); renderLobby();
}

// ---------- Botlar (yalnız kurucuda) ----------
let botTimer = null, botKey = '', botCount = 0;
function scheduleBots() {
  const S = app.S; if (botTimer || !S || S.phase === 'over' || app.mode !== 'game') return;
  const who = E.whoMustAct(S).filter(p => S.players[p].bot); if (!who.length) return;
  const quick = (S.pending && S.pending.kind === 'discard') || (S.offer && who[0] !== S.current);
  const sp = SPEEDS[app.speed] || 700;
  const afterRoll = S.fx && S.fx.items.some(i => i.k === 'dice') && (who[0] === S.current || S.phase === 'order') && sp >= 200;
  botTimer = setTimeout(() => { botTimer = null; botStep(); }, afterRoll ? Math.max(sp, S.phase === 'order' ? 2300 : 4100) : quick ? Math.min(450, sp) : S.phase === 'setup' ? sp * .8 : sp);
}
function botStep() {
  const S = app.S; if (!S || S.phase === 'over') return;
  const who = E.whoMustAct(S).filter(p => S.players[p].bot); if (!who.length) return;
  const p = who[0], key = S.turnNo + ':' + S.current; if (key !== botKey) { botKey = key; botCount = 0; }
  let a = ++botCount > 90 ? Bots.fallback(S, p) : Bots.decide(S, p); if (!a) return;
  let err = E.act(S, p, a);
  if (err) { console.warn('bot', p, err, a); a = Bots.fallback(S, p); err = a ? E.act(S, p, a) : 'yok'; if (err) console.error('bot yedek hamle', err); }
  afterChange();
}

// ---------- Katılan oyuncu (client) ----------
function joinRoom(code) {
  code = Net.normCode(code); if (code.length !== 5) return toast('Oda kodu 5 karakter olmalı.');
  if (!window.Peer && !Net.LOCAL) return toast('Ağ kütüphanesi yüklenemedi; internet bağlantını kontrol et.');
  store.set('ak-lastcode', code); app.role = 'client'; app.code = code; app.mySeat = -1;
  $('btnJoin').disabled = true; $('btnJoin').textContent = 'Bağlanılıyor…';
  const done = () => { $('btnJoin').disabled = false; $('btnJoin').textContent = 'Oyuna katıl'; };
  app.net = Net.join(code, {
    onOpen(c) { done(); app.hostConn = c; app.lastHostMsg = Date.now(); c.onData(clientMsg); c.onClose(() => { if (app.role === 'client' && app.hostConn === c) hostLost(); }); c.send({ t: 'hello', name: app.name, cid: app.cid }); },
    onError(msg) { done(); toast(msg, 5000); if (app.mode !== 'game') { app.role = null; app.net = null; } }
  });
}
function clientMsg(m) {
  app.lastHostMsg = Date.now(); if (!m || typeof m !== 'object') return;
  if (m.t === 'welcome') { app.mySeat = m.seat; if (app.mode === 'lobby') renderLobby(); }
  else if (m.t === 'reject') { toast(m.reason || 'Odaya girilemedi.', 5000); goMenu(); }
  else if (m.t === 'lobby') {
    app.lobby = m.lobby; app.staticBoard = m.lobby.board; app.V = null; ui.modal = null; hideModal();
    if (!board3d.board || board3d.board.id !== m.lobby.board.id) board3d.setBoard(m.lobby.board);
    if (app.mode !== 'lobby') showScreen('lobby'); renderLobby();
  } else if (m.t === 'board') { app.staticBoard = m.board; }
  else if (m.t === 'state') {
    if (m.v.boardPack) {
      if (!app.staticBoard || app.staticBoard.id !== m.v.boardPack.id) { if (app.hostConn) app.hostConn.send({ t: 'needBoard' }); return; }
      m.v.board = E.unpackBoard(app.staticBoard, m.v.boardPack);
    }
    app.waitAct = false; app.V = m.v;
    if (app.mode !== 'game') { if (!board3d.board || board3d.board.id !== m.v.board.id) board3d.setBoard(m.v.board); enterGame(); }
    renderGame();
  } else if (m.t === 'error') { app.waitAct = false; toast(m.msg); renderGame(); }
  else if (m.t === 'chat') addChat(m);
  else if (m.t === 'chatlog') { app.chat = (m.chat || []).map(x => ({ seat: x.seat, name: String(x.name || '').slice(0, 16), text: String(x.text || '').slice(0, 200) })); renderLog(); }
}
function hostLost() {
  if (app.role !== 'client' || ui.modal === 'hostLost') return;
  app.hostConn = null; ui.modal = 'hostLost'; renderModal();
}
setInterval(() => {
  if (app.role === 'host') { const now = Date.now(); for (const o of [...app.conns.values()]) { o.c.send({ t: 'ping' }); if (now - o.last > 20000) o.c.close(); } }
  if (app.role === 'client' && app.hostConn) { app.hostConn.send({ t: 'ping' }); if (Date.now() - app.lastHostMsg > 20000) { try { app.hostConn.close(); } catch (e) { } hostLost(); } }
}, 4000);

// ---------- Sohbet ----------
function sysNote(text) { addChat({ seat: -1, name: '', text }); for (const o of app.conns.values()) o.c.send({ t: 'chat', seat: -1, name: '', text }); }
function hostChat(seat, text) {
  const name = app.S ? app.S.players[seat].name : (app.lobby.seats[seat].name || '?'), m = { t: 'chat', seat, name, text };
  addChat(m); for (const o of app.conns.values()) o.c.send(m);
}
function addChat(m) {
  const e = { seat: m.seat, name: String(m.name || '').slice(0, 16), text: String(m.text || '').slice(0, 200) };
  app.chat.push(e); if (app.chat.length > 120) app.chat.shift();
  if (app.mode === 'game' && (ui.logTab !== 'chat' || !ui.logOpen)) { ui.unread++; if (e.seat !== app.mySeat) toast(e.seat < 0 ? `ℹ️ ${e.text}` : `💬 ${e.name}: ${e.text}`); }
  renderLog();
}
function sendChat(text) {
  text = text.trim().slice(0, 200); if (!text) return;
  if (app.role === 'client') { if (app.hostConn) app.hostConn.send({ t: 'chat', text }); }
  else if (app.role === 'host') hostChat(app.mySeat, text); else addChat({ seat: 0, name: app.name, text });
}

// ---------- Lobi ekranı ----------
function renderLobby() {
  const L = app.lobby; if (!L) return; const host = app.role !== 'client', online = app.role !== 'solo';
  let h = `<div class="lhead"><h2>${app.role === 'solo' ? 'Tek kişilik oyun' : 'Oyun odası'}</h2><button class="b ghost sm" data-l="leave">Ana menü</button></div>`;
  if (online) {
    h += `<div class="codebox"><div><span>Oda kodu</span><b>${L.code ? esc(L.code) : '·····'}</b></div>${host && L.code ? '<button class="b sm" data-l="copy">Kopyala</button>' : ''}</div>`;
    h += `<p class="small">${!L.code ? esc(app.netStatus || 'Oda açılıyor…') : host ? 'Bu kodu arkadaşlarına gönder; ana menüdeki “Oyuna katıl” kutusuna yazsınlar. Bu sekme oyun boyunca açık kalmalı.' : 'Kurucunun oyunu başlatması bekleniyor…'}</p>`;
  }
  h += `<h3>Oyuncu sayısı</h3>`;
  h += host ? `<div class="seg">${[2, 3, 4, 5, 6, 7, 8].map(n => `<button data-l="count" data-v="${n}" class="${L.count === n ? 'sel' : ''}">${n}</button>`).join('')}</div>` : `<b>${L.count}</b>`;
  h += `<div class="seats">${L.seats.map((s, i) => seatRow(s, i, host)).join('')}</div>`;
  h += `<h3>Harita</h3><div class="maps">${E.mapsFor(L.count).map(m => `<button class="mapc ${L.mapId === m.id ? 'sel' : ''}" data-l="map" data-v="${m.id}" ${host ? '' : 'disabled'}><b>${esc(m.name)}</b><span>${esc(m.desc)}</span></button>`).join('')}</div>`;
  if (host) h += `<button class="b ghost sm" data-l="reroll">🎲 Bu haritayı yeniden karıştır</button>`;
  h += `<div class="lrow"><div><h3>Kazanma puanı</h3>${host ? `<div class="seg">${[8, 10, 12, 14].map(v => `<button data-l="goal" data-v="${v}" class="${L.vpGoal === v ? 'sel' : ''}">${v}</button>`).join('')}</div>` : `<b>${L.vpGoal}</b>`}</div>`;
  if (host) h += `<div><h3>Bot hızı</h3><div class="seg">${[['fast', 'Hızlı'], ['normal', 'Normal'], ['slow', 'Yavaş']].map(([k, t]) => `<button data-l="speed" data-v="${k}" class="${app.speed === k ? 'sel' : ''}">${t}</button>`).join('')}</div></div>`;
  h += `</div>`;
  if (host) { const open = L.seats.filter(s => s.kind === 'open').length; h += `<button class="b big primary" data-l="start" ${online && !L.code ? 'disabled' : ''}>${open ? `Başlat (${open} boş koltuğa bot oturur)` : 'Oyunu başlat'}</button>`; }
  $('lpanel').innerHTML = h;
}
function seatRow(s, i, host) {
  const col = { hex: s.color || E.COLORS[i].hex, name: E.colorName(s.color || E.COLORS[i].hex) }; let who, ctl = '';
  const canColor = app.role === 'client' ? i === app.mySeat : (s.kind !== 'human' || i === 0);
  const me = i === app.mySeat ? ' <em>(sen)</em>' : '';
  if (s.kind === 'host') who = `${esc(s.name)} <em>kurucu</em>${me}`;
  else if (s.kind === 'human') who = `${esc(s.name)}${me}${s.connected ? '' : ' <em class="warn">bağlantı yok</em>'}`;
  else if (s.kind === 'bot') who = `🤖 ${col.name} Bot`;
  else who = `<span class="muted">Boş — arkadaş bekleniyor…</span>`;
  if (host && app.role === 'host' && i > 0) {
    if (s.kind === 'open') ctl = `<button class="b ghost sm" data-l="seatbot" data-v="${i}">Bot koy</button>`;
    else if (s.kind === 'bot') ctl = `<button class="b ghost sm" data-l="seatopen" data-v="${i}">Arkadaşa aç</button>`;
    else if (s.kind === 'human') ctl = `<button class="b ghost sm" data-l="kick" data-v="${i}">Çıkar</button>`;
  }
  const used = app.lobby.seats.map(x => x.color);
  const pal = ui.colorSeat === i ? `<div class="pal">${E.COLORS.map(c => `<button class="psw ${c.hex === col.hex ? 'sel' : ''} ${used.includes(c.hex) && c.hex !== col.hex ? 'used' : ''}" data-l="color" data-v="${i}" data-c="${c.hex}" title="${c.name}" style="--c:${c.hex}"></button>`).join('')}</div>` : '';
  return `<div class="seat"><button class="sw swb" ${canColor ? `data-l="pickcolor" data-v="${i}" title="Renk seç"` : 'disabled'} style="--c:${col.hex}"></button><span class="sn">${who}</span>${ctl}</div>${pal}`;
}
$('lpanel').addEventListener('click', e => {
  const b = e.target.closest('[data-l]'); if (!b || b.disabled) return; const L = app.lobby, v = b.dataset.v;
  switch (b.dataset.l) {
    case 'leave': askLeave(); return;
    case 'copy': copyText(L.code); return;
    case 'pickcolor': ui.colorSeat = ui.colorSeat === +v ? null : +v; renderLobby(); return;
    case 'color': ui.colorSeat = null; if (app.role === 'client') { if (app.hostConn) app.hostConn.send({ t: 'color', color: b.dataset.c }); } else { const e = setSeatColor(+v, b.dataset.c); if (e) toast(e); broadcastLobby(); } renderLobby(); return;
  }
  if (app.role === 'client') return;
  switch (b.dataset.l) {
    case 'count': setCount(+v); break;
    case 'map': { const was = (E.MAPS.find(m => m.id === L.mapId) || {}).isles, isl = !!(E.MAPS.find(m => m.id === v) || {}).isles; L.mapId = v; if (isl && !was && L.vpGoal === 10) L.vpGoal = 12; if (!isl && was && L.vpGoal === 12) L.vpGoal = 10; regenBoard(); renderLobby(); break; }
    case 'reroll': regenBoard(); break;
    case 'goal': L.vpGoal = +v; broadcastLobby(); renderLobby(); break;
    case 'speed': app.speed = v; store.set('ak-speed', v); renderLobby(); break;
    case 'seatbot': L.seats[+v] = { kind: 'bot' }; broadcastLobby(); renderLobby(); break;
    case 'seatopen': L.seats[+v] = { kind: 'open' }; broadcastLobby(); renderLobby(); break;
    case 'kick': { const i = +v; for (const o of app.conns.values()) if (o.seat === i) { o.c.send({ t: 'reject', reason: 'Kurucu seni odadan çıkardı.' }); o.seat = -1; setTimeout(() => o.c.close(), 300); } L.seats[i] = { kind: 'open' }; broadcastLobby(); renderLobby(); break; }
    case 'start': startGame(); break;
  }
});
function setSeatColor(i, c) {
  const L = app.lobby; if (!E.COLORS.some(x => x.hex === c) || !L.seats[i]) return 'Geçersiz renk.';
  const j = L.seats.findIndex((s, k) => k !== i && s.color === c);
  if (j >= 0) { if (L.seats[j].kind === 'human' || L.seats[j].kind === 'host') return 'Bu renk başka bir oyuncuda.'; L.seats[j].color = L.seats[i].color; }
  L.seats[i].color = c; return null;
}
function copyText(t) {
  const ok = () => toast(`Kod kopyalandı: ${t}`), fb = () => toast(`Kod: ${t} — elle kopyalayabilirsin.`, 5000);
  try { navigator.clipboard.writeText(t).then(ok, fb); } catch (e) { fb(); }
}
function askLeave() {
  if (app.role === 'host' && (app.mode === 'game' || app.conns.size)) { ui.modal = 'leave'; renderModal(); }
  else goMenu();
}

// ---------- Oyun arayüzü ----------
const isMine = () => app.V && app.V.current === app.mySeat;
function freeMain() { const V = app.V; return V && V.phase === 'main' && V.current === app.mySeat && !V.pending && !app.waitAct; }
function highlights() {
  const V = app.V, me = app.mySeat, h = { verts: [], edges: [], tiles: [], cities: [] };
  if (!V || V.phase === 'over' || V.phase === 'order' || V.current !== me || app.waitAct) return h;
  if (V.phase === 'setup') {
    if (V.setupStep === 'settlement') h.verts = V.board.vertices.filter(v => E.canPlaceSettlement(V, me, v.id, true)).map(v => v.id);
    else { h.edges = V.board.edges.filter(e => E.canPlaceRoad(V, me, e.id, V.lastSetupVertex)).map(e => e.id); if (V.board.sea) h.ships = V.board.edges.filter(e => !h.edges.includes(e.id) && E.canPlaceShip(V, me, e.id, V.lastSetupVertex)).map(e => e.id); }
    return h;
  }
  const pd = V.pending;
  if (pd) {
    if (pd.kind === 'robber') {
      h.tiles = V.board.tiles.filter(t => t.id !== V.robber && t.terrain !== 'sea').map(t => t.id);
      if (V.pirate >= 0) { const shipT = new Set(); V.board.edges.forEach(e => { if (e.ship >= 0) e.tiles.forEach(t => shipT.add(t)); }); h.tiles.push(...V.board.tiles.filter(t => t.terrain === 'sea' && t.id !== V.pirate && (shipT.has(t.id) || t.nb.some(j => V.board.tiles[j].terrain !== 'sea'))).map(t => t.id)); }
    }
    if (pd.kind === 'roadBuilding') { h.edges = E.validRoadEdges(V, me); if (V.board.sea) h.ships = E.validShipEdges(V, me).filter(e => !h.edges.includes(e)); }
    return h;
  }
  if (ui.build === 'road') h.edges = E.validRoadEdges(V, me);
  if (ui.build === 'ship') h.ships = E.validShipEdges(V, me);
  if (ui.build === 'move') { if (ui.moveFrom == null) h.moveFrom = E.movableShips(V, me); else h.ships = E.shipMoveTargets(V, me, ui.moveFrom); }
  if (ui.build === 'settlement') h.verts = E.settlementSpots(V, me);
  if (ui.build === 'city') h.cities = E.ownSettlements(V, me);
  return h;
}
function canBuild(what) {
  const V = app.V, me = app.mySeat, Q = V.players[me]; if (!freeMain() || !V.rolled) return false;
  if (what === 'road') return Q.roadsLeft > 0 && E.has(V, me, E.COST.road) && E.validRoadEdges(V, me).length > 0;
  if (what === 'settlement') return Q.settlementsLeft > 0 && E.has(V, me, E.COST.settlement) && E.settlementSpots(V, me).length > 0;
  if (what === 'city') return Q.citiesLeft > 0 && E.has(V, me, E.COST.city) && E.ownSettlements(V, me).length > 0;
  if (what === 'move') return !!V.board.sea && !V.shipMoved && E.movableShips(V, me).length > 0;
  if (what === 'ship') return !!V.board.sea && (Q.shipsLeft || 0) > 0 && E.has(V, me, E.COST.ship) && E.validShipEdges(V, me).length > 0;
  return false;
}
function onPick(kind, id) {
  const V = app.V; if (app.mode !== 'game' || !V || V.current !== app.mySeat || app.waitAct) return;
  const pd = V.pending;
  if (kind === 'v') { if (V.phase === 'setup') sendAction({ type: 'setupSettlement', v: id }); else if (ui.build === 'settlement') { ui.build = null; sendAction({ type: 'build', what: 'settlement', at: id }); } }
  else if (kind === 'c') { ui.build = null; sendAction({ type: 'build', what: 'city', at: id }); }
  else if (kind === 'e') { if (V.phase === 'setup') sendAction({ type: 'setupRoad', e: id }); else if (pd && pd.kind === 'roadBuilding') sendAction({ type: 'freeRoad', e: id }); else if (ui.build === 'road') { ui.build = null; sendAction({ type: 'build', what: 'road', at: id }); } }
  else if (kind === 'm') { ui.moveFrom = id; renderGame(); }
  else if (kind === 's' && ui.build === 'move' && ui.moveFrom != null) { const f = ui.moveFrom; ui.build = null; ui.moveFrom = null; sendAction({ type: 'moveShip', from: f, to: id }); }
  else if (kind === 's') { if (V.phase === 'setup') sendAction({ type: 'setupRoad', e: id, kind: 'ship' }); else if (pd && pd.kind === 'roadBuilding') sendAction({ type: 'freeRoad', e: id, kind: 'ship' }); else if (ui.build === 'ship') { ui.build = null; sendAction({ type: 'build', what: 'ship', at: id }); } }
  else if (kind === 't') { if (pd && pd.kind === 'robber') sendAction({ type: 'moveRobber', t: id }); }
}
function sendAction(a) {
  if (app.role === 'client') {
    if (app.waitAct || !app.hostConn) return; app.waitAct = true; app.hostConn.send({ t: 'act', a });
    setTimeout(() => { if (app.waitAct) { app.waitAct = false; renderGame(); } }, 4000); renderGame();
  } else { if (!app.S) return; const err = E.act(app.S, app.mySeat, a); if (err) toast(err); afterChange(); }
}
const pnHtml = p => { const Q = app.V && app.V.players[p]; return Q ? `<b class="pn" style="--c:${Q.color}">${esc(Q.name)}</b>` : '?'; };
const fmtLog = t => esc(t).replace(/@(\d+)@/g, (_, i) => pnHtml(+i));
function renderGame() {
  const V = app.V; if (!V || app.mode !== 'game') return;
  if (ui.build && !(ui.build === 'move' && ui.moveFrom != null) && !canBuild(ui.build)) { ui.build = null; ui.moveFrom = null; }
  if (V.fx && V.fx.seq !== ui.lastFx) { const first = !ui.lastFx; ui.lastFx = V.fx.seq; if (!first) handleFx(V.fx.items); }
  // Zarlar dönerken hiçbir şey sonucu ele vermesin: parlayan sayı, hedef alanlar, kayıt, eller, pencereler bekler
  const rolling = ui.diceHold && ui.diceHold > performance.now();
  board3d.update(rolling ? Object.assign({}, V, { dice: null }) : V, rolling ? {} : highlights()); if (!document.body.classList.contains('photo')) board3d.setDay(dayFor());
  $('actions').classList.toggle('hold', !!rolling);
  const me = app.mySeat;
  const tk = V.phase + ':' + V.turnNo + ':' + V.setupIndex;
  if (V.phase === 'order' ? (V.order.need.includes(me) && ui.turnKey !== 'o' + V.order.need.length) : (V.phase !== 'over' && V.current === me && !V.rolled && ui.turnKey !== tk)) { ui.turnKey = V.phase === 'order' ? 'o' + V.order.need.length : tk; sfx.turn(); }
  const ok = V.offer && V.offer.from !== me && V.offer.resp[me] === undefined ? JSON.stringify(V.offer) : '';
  if (ok && ok !== ui.offerKey) sfx.offer(); ui.offerKey = ok;
  if (V.phase === 'over' && !ui.winSfx) { ui.winSfx = true; sfx.win(); }
  const wait = ui.diceHold ? ui.diceHold - performance.now() : 0;
  if (wait > 0) { clearTimeout(ui.holdT); ui.holdT = setTimeout(() => renderGame(), wait + 40); renderDice(); return; }
  renderTop(); renderPlayers(); renderDice(); renderHand(); renderDevs(); renderActions(); renderLog(); renderOffer(); renderModal();
}
function handleFx(items) {
  const dice = items.find(i => i.k === 'dice'); let delay = 0;
  if (dice) { if (dice3d) { dice3d.onHit = (v, wall) => sfx.diceHit(v, wall); delay = dice3d.roll(dice.d, app.V && app.V.phase === 'order'); ui.diceHold = performance.now() + delay; setTimeout(() => { ui.diceAnim = true; renderDice(); }, delay); } else ui.diceAnim = true; sfx.dice(app.V && app.V.phase === 'order'); }
  const prod = items.filter(i => i.k === 'prod');
  if (prod.length) setTimeout(() => { board3d.produce(prod); if (prod.some(i => i.p === app.mySeat)) setTimeout(() => sfx.gain(), board3d.hauling() ? 2300 : 0); }, delay ? delay + 80 : 0);
  if (items.some(i => i.k === 'build')) { sfx.build(); if (items.some(i => i.k === 'build' && (i.what === 'settlement' || i.what === 'city'))) sfx.construct(); }
  if (items.some(i => i.k === 'robber')) setTimeout(() => sfx.robber(), 150 + delay);
  for (const it of items) if (it.k === 'trade' && it.port >= 0) { board3d.tradeTrip(it); sfx.offer(); }
}
function hintText() {
  const V = app.V, me = app.mySeat, pd = V.pending;
  if (V.phase === 'over') return V.winner === me ? '🏆 Kazandın!' : `🏆 ${V.players[V.winner].name} kazandı`;
  if (V.phase === 'order') return V.order.need.includes(me) ? '🎲 Başlangıç sırası için zar at — en yüksek atan ilk yerleşir' : `Sıra zarları atılıyor… (${V.order.need.length} kişi kaldı)`;
  if (pd && pd.kind === 'gold') return pd.need[me] != null ? `✨ Altın nehri: istediğin ${pd.need[me]} kaynağı seç` : 'Altın nehri sahipleri kaynak seçiyor…';
  const cur = V.players[V.current].name, mine = V.current === me;
  if (pd && pd.kind === 'discard') return pd.need[me] != null ? `7 geldi: ${pd.need[me]} kart atmalısın` : 'Bazı oyuncular kart atıyor…';
  if (V.phase === 'setup') return mine ? (V.setupStep === 'settlement' ? `Kurulum: ${V.setupIndex < V.players.length ? 'ilk' : 'ikinci'} köyünü parlayan bir köşeye koy${V.board.sea ? ' (ana adada)' : ''}` : V.board.sea ? 'Köyüne bitişik bir yol ya da (mavi) gemi koy' : 'Köyüne bitişik bir yol koy') : `${cur} yerleşiyor…`;
  if (V.offer && V.offer.from !== me && V.offer.resp[me] === undefined) return `${V.players[V.offer.from].name} sana takas teklif ediyor`;
  if (!mine) return `${cur} oynuyor…`;
  if (app.waitAct) return '…';
  if (pd && pd.kind === 'robber') return V.pirate >= 0 ? '🦹 Hırsızı (kara) ya da 🏴‍☠️ korsanı (deniz) taşı: bir alan seç' : '🦹 Hırsızı taşımak için bir arazi seç';
  if (ui.build === 'move') return ui.moveFrom == null ? 'Taşınacak gemini seç (turuncu) — Esc: iptal' : 'Geminin yeni yerini seç (mavi)';
  if (pd && pd.kind === 'steal') return 'Kimden kart çalacağını seç';
  if (pd && pd.kind === 'roadBuilding') return `Bedava yol: ${pd.left} tane kaldı — kenar seç`;
  if (ui.build === 'road') return 'Yol yapacağın kenarı seç (Esc: iptal)';
  if (ui.build === 'ship') return 'Gemi koyacağın deniz kenarını seç (Esc: iptal)';
  if (ui.build === 'settlement') return 'Köy kuracağın köşeyi seç (Esc: iptal)';
  if (ui.build === 'city') return 'Şehre çevireceğin köyünü seç (Esc: iptal)';
  return V.rolled ? 'İnşa et, takas yap ya da turu bitir' : 'Sıra sende — zar at';
}
function renderTop() {
  const V = app.V, h = $('hint'); h.textContent = hintText();
  h.classList.toggle('mine', V.phase !== 'over' && (V.phase === 'order' ? V.order.need.includes(app.mySeat) : (V.current === app.mySeat || (V.pending && (V.pending.kind === 'discard' || V.pending.kind === 'gold') && V.pending.need[app.mySeat] != null))));
  const code = app.role === 'host' ? app.code : app.role === 'client' ? app.code : null;
  $('codeChip').textContent = code || ''; $('codeChip').classList.toggle('hidden', !code);
}
function renderPlayers() {
  const V = app.V, host = app.role === 'host';
  $('players').innerHTML = V.players.map(Q => {
    const cur = V.current === Q.id && V.phase !== 'over', seat = V.seats && V.seats[Q.id], off = seat && seat.kind === 'human' && !seat.connected;
    const vpS = Q.id === app.mySeat || V.phase === 'over' ? E.vp(V, Q.id, true) : E.vp(V, Q.id, false);
    return `<div class="pc ${cur ? 'cur' : ''} ${Q.id === app.mySeat ? 'me' : ''}" style="--c:${Q.color}">
      <div class="pc1"><span class="sw"></span><b>${esc(Q.name)}</b>${Q.bot ? '<i title="Bot">🤖</i>' : ''}${off ? '<i class="warn" title="Bağlantısı koptu">📡</i>' : ''}<span class="vp" title="Zafer puanı">${vpS}</span></div>
      <div class="pc2"><span title="Kaynak kartı">🃏 ${Q.handCount}</span><span title="Gelişim kartı">📜 ${Q.devCount}</span><span title="Oynanan şövalye">⚔️ ${Q.knights}</span><span title="En uzun yolu (yol + gemi)">🛣️ ${Q.roadLen}</span>${Q.bonusVP ? `<span class="bd" title="Yeni ada bonusu">🏝️ +${Q.bonusVP}</span>` : ''}${V.longestHolder === Q.id ? '<span class="bd">En Uzun Yol</span>' : ''}${V.armyHolder === Q.id ? '<span class="bd">En Büyük Ordu</span>' : ''}</div>
      ${host && off ? `<button class="b sm" data-p="tobot" data-v="${Q.id}">Bota devret</button>` : ''}</div>`;
  }).join('') + `<div class="goal">Hedef: ${V.vpGoal} puan · Banka 📜 ${V.devDeck}</div>`;
}
$('players').addEventListener('click', e => { const b = e.target.closest('[data-p]'); if (b && b.dataset.p === 'tobot') hostSetBot(+b.dataset.v); });
const DIE_ON = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
const dieHtml = (n, red, anim) => `<div class="die ${red ? 'red' : ''} ${anim ? 'roll' : ''}">${[...Array(9)].map((_, i) => `<i class="${n && DIE_ON[n].includes(i) ? 'on' : ''}"></i>`).join('')}</div>`;
function renderDice() {
  const V = app.V; if (!V) return; const hold = ui.diceHold && performance.now() < ui.diceHold;
  if (dice3d) {
    const d = V.dice; if (!hold) dice3d.rest(d);
    $('dsumov').innerHTML = hold ? '<b>…</b><small>zar yuvarlanıyor</small>' : d ? `<b>${d[0] + d[1]}</b><small>${V.rolled ? 'bu turun zarı' : 'son zar'}</small>` : '<small>henüz zar yok</small>';
    return;
  }
  if (hold) { $('dicebox').dataset.k = 'hold'; $('dicebox').innerHTML = `${dieHtml(0, false, false)}${dieHtml(0, true, false)}<div><div class="dsum">…</div><div class="dnote">zar yuvarlanıyor</div></div>`; return; }
  const d = V.dice, anim = ui.diceAnim; ui.diceAnim = false;
  if (!anim && $('dicebox').dataset.k === String(V.seq) + (d || '')) return; $('dicebox').dataset.k = String(V.seq) + (d || '');
  $('dicebox').innerHTML = `${dieHtml(d && d[0], false, anim)}${dieHtml(d && d[1], true, anim)}<div><div class="dsum">${d ? d[0] + d[1] : '–'}</div><div class="dnote">${d ? (V.rolled ? 'bu turun zarı' : 'son zar') : 'henüz zar yok'}</div></div>`;
}
function renderHand() {
  const V = app.V, me = app.mySeat, R = V.players[me] && V.players[me].res; if (!R) { $('hand').innerHTML = ''; return; }
  $('hand').innerHTML = E.RES.map(r => `<div class="rc r-${r} ${R[r] ? '' : 'zero'}" title="${E.RTR[r]} — takas oranın ${E.tradeRatio(V, me, r)}:1">${icon(r)}<b>${R[r]}</b><small>${E.RTR[r]}</small><i>${E.tradeRatio(V, me, r)}:1</i></div>`).join('');
}
function renderDevs() {
  const V = app.V, me = app.mySeat, d = V.players[me] && V.players[me].dev; if (!d) { $('devs').innerHTML = ''; return; }
  const free = V.phase === 'main' && V.current === me && !V.pending && !app.waitAct;
  $('devs').innerHTML = ['knight', 'road', 'plenty', 'monopoly', 'vp'].map(t => {
    const all = d.filter(c => c.type === t); if (!all.length) return '';
    const fresh = all.filter(c => c.turn >= V.turnNo).length, can = t !== 'vp' && free && E.canPlayDev(V, me, t);
    return `<div class="dv" title="${esc(E.DEV_DESC[t])}"><span>${E.DEV_TR[t]} ×${all.length}${fresh && t !== 'vp' ? ' <small>(yeni)</small>' : ''}</span>${t === 'vp' ? '<small>+1 puan</small>' : `<button class="b sm" data-play="${t}" ${can ? '' : 'disabled'}>Oyna</button>`}</div>`;
  }).join('');
}
$('devs').addEventListener('click', e => {
  const b = e.target.closest('[data-play]'); if (!b || b.disabled) return; const t = b.dataset.play; ui.build = null;
  if (t === 'plenty') { ui.plenty = E.zero(); ui.modal = 'plenty'; renderModal(); }
  else if (t === 'monopoly') { ui.modal = 'monopoly'; renderModal(); }
  else sendAction({ type: 'playDev', card: t });
});
function renderActions() {
  const V = app.V, me = app.mySeat, f = freeMain(), r = V.rolled;
  const ord = V.phase === 'order' && V.order.need.includes(me) && !app.waitAct;
  const en = { roll: (f && !r) || ord, move: canBuild('move'), road: canBuild('road'), ship: canBuild('ship'), settlement: canBuild('settlement'), city: canBuild('city'), dev: f && r && V.devDeck > 0 && E.has(V, me, E.COST.dev), trade: f && r, end: f && r };
  const B = (a, label, cost, cls) => `<button class="ab ${cls || ''} ${ui.build === a ? 'on' : ''}" data-a="${a}" ${en[a] || ui.build === a ? '' : 'disabled'}>${ui.build === a ? 'İptal' : label}${cost ? costHtml(cost) : ''}</button>`;
  const sea = !!V.board.sea; $('actions').style.gridTemplateColumns = sea ? 'repeat(5,auto)' : '';
  $('actions').style.gridTemplateColumns = sea ? 'repeat(5,auto)' : '';
  $('actions').innerHTML = B('roll', V.phase === 'order' ? '🎲<br>Sıra zarı' : '🎲<br>Zar at', null, 'roll') + B('road', 'Yol', E.COST.road) + (sea ? B('ship', '⛵ Gemi', E.COST.ship) + B('move', '⛵↔ Taşı') : '') + B('settlement', 'Köy', E.COST.settlement) + B('city', 'Şehir', E.COST.city) + B('dev', 'Gelişim', E.COST.dev) + B('trade', '🤝 Ticaret') + B('end', '✔ Turu bitir', null, 'end');
}
$('actions').addEventListener('click', e => {
  const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; const a = b.dataset.a;
  if (a === 'roll') { ui.build = null; sendAction({ type: app.V.phase === 'order' ? 'orderRoll' : 'roll' }); }
  else if (a === 'move') { ui.build = ui.build === 'move' ? null : 'move'; ui.moveFrom = null; renderGame(); }
  else if (a === 'road' || a === 'settlement' || a === 'city' || a === 'ship') { ui.build = ui.build === a ? null : a; renderGame(); }
  else if (a === 'dev') { ui.build = null; sendAction({ type: 'buyDev' }); }
  else if (a === 'trade') { ui.build = null; ui.trade = { tab: 'bank', give: null, get: null, og: E.zero(), ow: E.zero() }; ui.modal = 'trade'; renderGame(); }
  else if (a === 'end') { ui.build = null; sendAction({ type: 'endTurn' }); }
});
function diceHistoryHtml() {
  const V = app.V; if (!V) return '';
  const chip = (q, o, gold) => `<span class="dg ${q === app.mySeat ? 'me' : ''}">${pnHtml(q)} ${gold ? '✨' : ''}+${resHtml(o)}</span>`;
  let h = '';
  if (V.order) {
    const keys = V.order.keys || {};
    if (V.order.result) h += `<div class="dh"><b>Başlangıç sırası</b><div>${V.order.result.map(r => `${pnHtml(r.p)} <span class="muted">(${r.key.join('/')})</span>`).join(' → ')}</div></div>`;
    else h += `<div class="dh"><b>Sıra zarları</b><div>${V.players.map(Q => `${pnHtml(Q.id)}: ${keys[Q.id] ? keys[Q.id].join('/') : '…'}`).join(' · ')}</div></div>`;
  }
  const n = V.players.length, list = (V.history || []).slice(-n).reverse();
  if (list.length) h += `<div class="small" style="margin:6px 0 2px">Son ${list.length} zar (en yeni üstte)</div>`;
  for (const e of list) {
    const lines = Object.keys(e.gains).map(q => chip(+q, e.gains[q])).concat(Object.keys(e.gold || {}).map(q => chip(+q, e.gold[q], true)));
    h += `<div class="dh ${e.p === app.mySeat ? 'mine' : ''}"><div><b class="ds">${e.s}</b> ${pnHtml(e.p)} <span class="muted">(${e.d[0]}+${e.d[1]}) · ${e.turn}. tur</span></div><div>${e.s === 7 ? '🦹 Hırsız/korsan, kaynak yok' : lines.length ? lines.join(' ') : '<span class="muted">Kimse kaynak alamadı</span>'}</div></div>`;
  }
  return h || '<div class="muted">Henüz zar atılmadı.</div>';
}
function renderLog() {
  if (app.mode !== 'game') return;
  const L = $('logList'); let h;
  if (ui.logTab === 'log') h = (app.V ? app.V.log.slice(-90) : []).map(t => t.startsWith('— Sıra') ? `<div class="tn">${fmtLog(t)}</div>` : `<div>${fmtLog(t)}</div>`).join('');
  else if (ui.logTab === 'dice') h = diceHistoryHtml();
  else { h = app.chat.map(c => c.seat < 0 ? `<div class="muted">ℹ️ ${esc(c.text)}</div>` : `<div><b class="pn" style="--c:${app.V && app.V.players[c.seat] ? app.V.players[c.seat].color : '#fff'}">${esc(c.name)}:</b> ${esc(c.text)}</div>`).join('') || '<div class="muted">Henüz mesaj yok. Selam ver!</div>'; if (ui.logOpen) ui.unread = 0; }
  if (L.dataset.h !== h) { L.innerHTML = h; L.dataset.h = h; L.scrollTop = L.scrollHeight; }
  $('chatDot').classList.toggle('hidden', !ui.unread); $('btnLog').textContent = ui.unread ? '💬•' : '💬';
  $('chatForm').classList.toggle('hidden', ui.logTab !== 'chat' || app.role === 'solo');
  document.querySelectorAll('.ltabs [data-tab]').forEach(b => b.classList.toggle('sel', b.dataset.tab === ui.logTab));
}
document.querySelector('.ltabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) { ui.logTab = b.dataset.tab; ui.logOpen = true; applyLogOpen(); renderLog(); } });
function applyLogOpen() { $('logbox').classList.toggle('closed', !ui.logOpen); $('logToggle').textContent = ui.logOpen ? '▾' : '▸'; $('hud').classList.toggle('logopen', ui.logOpen); }
$('logToggle').onclick = () => { ui.logOpen = !ui.logOpen; applyLogOpen(); renderLog(); };
$('dicebox').addEventListener('click', () => { ui.logTab = 'dice'; ui.logOpen = true; applyLogOpen(); renderLog(); });
$('btnLog').onclick = () => { ui.logOpen = !ui.logOpen; if (ui.logOpen && ui.unread) ui.logTab = 'chat'; applyLogOpen(); renderLog(); };
$('chatForm').addEventListener('submit', e => { e.preventDefault(); sendChat($('chatIn').value); $('chatIn').value = ''; });
$('btnCam').onclick = () => board3d.resetCamera();
$('btnPhoto').onclick = () => photoMode(true);
const setSndBtn = () => { $('btnSnd').textContent = sfx.muted ? '🔇' : '🔊'; $('btnSnd').title = sfx.muted ? 'Sesi aç' : 'Sesi kapat'; };
$('btnSnd').onclick = () => { sfx.unlock(); sfx.setMuted(!sfx.muted); setSndBtn(); }; setSndBtn();
$('btnMenu').onclick = () => { ui.modal = 'menu'; renderModal(); };
function renderOffer() {
  const V = app.V, me = app.mySeat, O = V.offer, box = $('offerbox');
  if (!O || V.phase !== 'main') { box.innerHTML = ''; return; }
  const from = V.players[O.from];
  if (O.from === me) {
    box.innerHTML = `<div class="ofh">Teklifin: ${resHtml(O.give)} verip ${resHtml(O.want)} istiyorsun</div>` + V.players.filter(Q => Q.id !== me).map(Q => {
      const r = O.resp[Q.id]; return `<div class="ofr"><span>${pnHtml(Q.id)}</span>${r === undefined ? '<span class="muted">düşünüyor…</span>' : r ? `<button class="b sm primary" data-o="confirm" data-v="${Q.id}">✅ Takas et</button>` : '<span class="muted">❌ reddetti</span>'}</div>`;
    }).join('') + `<div class="ofr"><span></span><button class="b sm ghost" data-o="cancel">Teklifi geri çek</button></div>`;
  } else {
    const r = O.resp[me], can = E.has(V, me, O.want);
    box.innerHTML = `<div class="ofh">${pnHtml(O.from)} teklif ediyor</div><div class="ofr"><span>Sana verir: ${resHtml(O.give)}<br>Senden ister: ${resHtml(O.want)}</span></div>` +
      (r === undefined ? `<div class="ofr"><span>${can ? '' : '<span class="warn">Elinde istenen kaynaklar yok.</span>'}</span><button class="b sm primary" data-o="accept" ${can ? '' : 'disabled'}>Kabul</button><button class="b sm" data-o="reject">Reddet</button></div>`
        : `<div class="ofr"><span class="muted">${r ? `Kabul ettin — ${esc(from.name)} onayı bekleniyor` : 'Reddettin'}</span></div>`);
  }
}
$('offerbox').addEventListener('click', e => {
  const b = e.target.closest('[data-o]'); if (!b || b.disabled) return; const o = b.dataset.o;
  if (o === 'confirm') sendAction({ type: 'confirmTrade', with: +b.dataset.v });
  else if (o === 'cancel') sendAction({ type: 'cancelOffer' });
  else if (o === 'accept' || o === 'reject') { app.waitAct = false; sendAction({ type: 'respond', accept: o === 'accept' }); }
});
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (document.body.classList.contains('photo')) photoMode(false);
  else if (ui.build) { ui.build = null; ui.moveFrom = null; renderGame(); }
  else if (['trade', 'rules', 'menu', 'plenty', 'monopoly'].includes(ui.modal)) { ui.modal = null; renderModal(); }
});

// ---------- Pencereler ----------
function hideModal() { $('modal').classList.add('hidden'); }
function stepper(r, val, act, extra) { return `<div class="st">${icon(r)}<span>${E.RTR[r]}</span><span class="muted">${extra ?? ''}</span><button data-m="${act}-" data-r="${r}">−</button><b>${val}</b><button data-m="${act}+" data-r="${r}">+</button></div>`; }
function modalKey() {
  const V = app.V, me = app.mySeat;
  if (ui.modal === 'hostLost' || ui.modal === 'leave') return ui.modal;
  if (V && app.mode === 'game') {
    if (V.phase === 'over' && !ui.winSeen) return 'win';
    if (V.pending && V.pending.kind === 'discard' && V.pending.need[me] != null) return 'discard';
    if (V.pending && V.pending.kind === 'steal' && V.current === me) return 'steal';
    if (V.pending && V.pending.kind === 'gold' && V.pending.need[me] != null) return 'gold';
  }
  return ui.modal;
}
function renderModal() {
  const key = modalKey();
  if (key !== ui.shownKey) { if (key === 'discard' || key === 'gold') ui.dc = E.zero(); ui.shownKey = key; }
  if (!key) { hideModal(); return; }
  const V = app.V, me = app.mySeat; let h = '';
  const head = (t, x) => `<div class="mhead"><h2>${t}</h2>${x ? '<button class="x" data-m="close" aria-label="Kapat">✕</button>' : ''}</div>`;
  if (key === 'discard') {
    const need = V.pending.need[me], R = V.players[me].res, s = E.sumObj(ui.dc);
    h = head(`${need} kart atmalısın`) + `<p class="small">7 geldi ve elinde 7'den fazla kart var. Yarısını bankaya geri ver.</p><div class="steps">${E.RES.map(r => stepper(r, ui.dc[r], 'dc', `(${R[r]})`)).join('')}</div><p class="msg">${s} / ${need} seçildi</p><button class="b big primary mbtn" data-m="dcok" ${s === need ? '' : 'disabled'}>Kartları at</button>`;
  } else if (key === 'gold') {
    const need = Math.min(V.pending.need[me], E.sumObj(V.bank)), s = E.sumObj(ui.dc);
    h = head(`✨ Altın nehri: ${need} kaynak seç`) + `<p class="small">Altın nehrine komşu yerleşimin üretti. Bankadan istediğin kaynakları al.</p><div class="steps">${E.RES.map(r => stepper(r, ui.dc[r], 'gd', `(banka ${V.bank[r]})`)).join('')}</div><p class="msg">${s} / ${need} seçildi</p><button class="b big primary mbtn" data-m="gdok" ${s === need ? '' : 'disabled'}>Al</button>`;
  } else if (key === 'steal') {
    h = head('Kimden kart çalacaksın?') + `<div class="choices">${V.pending.victims.map(q => `<button class="choice" data-m="steal" data-r="${q}">${pnHtml(q)} — ${V.players[q].handCount} kart</button>`).join('')}</div>`;
  } else if (key === 'win') {
    const rows = V.players.map(Q => ({ Q, v: E.vp(V, Q.id, true) })).sort((a, b) => b.v - a.v);
    h = head(V.winner === me ? '🏆 Kazandın!' : `🏆 ${esc(V.players[V.winner].name)} kazandı`) + `<p class="small">${V.turnNo}. turda oyun bitti.</p><table class="score">${rows.map(({ Q, v }) => `<tr><td>${pnHtml(Q.id)}</td><td class="small">${Q.knights} şövalye · ${Q.roadLen} yol</td><td>${v} puan</td></tr>`).join('')}</table>
      ${app.role !== 'client' ? '<button class="b big primary mbtn" data-m="again">Yeni oyun (aynı oda)</button>' : '<p class="small">Kurucu yeni oyun başlatırsa otomatik olarak lobiye geçeceksin.</p>'}<button class="b big mbtn" data-m="seen">Tahtaya bak</button><button class="b big ghost mbtn" data-m="tomenu">Ana menü</button>`;
  } else if (key === 'trade') {
    const T = ui.trade, R = V.players[me].res;
    let body;
    if (T.tab === 'bank') {
      const ok = T.give && T.get && T.give !== T.get && R[T.give] >= E.tradeRatio(V, me, T.give) && V.bank[T.get] > 0;
      body = `<p class="small">Elindeki bir kaynaktan oran kadar ver, bankadan 1 kaynak al. Limanın varsa oran düşer.</p>
      <div class="lbl">Veriyorum</div><div class="rrow">${E.RES.map(r => { const ra = E.tradeRatio(V, me, r); return `<button class="rb ${T.give === r ? 'sel' : ''}" data-m="give" data-r="${r}" ${R[r] >= ra ? '' : 'disabled'}>${icon(r)}<small>${ra}:1 · ${R[r]}</small></button>`; }).join('')}</div>
      <div class="lbl">Alıyorum</div><div class="rrow">${E.RES.map(r => `<button class="rb ${T.get === r ? 'sel' : ''}" data-m="get" data-r="${r}" ${V.bank[r] > 0 && r !== T.give ? '' : 'disabled'}>${icon(r)}<small>${E.RTR[r]}</small></button>`).join('')}</div>
      <button class="b big primary mbtn" data-m="dobank" ${ok ? '' : 'disabled'}>Takas yap</button>`;
    } else {
      const valid = E.sumObj(T.og) > 0 && E.sumObj(T.ow) > 0 && !E.RES.some(r => T.og[r] && T.ow[r]);
      const col = (k, o) => E.RES.map(r => `<div class="st">${icon(r)}<span></span><button data-m="${k}-" data-r="${r}">−</button><b>${o[r]}</b><button data-m="${k}+" data-r="${r}">+</button></div>`).join('');
      body = `<p class="small">Teklifin masadaki herkese gider. Kabul edenlerden birini seçip takası tamamlarsın.</p><div class="two"><div><div class="lbl">Veriyorum</div><div class="steps">${col('og', T.og)}</div></div><div><div class="lbl">İstiyorum</div><div class="steps">${col('ow', T.ow)}</div></div></div>
      <button class="b big primary mbtn" data-m="offer" ${valid ? '' : 'disabled'}>Teklif et</button>`;
    }
    h = head('Ticaret', true) + `<div class="tabs"><button class="${T.tab === 'bank' ? 'sel' : ''}" data-m="tab" data-r="bank">Banka / Liman</button><button class="${T.tab === 'players' ? 'sel' : ''}" data-m="tab" data-r="players">Oyunculara teklif</button></div>` + body;
  } else if (key === 'plenty') {
    const s = E.sumObj(ui.plenty);
    h = head('Bolluk Yılı', true) + `<p class="small">Bankadan istediğin 2 kaynağı seç.</p><div class="steps">${E.RES.map(r => stepper(r, ui.plenty[r], 'pl', `(banka ${V.bank[r]})`)).join('')}</div><button class="b big primary mbtn" data-m="plok" ${s === 2 ? '' : 'disabled'}>Al</button>`;
  } else if (key === 'monopoly') {
    h = head('Tekel', true) + `<p class="small">Bir kaynak seç: diğer herkes elindeki tamamını sana verir.</p><div class="rrow">${E.RES.map(r => `<button class="rb" data-m="mono" data-r="${r}">${icon(r)}<small>${E.RTR[r]}</small></button>`).join('')}</div>`;
  } else if (key === 'menu') {
    h = head('Menü', true) + `<div class="choices"><button class="choice" data-m="rules">📖 Kurallar</button><button class="choice" data-m="cam">🎯 Kamerayı sıfırla</button><button class="choice" data-m="photo">📷 Fotoğraf modu</button>${gfxSeg()}<div class="lbl">Günün saati</div>${daySeg('m')}${app.role !== 'client' ? `<div class="lbl">Bot hızı</div><div class="seg">${[['fast', 'Hızlı'], ['normal', 'Normal'], ['slow', 'Yavaş']].map(([k, t]) => `<button data-m="speed" data-r="${k}" class="${app.speed === k ? 'sel' : ''}">${t}</button>`).join('')}</div>` : ''}<button class="choice" data-m="leave">🚪 Ana menüye dön</button></div>`;
  } else if (key === 'rules') {
    h = head('Kurallar', true) + `<ul class="rules">
      <li><b>Amaç:</b> belirlenen zafer puanına (genelde 10) kendi turunda ilk ulaşan kazanır.</li>
      <li><b>Puanlar:</b> köy 1, şehir 2, En Uzun Yol (en az 5 parça) 2, En Büyük Ordu (en az 3 şövalye) 2, Zafer Puanı kartı 1.</li>
      <li><b>Üretim:</b> zar toplamı hangi arazide yazıyorsa ona değen köyler 1, şehirler 2 kaynak alır. Hırsızın üstünde durduğu arazi üretmez.</li>
      <li><b>7 gelirse:</b> 7'den fazla kartı olan yarısını atar; zarı atan hırsızı taşır ve oraya komşu birinden 1 kart çalar.</li>
      <li><b>Maliyetler:</b> yol 🌲🧱 · köy 🌲🧱🐑🌾 · şehir 🌾🌾⛰️⛰️⛰️ (köyün yerine) · gelişim kartı 🐑🌾⛰️.</li>
      <li><b>Mesafe kuralı:</b> iki yerleşim arasında en az bir boş köşe olmalı; yeni köy kendi yoluna bağlı olmalı.</li>
      <li><b>Gelişim kartı:</b> aldığın tur oynayamazsın, turda en fazla 1 kart. Şövalye zardan önce de oynanabilir.</li>
      <li><b>Ticaret:</b> banka 4:1, genel liman 3:1, özel liman 2:1. Masaya teklif açabilirsin; kabul edenlerden birini seçersin.</li>
      <li><b>Takımada haritaları:</b> ⛵ gemi 🌲🐑 ile yapılır ve deniz kenarlarına konur; köyüne ya da diğer gemine bağlanmalı. Yol ile gemi ancak bir köy/şehirde birleşir. Kurulum ana adada yapılır; başka bir adaya kurduğun ilk köy +2 puan. En uzun yol hesabına gemiler de girer.</li>
      <li><b>Korsan:</b> takımadalarda 7 ya da şövalyede hırsız yerine korsanı bir deniz alanına taşıyabilirsin; o alana komşu gemisi olandan kart çalarsın. Korsanın yanına gemi konamaz, oradaki gemi taşınamaz.</li>
      <li><b>Gemi taşıma:</b> turda bir kez, açık bir gemi rotasının ucundaki gemiyi (o tur yapılmamışsa) başka uygun bir deniz kenarına taşıyabilirsin.</li>
      <li><b>Altın nehri:</b> zarı geldiğinde komşu köy 1, şehir 2 kaynak üretir; hangi kaynak olacağını sen seçersin.</li>
      <li><b>Başlangıç:</b> herkes zar atar; en yüksek atan ilk yerleşir (beraberlikte berabere kalanlar tekrar atar).</li>
      <li><b>Kalabalık masa:</b> 5–6 kişide banka 24, 7–8 kişide 30 kart; gelişim destesi de büyür.</li></ul>`;
  } else if (key === 'leave') {
    h = head('Ana menüye dön?') + `<p>${app.role === 'host' ? 'Odayı sen kurdun: çıkarsan herkesin bağlantısı kopar. Oyun kaydedilir; ana menüden “Kayıtlı oyunu sürdür” ile aynı kodla tekrar açabilirsin.' : 'Oyun kaydedilir.'}</p><button class="b big primary mbtn" data-m="leaveyes">Evet, çık</button><button class="b big mbtn" data-m="close">Vazgeç</button>`;
  } else if (key === 'hostLost') {
    h = head('Kurucuyla bağlantı koptu') + `<p>Oyun kurucunun tarayıcısında dönüyor. Sekmesi kapandıysa ya da interneti gittiyse, o “Kayıtlı oyunu sürdür” dediğinde aynı kodla geri katılabilirsin.</p><button class="b big primary mbtn" data-m="rejoin">Yeniden bağlan (${esc(app.code)})</button><button class="b big mbtn" data-m="tomenu">Ana menü</button>`;
  }
  $('mbox').innerHTML = h; $('modal').classList.remove('hidden');
}
$('mbox').addEventListener('click', e => {
  const b = e.target.closest('[data-m]'); if (!b || b.disabled) return;
  const m = b.dataset.m, r = b.dataset.r, V = app.V, me = app.mySeat;
  const T = ui.trade;
  switch (m) {
    case 'close': ui.modal = null; break;
    case 'dc+': if (ui.dc[r] < V.players[me].res[r] && E.sumObj(ui.dc) < V.pending.need[me]) ui.dc[r]++; break;
    case 'dc-': if (ui.dc[r] > 0) ui.dc[r]--; break;
    case 'gd+': if (E.sumObj(ui.dc) < Math.min(V.pending.need[me], E.sumObj(V.bank)) && ui.dc[r] < V.bank[r]) ui.dc[r]++; break;
    case 'gd-': if (ui.dc[r] > 0) ui.dc[r]--; break;
    case 'gdok': { app.waitAct = false; const res = E.RES.flatMap(x => Array(ui.dc[x]).fill(x)); sendAction({ type: 'pickGold', res }); return; }
    case 'dcok': app.waitAct = false; sendAction({ type: 'discard', cards: Object.assign({}, ui.dc) }); return;
    case 'steal': sendAction({ type: 'steal', victim: +r }); return;
    case 'seen': ui.winSeen = true; break;
    case 'again': backToLobby(); return;
    case 'tomenu': ui.modal = null; goMenu(); return;
    case 'tab': T.tab = r; break;
    case 'give': T.give = r; if (T.get === r) T.get = null; break;
    case 'get': T.get = r; break;
    case 'dobank': sendAction({ type: 'bankTrade', give: T.give, get: T.get }); if (app.role !== 'client') { const NV = app.V; if (NV.players[me].res[T.give] < E.tradeRatio(NV, me, T.give)) T.give = null; } else { ui.modal = null; } break;
    case 'og+': if (T.og[r] < V.players[me].res[r]) { T.og[r]++; T.ow[r] = 0; } break;
    case 'og-': if (T.og[r] > 0) T.og[r]--; break;
    case 'ow+': if (T.ow[r] < 9) { T.ow[r]++; T.og[r] = 0; } break;
    case 'ow-': if (T.ow[r] > 0) T.ow[r]--; break;
    case 'offer': ui.modal = null; sendAction({ type: 'offer', give: Object.assign({}, T.og), want: Object.assign({}, T.ow) }); return;
    case 'pl+': if (E.sumObj(ui.plenty) < 2 && ui.plenty[r] < V.bank[r]) ui.plenty[r]++; break;
    case 'pl-': if (ui.plenty[r] > 0) ui.plenty[r]--; break;
    case 'plok': { const res = E.RES.flatMap(x => Array(ui.plenty[x]).fill(x)); ui.modal = null; sendAction({ type: 'playDev', card: 'plenty', res }); return; }
    case 'mono': ui.modal = null; sendAction({ type: 'playDev', card: 'monopoly', res: r }); return;
    case 'rules': ui.modal = 'rules'; break;
    case 'cam': ui.modal = null; board3d.resetCamera(); break;
    case 'photo': photoMode(true); return;
    case 'cycle': gfx.cycle = true; store.set('ak-daycycle', true); break;
    case 'dayt': setFixedTime(+r); break;
    case 'speed': app.speed = r; store.set('ak-speed', r); break;
    case 'leave': ui.modal = null; askLeave(); return;
    case 'leaveyes': ui.modal = null; goMenu(); return;
    case 'rejoin': { ui.modal = null; hideModal(); const code = app.code; try { app.net && app.net.close(); } catch (x) { } joinRoom(code); return; }
  }
  renderModal(); if (app.mode === 'game') renderGame();
});

setInterval(() => { if (app.mode === 'game') { const mx = board3d.focusMix(); if (mx) mx.night = board3d.night || 0; sfx.ambientMix(mx); } }, 250);
document.addEventListener('click', e => { const b = e.target.closest('[data-g]'); if (!b) return; if (b.dataset.g === 'q') setGfxQuality(b.dataset.r); });
// Sekme kapanırken bağlantıları hemen kapat ki karşı taraf beklemesin
window.addEventListener('pagehide', () => { try { save(); } catch (e) { } try { app.net && app.net.close(); } catch (e) { } });
// ---------- Başlangıç ----------
goMenu();
if (/[?&]autotest/.test(location.search)) window.__app = { dice3d, app, ui, E, SPEEDS, Bots, startHosting, joinRoom, startGame, sendAction, renderGame, board3d, onPick, highlights };
