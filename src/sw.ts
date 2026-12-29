// Custom Service Worker for PICASSO PWA
// Handles precaching, runtime caching, background Web Push display, and safe notification click routing.

import { clientsClaim } from 'workbox-core';
import { ExpirationPlugin } from 'workbox-expiration';
import {
  cleanupOutdatedCaches,
  createHandlerBoundToURL,
  precacheAndRoute,
} from 'workbox-precaching';
import { NavigationRoute, registerRoute } from 'workbox-routing';
import { CacheFirst, StaleWhileRevalidate } from 'workbox-strategies';

interface PrecacheManifestEntry {
  url: string;
  revision?: string | null;
}

interface PushEventLike extends Event {
  data?: {
    json: () => unknown;
    text: () => string;
  } | null;
  waitUntil: (promise: Promise<unknown>) => void;
}

interface NotificationCloseAndData {
  data?: { url?: string };
  close: () => void;
}

interface NotificationEventLike extends Event {
  notification: NotificationCloseAndData;
  waitUntil: (promise: Promise<unknown>) => void;
}

interface WindowClientLike {
  url: string;
  focus: () => Promise<WindowClientLike>;
  navigate?: (url: string) => Promise<WindowClientLike | null>;
}

interface PushServiceWorkerGlobal {
  __WB_MANIFEST: Array<PrecacheManifestEntry | string>;
  location: Location;
  skipWaiting: () => void;
  addEventListener: (type: string, listener: (event: Event) => void) => void;
  registration: {
    showNotification: (
      title: string,
      options: NotificationOptions & { renotify?: boolean }
    ) => Promise<void>;
  };
  clients: {
    matchAll: (options: { type: string; includeUncontrolled?: boolean }) => Promise<WindowClientLike[]>;
    openWindow?: (url: string) => Promise<WindowClientLike | null>;
  };
}

declare global {
  interface Window {
    __WB_MANIFEST?: Array<PrecacheManifestEntry | string>;
  }
}

const sw = self as unknown as PushServiceWorkerGlobal;

sw.skipWaiting();
clientsClaim();
cleanupOutdatedCaches();

// Precache app shell assets injected by vite-plugin-pwa (must stay literal `self.__WB_MANIFEST`)
precacheAndRoute(self.__WB_MANIFEST || []);

// SPA navigation fallback (only register when index.html is precached, i.e., production builds)
try {
  const navHandler = createHandlerBoundToURL('/index.html');
  const navRoute = new NavigationRoute(navHandler, {
    denylist: [/^\/api\//],
  });
  registerRoute(navRoute);
} catch {
  // In dev mode, index.html is not precached; ignore safely.
}

// Runtime caching for Google Fonts
registerRoute(
  ({ url }) => /^https:\/\/fonts\.(?:googleapis|gstatic)\.com\/.*/i.test(url.href),
  new CacheFirst({
    cacheName: 'picasso-google-fonts',
    plugins: [
      new ExpirationPlugin({
        maxEntries: 20,
        maxAgeSeconds: 60 * 60 * 24 * 365,
      }),
    ],
  })
);

// Runtime caching for Supabase public product media
registerRoute(
  ({ url }) =>
    /^https:\/\/.*\.supabase\.co\/storage\/v1\/object\/public\/.*/i.test(url.href),
  new StaleWhileRevalidate({
    cacheName: 'picasso-product-media',
    plugins: [
      new ExpirationPlugin({
        maxEntries: 120,
        maxAgeSeconds: 60 * 60 * 24 * 14,
      }),
    ],
  })
);

function sanitizeRelativeUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '/';
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return '/';
  return trimmed;
}

// Display incoming Web Push notifications even when the app is closed
sw.addEventListener('push', (rawEvent: Event) => {
  const event = rawEvent as PushEventLike;
  let title = 'PICASSO – بيكاسو';
  let body = 'لديك إشعار جديد في المتجر';
  let url = '/';
  let tag = 'picasso-notification';
  let icon = '/pwa-192x192.png';
  let badge = '/pwa-192x192.png';

  if (event.data) {
    try {
      const parsed = event.data.json() as Record<string, unknown>;
      if (typeof parsed.title === 'string' && parsed.title.trim()) {
        title = parsed.title.trim();
      }
      if (typeof parsed.body === 'string') {
        body = parsed.body.trim();
      }
      url = sanitizeRelativeUrl(parsed.url);
      if (typeof parsed.tag === 'string' && parsed.tag.trim()) {
        tag = parsed.tag.trim();
      }
      if (typeof parsed.icon === 'string' && parsed.icon.startsWith('/')) {
        icon = parsed.icon;
      }
      if (typeof parsed.badge === 'string' && parsed.badge.startsWith('/')) {
        badge = parsed.badge;
      }
    } catch {
      const text = event.data.text().trim();
      if (text) body = text;
    }
  }

  event.waitUntil(
    sw.registration.showNotification(title, {
      body,
      icon,
      badge,
      tag,
      renotify: true,
      dir: 'rtl',
      lang: 'ar',
      data: { url },
    })
  );
});

// Focus existing app tab or open the target route safely on click
sw.addEventListener('notificationclick', (rawEvent: Event) => {
  const event = rawEvent as NotificationEventLike;
  event.notification.close();

  const targetPath = sanitizeRelativeUrl(event.notification.data?.url);
  const fullTargetUrl = new URL(targetPath, sw.location.origin).href;

  event.waitUntil(
    (async () => {
      const clientList = await sw.clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      });

      for (const client of clientList) {
        if (client.url.startsWith(sw.location.origin)) {
          if (typeof client.navigate === 'function') {
            await client.navigate(fullTargetUrl);
          }
          await client.focus();
          return;
        }
      }

      if (typeof sw.clients.openWindow === 'function') {
        await sw.clients.openWindow(fullTargetUrl);
      }
    })()
  );
});
