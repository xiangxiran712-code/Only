// DOSSIER 极简通知通道（零缓存拦截，专职安卓/鸿蒙离屏系统弹窗与点击跳转）
self.addEventListener('install', () => {
    self.skipWaiting();
});

self.addEventListener('activate', (event) => {
    event.waitUntil(self.clients.claim());
});

self.addEventListener('notificationclick', (event) => {
    event.notification.close();
    const data = event.notification.data || {};
    event.waitUntil((async () => {
        const clientList = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
        for (const client of clientList) {
            if ('focus' in client) {
                await client.focus();
                client.postMessage({
                    type: 'DOSSIER_NOTIFY_CLICK',
                    kind: data.kind || 'single',
                    targetId: data.targetId || ''
                });
                return;
            }
        }
        if (self.clients.openWindow) {
            await self.clients.openWindow('./');
        }
    })());
});
