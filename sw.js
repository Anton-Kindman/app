const PRE = 'planner-v4-', SIDE = 'side';
const by = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const te = new TextEncoder(), gcm = (i, a) => ({name:'AES-GCM', iv:by(i), additionalData:te.encode(a)});
const db = (mode, f) => new Promise((ok, no) => {
  const r = indexedDB.open('planner-v4', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('k');
  r.onerror = () => no(r.error);
  r.onsuccess = () => {
    const d = r.result, t = d.transaction('k', mode), q = f(t.objectStore('k'));
    t.oncomplete = () => { d.close(); ok(q.result); };
    t.onabort = t.onerror = () => { d.close(); no(t.error); };
  };
});
const mine = () => db('readonly', s => s.getAll());
async function pick(p, ks){
  for (const k of p.k) for (const x of ks) if (x.s === k.s && x.n === k.n){
    let raw; try { raw = await crypto.subtle.decrypt(gcm(k.i, 'k' + p.f), x.key, by(k.w)); } catch(e){ continue; }
    return crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
  }
  return null;
}
const body = async (p, key) => JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt(gcm(p.i, 'd' + p.f + p.b), key, by(p.d))));

const B = '202612301853971e7a', C = PRE + B, F = {'index.html':'k9rRDXau/DCWfDJiaVl0dP4P3JuPRBLLxeGFp+z/ZBs=', 'manifest.json':'7RBSwGwcItp1g7Bfrqr77tFdPG1H81WkyqBlvlfmN80=', 'p.json':'oUgpV8Dj7T/XpubvzhN0tk0vsmb0wFxhCrtYh0XTYh0=', 'icon-180.png':'evPj9Dg5i7D38iC9GXj+wSL7Re0wtRp6FbntVeC8IP0=', 'icon-192.png':'wwMaWEKTDJn/+lrD1K/QjfZ+v3bABjBJA12Ti/X1+TE=', 'icon-512.png':'FpLCDz2qe0M4ZWPvy2FFCRCjW/3w05EHq+PLqkqTnLI=', 'onest-cyrillic-wght-normal.woff2':'Jku9vDLrnnRXqkuLaxAuFgtCFixawUSqOSpJNt8Hnw8=', 'onest-latin-wght-normal.woff2':'XjL+lKgYCU/Rx02VbZOWcZAGWCX/64QPSBxcPDNgeik='};
const at = n => new URL(n, registration.scope).href;
const sum = async b => btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest('SHA-256', b))));
const hit = n => caches.match(at(n), {cacheName:C});
const whole = async () => (await Promise.all(Object.keys(F).map(async n => { const r = await hit(n); return !!r && await sum(await r.arrayBuffer()) === F[n]; }))).every(Boolean);
async function fill(){
  if (await whole()) return;
  const got = await Promise.all(Object.keys(F).map(async n => {
    const r = await fetch(at(n), {cache:'reload'}); if (!r.ok) throw Error(n + ' ' + r.status);
    const b = await r.arrayBuffer(), h = await sum(b);
    if (h !== F[n]) throw Error(n);
    return [n, new Response(b, {headers:{'Content-Type':r.headers.get('Content-Type') || 'application/octet-stream'}})];
  }));
  const c = await caches.open(C);
  await Promise.all(got.map(([n, r]) => c.put(at(n), r)));
}
async function aside(){
  for (const k of await caches.keys()) if (k.startsWith(PRE) && k !== C && await caches.match(at(SIDE), {cacheName:k})) await caches.delete(k);
  await (await caches.open(C)).put(at(SIDE), new Response(B));
}
self.addEventListener('install', e => e.waitUntil((async () => {
  let other = false;
  try {
    await fill();
    let ks; try { ks = await mine(); } catch(x){ if (registration.active) throw x; ks = []; }
    if (ks.length){
      const p = await (await hit('p.json')).json(), k = await pick(p, ks);
      if (!k){ other = true; await aside(); throw Error('key'); }
      await body(p, k);
    }
    await self.skipWaiting();
  } catch(x){ if (!other) await caches.delete(C); throw x; }
})()));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith(PRE) && k !== C) await caches.delete(k);
  await (await caches.open(C)).delete(at(SIDE));
  await self.clients.claim();
})()));
let again;
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(registration.scope)) return;
  const n = new URL(e.request.url).pathname.slice(new URL(registration.scope).pathname.length) || 'index.html';
  if (!(n in F)) return;
  e.respondWith((async () => {
    let r = await hit(n); if (r) return r;
    again = again || fill().finally(() => { again = null; });
    try { await again; r = await hit(n); } catch(x){ registration.update().catch(() => {}); }
    return r || fetch(e.request);
  })());
});
