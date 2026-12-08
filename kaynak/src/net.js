// Ada Kolonileri — ağ. Varsayılan: PeerJS (WebRTC, tarayıcıdan tarayıcıya). Test için ?net=local → BroadcastChannel.
(function (root) {
'use strict';
const PREFIX = 'adakoloni-v2-';
const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
function genCode() { let s = ''; for (let i = 0; i < 5; i++) s += ABC[Math.floor(Math.random() * ABC.length)]; return s; }
const normCode = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
const LOCAL = /[?&]net=local/.test(root.location ? root.location.search : '');

function mkConn(id, sendFn, closeFn) {
  const c = { id, _d: [], _c: [], closed: false,
    send(o) { if (!c.closed) try { sendFn(o); } catch (e) { } },
    onData(f) { c._d.push(f); }, onClose(f) { c._c.push(f); },
    close() { if (c.closed) return; try { closeFn(); } catch (e) { } c._fireClose(); },
    _fireData(d) { c._d.forEach(f => { try { f(d); } catch (e) { console.error(e); } }); },
    _fireClose() { if (c.closed) return; c.closed = true; c._c.forEach(f => f()); } };
  return c;
}
// ---------- PeerJS ----------
function peerHost(code, h) {
  if (!root.Peer) { h.onError('Ağ kütüphanesi yüklenemedi (internet bağlantını kontrol et).'); return null; }
  const peer = new root.Peer(PREFIX + code, { debug: 1 });
  peer.on('open', () => h.onReady(code));
  peer.on('connection', dc => {
    const c = mkConn(dc.peer + '#' + Math.random().toString(36).slice(2, 7), o => { if (dc.open) dc.send(o); }, () => dc.close());
    dc.on('data', d => c._fireData(d)); dc.on('close', () => c._fireClose()); dc.on('error', () => c._fireClose());
    dc.on('open', () => h.onConn(c));
  });
  peer.on('error', err => h.onError(err.type === 'unavailable-id' ? 'unavailable' : 'Ağ hatası: ' + (err.type || err)));
  peer.on('disconnected', () => { try { if (!peer.destroyed) peer.reconnect(); } catch (e) { } });
  return { close() { try { peer.destroy(); } catch (e) { } } };
}
function peerJoin(code, h) {
  if (!root.Peer) { h.onError('Ağ kütüphanesi yüklenemedi (internet bağlantını kontrol et).'); return null; }
  const peer = new root.Peer({ debug: 1 }); let opened = false, failed = false;
  const fail = m => { if (failed || opened) return; failed = true; h.onError(m); try { peer.destroy(); } catch (e) { } };
  peer.on('open', () => {
    const dc = peer.connect(PREFIX + code, { reliable: true });
    const c = mkConn('host', o => { if (dc.open) dc.send(o); }, () => dc.close());
    dc.on('data', d => c._fireData(d)); dc.on('close', () => c._fireClose()); dc.on('error', () => c._fireClose());
    dc.on('open', () => { opened = true; h.onOpen(c); });
    setTimeout(() => fail('Bağlantı kurulamadı (zaman aşımı). Kodu kontrol et ya da tekrar dene.'), 20000);
  });
  peer.on('error', err => fail(err.type === 'peer-unavailable' ? 'Bu kodla açık bir oda bulunamadı.' : 'Bağlantı hatası: ' + (err.type || err)));
  return { close() { try { peer.destroy(); } catch (e) { } } };
}
// ---------- Yerel test (aynı tarayıcıdaki sekmeler) ----------
function localHost(code, h) {
  const bc = new BroadcastChannel('ak-' + code), conns = new Map();
  bc.onmessage = ev => {
    const m = ev.data; if (m.to !== 'host') return;
    if (m.k === 'open') { const c = mkConn(m.from, o => bc.postMessage({ to: m.from, k: 'data', d: o }), () => bc.postMessage({ to: m.from, k: 'close' })); conns.set(m.from, c); bc.postMessage({ to: m.from, k: 'opened' }); h.onConn(c); }
    else if (m.k === 'data') { const c = conns.get(m.from); if (c) c._fireData(m.d); }
    else if (m.k === 'close') { const c = conns.get(m.from); if (c) { conns.delete(m.from); c._fireClose(); } }
  };
  setTimeout(() => h.onReady(code), 30);
  return { close() { for (const c of conns.values()) c.close(); bc.close(); } };
}
function localJoin(code, h) {
  const id = 'c' + Math.random().toString(36).slice(2, 8), bc = new BroadcastChannel('ak-' + code); let opened = false;
  const c = mkConn('host', o => bc.postMessage({ to: 'host', from: id, k: 'data', d: o }), () => bc.postMessage({ to: 'host', from: id, k: 'close' }));
  bc.onmessage = ev => { const m = ev.data; if (m.to !== id) return; if (m.k === 'opened') { opened = true; h.onOpen(c); } else if (m.k === 'data') c._fireData(m.d); else if (m.k === 'close') c._fireClose(); };
  bc.postMessage({ to: 'host', from: id, k: 'open' });
  setTimeout(() => { if (!opened) h.onError('Bu kodla açık bir oda bulunamadı.'); }, 2500);
  return { close() { c.close(); bc.close(); } };
}
root.Net = { genCode, normCode, LOCAL, host: LOCAL ? localHost : peerHost, join: LOCAL ? localJoin : peerJoin };
})(typeof window !== 'undefined' ? window : globalThis);
