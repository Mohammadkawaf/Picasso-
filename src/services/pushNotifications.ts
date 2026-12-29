import { isSupabaseEnabled, supabase } from '../lib/supabase';

const env = (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env;
// Public VAPID key only (safe for browser — private key MUST remain strictly in Supabase Edge Function Secrets)
const vapidPublicKey =
  env?.VITE_VAPID_PUBLIC_KEY?.trim() ||
  'BEtaUmm5RwYJWsueaduTag-RnfBaFskIvPbxFwsPE6dyT8PDu646NTboToOazzNb3-fE4TFc90jHWtqE-CuY9Dw';

export type PushStatusState =
  | 'unsupported'
  | 'ios_needs_install'
  | 'unconfigured'
  | 'denied'
  | 'subscribed'
  | 'unsubscribed';

export function isPushConfigured(): boolean {
  return Boolean(isSupabaseEnabled && supabase && vapidPublicKey);
}

export function isIosDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent.toLowerCase();
  return /iphone|ipad|ipod/.test(ua);
}

export function isStandalonePwa(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

export function isWebPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'Notification' in window &&
    'serviceWorker' in navigator &&
    'PushManager' in window
  );
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function inferDeviceLabel(): string {
  if (typeof navigator === 'undefined') return '';
  const ua = navigator.userAgent;
  if (/iPhone/i.test(ua)) return 'iPhone';
  if (/iPad/i.test(ua)) return 'iPad';
  if (/Android/i.test(ua)) return 'Android';
  if (/Windows/i.test(ua)) return 'Windows';
  if (/Mac/i.test(ua)) return 'Mac';
  return 'Web';
}

async function getReadyServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (!('serviceWorker' in navigator)) return null;
  try {
    const existing = await navigator.serviceWorker.getRegistration();
    if (existing) {
      return await navigator.serviceWorker.ready;
    }
    // Wait briefly in case VitePWA registers automatically on load
    return await Promise.race<ServiceWorkerRegistration | null>([
      navigator.serviceWorker.ready,
      new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 5000)),
    ]);
  } catch {
    return null;
  }
}

async function saveSubscriptionToSupabase(
  subscription: PushSubscription,
  userId: string
): Promise<{ ok: boolean; error?: string }> {
  if (!isSupabaseEnabled || !supabase) {
    return { ok: false, error: 'Supabase غير مفعل' };
  }

  const json = subscription.toJSON();
  const endpoint = json.endpoint?.trim() || '';
  const p256dh = json.keys?.p256dh?.trim() || '';
  const auth = json.keys?.auth?.trim() || '';

  if (!endpoint || !p256dh || !auth) {
    return { ok: false, error: 'تعذر قراءة بيانات اشتراك الجهاز' };
  }

  const userAgent = typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 300) : '';
  const deviceLabel = inferDeviceLabel();

  const { error: rpcErr } = await supabase.rpc('upsert_my_push_subscription', {
    p_endpoint: endpoint,
    p_p256dh: p256dh,
    p_auth: auth,
    p_user_agent: userAgent,
    p_device_label: deviceLabel,
  });

  if (!rpcErr) {
    return { ok: true };
  }

  // Graceful fallback only if the migration RPC has not been applied yet
  if (rpcErr.code !== '42883' && rpcErr.code !== 'PGRST202') {
    return { ok: false, error: rpcErr.message };
  }

  const { error: upsertErr } = await supabase.from('push_subscriptions').upsert(
    {
      user_id: userId,
      endpoint,
      p256dh,
      auth,
      user_agent: userAgent,
      device_label: deviceLabel,
    },
    { onConflict: 'endpoint' }
  );

  if (upsertErr) {
    return { ok: false, error: upsertErr.message };
  }

  return { ok: true };
}

export async function getPushSubscriptionState(): Promise<PushStatusState> {
  if (!isWebPushSupported()) {
    if (isIosDevice() && !isStandalonePwa()) {
      return 'ios_needs_install';
    }
    return 'unsupported';
  }

  if (isIosDevice() && !isStandalonePwa()) {
    return 'ios_needs_install';
  }

  if (!isPushConfigured()) {
    return 'unconfigured';
  }

  if (Notification.permission === 'denied') {
    return 'denied';
  }

  if (Notification.permission !== 'granted') {
    return 'unsubscribed';
  }

  const reg = await getReadyServiceWorker();
  if (!reg) return 'unsubscribed';

  try {
    const sub = await reg.pushManager.getSubscription();
    return sub ? 'subscribed' : 'unsubscribed';
  } catch {
    return 'unsubscribed';
  }
}

