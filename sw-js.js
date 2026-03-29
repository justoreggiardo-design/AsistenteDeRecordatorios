// sw.js — Service Worker para notificaciones push persistentes
const CACHE = 'mis-tareas-v1';
const scheduled = {}; // taskId -> timeoutId

// Instalar y cachear archivos principales
self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE).then(c => c.addAll(['/', '/index.html', '/manifest.json']))
  );
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(self.clients.claim());
});

// Servir desde cache (offline)
self.addEventListener('fetch', e => {
  e.respondWith(
    caches.match(e.request).then(r => r || fetch(e.request))
  );
});

// Recibir mensajes desde la app
self.addEventListener('message', e => {
  const { type, task, id, ms } = e.data;

  if (type === 'SCHEDULE' && task && ms > 0) {
    // Cancelar si ya existía
    if (scheduled[task.id]) clearTimeout(scheduled[task.id]);

    scheduled[task.id] = setTimeout(() => {
      self.registration.showNotification('🔔 Recordatorio de tarea', {
        body: task.name + (task.materia ? ' · ' + task.materia : ''),
        icon: '/icon-192.png',
        badge: '/icon-192.png',
        tag: 'task-' + task.id,
        data: { taskId: task.id },
        actions: [
          { action: 'done', title: '✓ Completada' },
          { action: 'snooze', title: '⏰ En 1 hora' }
        ]
      });
      delete scheduled[task.id];
    }, ms);
  }

  if (type === 'CANCEL' && id) {
    if (scheduled[id]) { clearTimeout(scheduled[id]); delete scheduled[id]; }
  }
});

// Acciones al tocar la notificación
self.addEventListener('notificationclick', e => {
  e.notification.close();
  if (e.action === 'snooze') {
    const taskId = e.notification.data?.taskId;
    if (taskId) {
      scheduled[taskId] = setTimeout(() => {
        self.registration.showNotification('🔔 Recordatorio (reprogramado)', {
          body: e.notification.body,
          icon: '/icon-192.png',
          tag: 'task-' + taskId
        });
      }, 60 * 60 * 1000); // 1 hora
    }
  }
  // Abrir la app al tocar
  e.waitUntil(
    self.clients.matchAll({ type: 'window' }).then(clients => {
      if (clients.length > 0) return clients[0].focus();
      return self.clients.openWindow('/');
    })
  );
});
