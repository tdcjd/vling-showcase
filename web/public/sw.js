// Minimal showcase service worker. Never cache API responses, chat content, or credentials.
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('push',event=>{
  const data=event.data?.json()||{};
  event.waitUntil(self.registration.showNotification('Vling Showcase',{body:typeof data.body==='string'?data.body:'Demo notification',icon:'/icon.svg',data:{url:'/'}}));
});
self.addEventListener('notificationclick',event=>{event.notification.close();event.waitUntil(self.clients.openWindow('/'));});
