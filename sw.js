// Halaman utama memakai jaringan lebih dulu agar pembaruan langsung terlihat; aset lain memakai cache agar tetap bisa dibuka offline.
const C="mavenza-v11-original-protected";
self.addEventListener("install",()=>self.skipWaiting());
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==C&&k.startsWith("mavenza-")).map(k=>caches.delete(k)))).then(()=>clients.claim())));
self.addEventListener("fetch",e=>{
  const r=e.request,u=new URL(r.url);
  if(r.method!=="GET"||!(u.origin===location.origin||/(^|\.)(cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net|fonts\.googleapis\.com|fonts\.gstatic\.com)$/.test(u.host)))return;
  if(u.origin===location.origin&&u.pathname.startsWith("/api/"))return;
  const nav=r.mode==="navigate"||(u.origin===location.origin&&(u.pathname==="/"||u.pathname==="/index.html"));
  e.respondWith(caches.open(C).then(async c=>{
    const hit=await c.match(r);
    const net=fetch(r).then(res=>{if(res.status===200||res.type==="opaque")c.put(r,res.clone()).catch(()=>{});return res}).catch(()=>null);
    if(nav)return (await net)||hit||Response.error();
    return hit||(await net)||Response.error();
  }));
});
