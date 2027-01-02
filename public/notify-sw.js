// 알림을 누르면 열려 있는 앱으로 돌아가고, 없으면 새로 연다. 서비스 워커(workbox가 만드는 sw.js)가 불러 쓴다.
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const home = self.registration.scope;
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
      const open = windows.find((client) => client.url.startsWith(home));
      if (open) return open.focus();
      return self.clients.openWindow(home);
    }),
  );
});