function cleanPublicKey(val: string): string {
  return val.trim().replace(/^["']|["']$/g, '').trim();
}

function keysEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

function doesSubscriptionMatchKey(sub: PushSubscription, expectedKeyB64: string): boolean {
  const existing = sub.options?.applicationServerKey;
  if (!existing) return true;
  try {
    const existingBytes = new Uint8Array(existing);
    const expectedBytes = urlBase64ToUint8Array(expectedKeyB64);
    return keysEqual(existingBytes, expectedBytes);
  } catch {
    return true;
  }
}

export async function subscribeDeviceToPush(
  userId: string
): Promise<{ ok: boolean; state: PushStatusState; message: string }> {
  if (isIosDevice() && !isStandalonePwa()) {
    return {
      ok: false,
      state: 'ios_needs_install',
      message: 'على آيفون، ثبّتي التطبيق على الشاشة الرئيسية أولاً ثم فعّلي الإشعارات من داخله.',
    };
  }

  if (!isWebPushSupported()) {
    return {
      ok: false,
      state: 'unsupported',
      message: 'هذا المتصفح لا يدعم إشعارات الهاتف الفورية.',
    };
  }

  if (!isPushConfigured()) {
    return {
      ok: false,
      state: 'unconfigured',
      message: 'تم منح إذن التنبيهات داخل المتصفح. لتشغيل الإشعارات والتطبيق مغلق يلزم إضافة مفتاح VAPID العام.',
    };
  }

  let permission = Notification.permission;
  if (permission === 'default') {
    try {
      permission = await Notification.requestPermission();
    } catch {
      return {
        ok: false,
        state: 'unsubscribed',
        message: 'تعذر طلب إذن الإشعارات من المتصفح.',
      };
    }
  }

  if (permission !== 'granted') {
    return {
      ok: false,
      state: permission === 'denied' ? 'denied' : 'unsubscribed',
      message:
        permission === 'denied'
          ? 'الإشعارات محظورة من إعدادات المتصفح — يمكنكِ السماح بها من إعدادات الموقع.'
          : 'لم يتم منح إذن الإشعارات.',
    };
  }

  const reg = await getReadyServiceWorker();
  if (!reg) {
    return {
      ok: false,
      state: 'unsubscribed',
      message: 'خدمة التطبيق في الخلفية قيد التجهيز — أعيدي المحاولة بعد تحديث الصفحة.',
    };
  }

  const activeKey = cleanPublicKey(vapidPublicKey);

  try {
    let subscription = await reg.pushManager.getSubscription();
    if (subscription && !doesSubscriptionMatchKey(subscription, activeKey)) {
      const oldEndpoint = subscription.endpoint;
      await subscription.unsubscribe().catch(() => false);
      if (isSupabaseEnabled && supabase && oldEndpoint) {
        await supabase.from('push_subscriptions').delete().eq('endpoint', oldEndpoint);
      }
      subscription = null;
    }

    if (!subscription) {
      subscription = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(activeKey) as BufferSource,
      });
    }

    const saved = await saveSubscriptionToSupabase(subscription, userId);
    if (!saved.ok) {
      return {
        ok: false,
        state: 'unsubscribed',
        message: 'تم منح الإذن لكن تعذر حفظ اشتراك الجهاز في الخادم حالياً.',
      };
    }

    return {
      ok: true,
      state: 'subscribed',
      message: 'تم تفعيل إشعارات الهاتف بنجاح — ستصلكِ التنبيهات حتى لو كان التطبيق مغلقاً.',
    };
  } catch {
    return {
      ok: false,
      state: 'unsubscribed',
      message: 'تعذر إتمام ربط إشعارات هذا الجهاز حالياً.',
    };
  }
}

export async function syncExistingPushSubscription(userId: string): Promise<void> {
  if (!userId || !isWebPushSupported() || !isPushConfigured()) return;
  if (Notification.permission !== 'granted') return;

  const activeKey = cleanPublicKey(vapidPublicKey);

  try {
    const reg = await getReadyServiceWorker();
    if (!reg) return;
    let subscription = await reg.pushManager.getSubscription();
    if (!subscription) return;

    if (!doesSubscriptionMatchKey(subscription, activeKey)) {
      const oldEndpoint = subscription.endpoint;
      await subscription.unsubscribe().catch(() => false);
      if (isSupabaseEnabled && supabase && oldEndpoint) {
        await supabase.from('push_subscriptions').delete().eq('endpoint', oldEndpoint);
      }
      subscription = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(activeKey) as BufferSource,
      });
    }

    await saveSubscriptionToSupabase(subscription, userId);
  } catch {
    // Silent background sync — never interrupt UX
  }
}

export async function unsubscribeDeviceFromPush(): Promise<boolean> {
  if (!isWebPushSupported()) return false;

  try {
    const reg = await getReadyServiceWorker();
    if (!reg) return false;
    const subscription = await reg.pushManager.getSubscription();
    if (!subscription) return true;

    const endpoint = subscription.endpoint;

    if (isSupabaseEnabled && supabase && endpoint) {
      await supabase.from('push_subscriptions').delete().eq('endpoint', endpoint);
    }

    await subscription.unsubscribe();
    return true;
  } catch {
    return false;
  }
}
