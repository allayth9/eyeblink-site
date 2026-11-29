/* Eyeblink Studio — notifications on this device (Web Push), and one page for when the internet is gone.
   Pages always come from the network; nothing of the site is cached. Only the offline page and the few files it names
   (its light script, fonts, icon) are kept, and shown in place of the browser's error page when a page cannot be fetched. */
var OFF='eb-offline-1', PAGES=['/offline','/en/offline'], kept=0;
function keep(){   // the offline pages and every file of this site they name, fetched fresh
  kept=Date.now();
  return caches.open(OFF).then(function(c){ return Promise.all(PAGES.map(function(u){
    return fetch(u,{cache:'no-store'}).then(function(r){ if(!r.ok) return;
      return r.clone().text().then(function(h){
        var urls=[], m, re=/(?:src|href)="(\/[^"#]+)"|url\((\/assets\/[^)]+)\)/g;
        while((m=re.exec(h))) urls.push(m[1]||m[2]);
        return c.addAll(urls).then(function(){ return c.put(u,r); });
      });
    });
  })); }).catch(function(){});
}
self.addEventListener('install',function(e){ self.skipWaiting(); e.waitUntil(keep()); });
self.addEventListener('activate',function(e){ e.waitUntil(Promise.all([
  caches.keys().then(function(ks){ return Promise.all(ks.filter(function(k){ return k.indexOf('eb-offline')===0&&k!==OFF; }).map(function(k){ return caches.delete(k); })); }),
  self.registration.navigationPreload? self.registration.navigationPreload.enable() : null,
  self.clients.claim()])); });
self.addEventListener('fetch',function(e){
  var r=e.request, u=new URL(r.url);
  if(r.method!=='GET'||u.origin!==location.origin||/^\/(api|admin)\//.test(u.pathname)) return;
  if(r.mode==='navigate'){
    e.respondWith(Promise.resolve(e.preloadResponse).then(function(p){ return p||fetch(r); }).then(function(res){
      if(Date.now()-kept>864e5) e.waitUntil(keep());   // refresh the kept page about once a day, while the internet is here
      return res;
    }).catch(function(){ return caches.match(/^\/en\//.test(u.pathname)?'/en/offline':'/offline').then(function(m){ return m||Response.error(); }); }));
    return;
  }
  // the offline page's own files: from the network as always, the kept copy only when there is none
  if(/^\/assets\//.test(u.pathname)) e.respondWith(fetch(r).catch(function(){ return caches.match(r).then(function(m){ return m||Response.error(); }); }));
});
self.addEventListener('push',function(e){
  var d={}; try{ d=e.data?e.data.json():{}; }catch(_){ d={body:e.data&&e.data.text()}; }
  var url=d.url||'/workspace';
  e.waitUntil(self.registration.showNotification(d.title||'Eyeblink Studio',{ body:d.body||'', tag:d.tag||'eb', renotify:true, lang:d.lang||'ar', dir:d.dir||'rtl',
    icon:'/assets/img/icon-192.png', badge:'/assets/img/badge-72.png', data:{url:url} }));
});
self.addEventListener('notificationclick',function(e){
  e.notification.close(); var url=(e.notification.data&&e.notification.data.url)||'/workspace';
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(function(list){
    for(var i=0;i<list.length;i++){ var c=list[i]; if(/\/workspace/.test(c.url)&&'focus' in c){ return c.navigate(url).then(function(w){ return (w||c).focus(); }).catch(function(){ return c.focus(); }); } }
    return self.clients.openWindow(url);
  }));
});
