const CACHE = 'homer-shell-v59';
const shell = [
  '/skill-figures.js', '/field-lessons.js',
  ...'alarms shutoffs dryer hoses weatherstrip aerator showerhead sinkleak seat hinges screen washer sprayarms fridgeseal purifier bathfan descale drafts gutters spigot sprinklers trim rain'.split(' ').flatMap(id=>['/'+id+'-guide.pdf','/'+id+'-quick.pdf']),
  '/hood-guide.pdf', '/hood-quick.pdf',
  '/repairs.js', '/diagrams.js', '/patch-guide.pdf', '/patch-quick.pdf', '/studs-guide.pdf', '/studs-quick.pdf', '/door-guide.pdf', '/door-quick.pdf', '/knob-guide.pdf', '/knob-quick.pdf', '/caulk-guide.pdf', '/caulk-quick.pdf', '/drain-guide.pdf', '/drain-quick.pdf', '/faucet-guide.pdf', '/faucet-quick.pdf', '/toilet-guide.pdf', '/toilet-quick.pdf',
  '/', '/landscape.svg', '/index.html', '/app.css', '/app.js', '/floor-plan.html','/flights.js', '/precision.js', '/precision-ui.js', '/escape.js', '/escape-pdf.js', '/plan-model.js', '/plan-host.js', '/tour.js', '/demo.js', '/skills.css', '/repaint.js', '/paint-art.js', '/materials.js','/material-ui.js','/skill-terms.js','/skills.js','/learning.js','/filter-lessons.js','/skill-work.js','/air-guide.pdf','/air-quick.pdf','/water-guide.pdf','/water-quick.pdf','/dishwasher-guide.pdf','/dishwasher-quick.pdf', '/repaint-guide.pdf', '/repaint-quick.pdf', '/handoff.js', '/week.js', '/projects.js', '/household.js', '/reminders.js', '/scan.js', '/editor.js', '/inventory.js', '/domain.js', '/supplies.js', '/domain-ui.js', '/home.js', '/navigation.js','/safety.js', '/export-template.html',
  '/manifest.webmanifest','/icon-192.png','/icon-512.png','/vendor/firebase-app.js',
  '/vendor/firebase-auth.js','/vendor/firebase-functions.js'];
self.addEventListener('install', event => event.waitUntil((async () => {
  const cache = await caches.open(CACHE);
  // Fetch with a release-specific URL but retain the canonical offline keys.
  // Never activate a partial shell or cache the SPA fallback as JavaScript.
  await Promise.all(shell.map(async path => {
    const response = await fetch(path + '?shell=' + CACHE, {cache:'no-store'});
    const html = response.headers.get('content-type')?.includes('text/html');
    if (!response.ok || (path.endsWith('.pdf')&&!response.headers.get('content-type')?.includes('application/pdf')) || (html && path !== '/' && !path.endsWith('.html'))) {
      throw Error('Unable to cache ' + path);
    }
    await cache.put(path, response);
  }));
  const config = await fetch('/__/firebase/init.json').catch(()=>null);
  const configPath='/__/firebase/init.json';
  if (config?.ok && config.headers.get('content-type')?.includes('json')) await cache.put(configPath,config);
  else if(!['localhost','127.0.0.1'].includes(location.hostname)){
    const saved=await caches.match(configPath);
    if(!saved)throw Error('Firebase configuration unavailable');
    await cache.put(configPath,saved);
  }
  await self.skipWaiting();
})()));
self.addEventListener('activate', event => event.waitUntil((async () => {
  for (const key of await caches.keys()) if (key.startsWith('homer-shell-') && key !== CACHE) await caches.delete(key);
  await self.clients.claim();
})()));
self.addEventListener('fetch', event => {
  const {request} = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin) return;
  const path = url.pathname;
  if (shell.includes(path) || path === '/__/firebase/init.json') {
    event.respondWith(caches.open(CACHE).then(async cache => (await cache.match(path)) || fetch(request)));
  } else if (request.mode === 'navigate' && !path.startsWith('/__/')) {
    event.respondWith(fetch(request).catch(()=>caches.match('/index.html')));
  }
});

self.addEventListener('push',event=>{
  const {body='Check your upcoming tasks.',overdue,target,test}=event.data?.json()||{};
  if(typeof test==='string'&&/^[a-f0-9]{24}$/.test(test)){
    event.waitUntil(self.registration.showNotification('Homer · Cloud test',{
      body,icon:'/icon-192.png',tag:'homer-cloud-test',data:{test}
    }).then(async()=>{
      for(const client of await self.clients.matchAll({type:'window'}))client.postMessage({action:'cloud-test',test});
    }));
    return;
  }
  const notification=self.registration.showNotification('Homer · Reminders',{
    body,data:target||null,icon:'/icon-192.png',tag:'homer-due',renotify:true
  });
  const badge=async()=>{
    if(!Number.isSafeInteger(overdue)||overdue<0)return;
    if(overdue===0&&self.navigator.clearAppBadge)await self.navigator.clearAppBadge();
    else await self.navigator.setAppBadge?.(overdue);
  };
  event.waitUntil(Promise.all([notification,badge().catch(()=>{})]));
});
self.addEventListener('notificationclick',event=>{
  event.notification.close();
  event.waitUntil((async()=>{
    const windows=await self.clients.matchAll({type:'window'});
    const app=windows.find(client=>new URL(client.url).pathname==='/');
    const target=event.notification.data;
    if(target?.test)return app?app.focus():self.clients.openWindow('/');
    const valid=target&&[target.home,target.item].every(v=>typeof v==='string'&&/^[a-zA-Z0-9_-]{1,128}$/.test(v));
    if(!app)return self.clients.openWindow(valid?'/#work/'+target.home+'/'+target.item:'/#reminders');
    await app.focus();
    app.postMessage(valid?{action:'open-work',...target}:'open-reminders');
  })());
});
