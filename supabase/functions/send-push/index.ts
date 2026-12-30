// Supabase Edge Function: send-push
// Triggered by a Supabase Database Trigger / Webhook on INSERT into public.notifications.
// Enforces strict server-side routing:
//   - target_staff_role IS NOT NULL  -> ONLY active staff members (manager + supervisor)
//   - recipient_user_id IS NOT NULL  -> ONLY that exact customer user_id
//   - Otherwise                      -> fail closed (no broadcast)
// Signs RFC 8292 ES256 VAPID JWTs using native Web Crypto (immune to Deno/Node jws quirks).

import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

interface NotificationRecord {
  id: string;
  recipient_user_id: string | null;
  target_staff_role: 'manager' | 'supervisor' | null;
  type: string;
  title: string;
  body: string;
  reference_type?: string | null;
  reference_id?: string | null;
}

interface WebhookPayload {
  type?: string;
  table?: string;
  schema?: string;
  record?: NotificationRecord;
}

interface PushSubRow {
  id: string;
  user_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
}

const textEncoder = new TextEncoder();

function cleanSecret(val: string): string {
  return val.trim().replace(/^["']|["']$/g, '').trim();
}

function timingSafeEqual(a: string, b: string): boolean {
  const ab = textEncoder.encode(a);
  const bb = textEncoder.encode(b);
  if (ab.length !== bb.length) return false;
  let diff = 0;
  for (let i = 0; i < ab.length; i += 1) {
    diff |= ab[i] ^ bb[i];
  }
  return diff === 0;
}

function base64UrlToBytes(input: string): Uint8Array {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const binary = atob(padded + '='.repeat(padLen));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function importVapidPrivateKey(
  publicKeyB64: string,
  privateKeyB64: string
): Promise<{ key: CryptoKey | null; error?: string; pubBytes: number; privBytes: number }> {
  let pubRaw: Uint8Array;
  let privRaw: Uint8Array;
  try {
    pubRaw = base64UrlToBytes(publicKeyB64);
    privRaw = base64UrlToBytes(privateKeyB64);
  } catch {
    return { key: null, error: 'invalid_base64url_keys', pubBytes: 0, privBytes: 0 };
  }

  if (pubRaw.length !== 65 || pubRaw[0] !== 0x04) {
    return {
      key: null,
      error: `invalid_public_key_length_${pubRaw.length}`,
      pubBytes: pubRaw.length,
      privBytes: privRaw.length,
    };
  }

  if (privRaw.length !== 32) {
    return {
      key: null,
      error: `invalid_private_key_length_${privRaw.length}`,
      pubBytes: pubRaw.length,
      privBytes: privRaw.length,
    };
  }

  const x = bytesToBase64Url(pubRaw.slice(1, 33));
  const y = bytesToBase64Url(pubRaw.slice(33, 65));
  const d = bytesToBase64Url(privRaw);

  try {
    const key = await crypto.subtle.importKey(
      'jwk',
      { kty: 'EC', crv: 'P-256', x, y, d },
      { name: 'ECDSA', namedCurve: 'P-256' },
      false,
      ['sign']
    );
    return { key, pubBytes: pubRaw.length, privBytes: privRaw.length };
  } catch {
    return {
      key: null,
      error: 'vapid_keypair_mismatch',
      pubBytes: pubRaw.length,
      privBytes: privRaw.length,
    };
  }
}

async function buildVapidAuthHeader(
  endpoint: string,
  subject: string,
  publicKeyB64: string,
  privateKey: CryptoKey,
  nowSec: number = Math.floor(Date.now() / 1000)
): Promise<string> {
  const origin = new URL(endpoint).origin;
  const headerB64 = bytesToBase64Url(
    textEncoder.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' }))
  );
  const exp = nowSec + 12 * 60 * 60;
  const payloadB64 = bytesToBase64Url(
    textEncoder.encode(JSON.stringify({ aud: origin, exp, sub: subject }))
  );
  const unsigned = `${headerB64}.${payloadB64}`;
  const sigBuffer = await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    privateKey,
    textEncoder.encode(unsigned)
  );
  const sigB64 = bytesToBase64Url(new Uint8Array(sigBuffer));
  return `vapid t=${unsigned}.${sigB64}, k=${publicKeyB64}`;
}

function resolveTargetUrl(record: NotificationRecord, mode: 'staff' | 'customer'): string {
  const type = record.type || '';
  const refType = record.reference_type || '';

  if (mode === 'staff') {
    if (type === 'transfer_proof' || type === 'transfer_submitted') {
      return '/admin/transfers';
    }
    if (type === 'new_reservation' || refType === 'reservation') {
      return '/admin/reservations';
    }
    if (type === 'stock_alert' || type === 'low_stock' || refType === 'product') {
      return '/admin/inventory';
    }
    return '/admin/orders';
  }

  if (
    type === 'restock_alert' &&
    record.reference_id &&
    /^[0-9a-f-]{36}$/i.test(record.reference_id)
  ) {
    return `/product/${record.reference_id}`;
  }
  if (refType === 'reservation' || type.startsWith('reservation_')) {
    return '/account/reservations';
  }
  return '/account/orders';
}

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  const webhookSecret = cleanSecret(Deno.env.get('PUSH_WEBHOOK_SECRET') || '');
  const supabaseUrl = cleanSecret(Deno.env.get('SUPABASE_URL') || '');
  const serviceRoleKey = cleanSecret(Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '');
  const vapidPublicKey = cleanSecret(Deno.env.get('VAPID_PUBLIC_KEY') || '');
  const vapidPrivateKey = cleanSecret(Deno.env.get('VAPID_PRIVATE_KEY') || '');
  const rawSubject = cleanSecret(Deno.env.get('VAPID_SUBJECT') || 'mailto:picasso@example.com');
  const vapidSubject =
    rawSubject.startsWith('mailto:') || rawSubject.startsWith('https://')
      ? rawSubject
      : `mailto:${rawSubject}`;

  if (!webhookSecret || !supabaseUrl || !serviceRoleKey || !vapidPublicKey || !vapidPrivateKey) {
    return jsonResponse({ error: 'Server push secrets are not configured' }, 500);
  }

  const providedSecret = cleanSecret(req.headers.get('x-webhook-secret') || '');
  if (!providedSecret || !timingSafeEqual(providedSecret, webhookSecret)) {
    return jsonResponse({ error: 'Unauthorized' }, 401);
  }

  let payload: WebhookPayload;
  try {
    payload = (await req.json()) as WebhookPayload;
  } catch {
    return jsonResponse({ error: 'Invalid JSON payload' }, 400);
  }

  if (payload.type !== 'INSERT' || payload.table !== 'notifications' || !payload.record) {
    return jsonResponse({ sent: 0, skipped: 'ignored_event' }, 200);
  }

  const record = payload.record;
  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  let targetUserIds: string[] = [];
  let mode: 'staff' | 'customer' | null = null;

  if (record.target_staff_role) {
    // Staff notifications go ONLY to active managers & supervisors — never customers.
    mode = 'staff';
    const { data: staffRows, error: staffErr } = await supabase
      .from('staff_members')
      .select('user_id')
      .eq('is_active', true)
      .in('role', ['manager', 'supervisor'])
      .not('user_id', 'is', null);

    if (staffErr) {
      return jsonResponse({ error: 'Failed to load staff recipients' }, 500);
    }

    targetUserIds = Array.from(
      new Set(
        (staffRows || [])
          .map((row: { user_id: string | null }) => String(row.user_id || ''))
          .filter(Boolean)
      )
    );
  } else if (record.recipient_user_id) {
    // Customer notifications go ONLY to that exact customer user_id.
    mode = 'customer';
    targetUserIds = [String(record.recipient_user_id)];
  } else {
    // Fail closed: never broadcast notifications without an explicit target.
    return jsonResponse({ sent: 0, skipped: 'no_target' }, 200);
  }

  if (targetUserIds.length === 0) {
    return jsonResponse({ sent: 0, skipped: 'no_recipients' }, 200);
  }

  const { data: subs, error: subsErr } = await supabase
    .from('push_subscriptions')
    .select('id, user_id, endpoint, p256dh, auth')
    .in('user_id', targetUserIds);

  if (subsErr) {
    return jsonResponse({ error: 'Failed to load push subscriptions' }, 500);
  }

  const subscriptions = (subs || []) as PushSubRow[];
  if (subscriptions.length === 0) {
    return jsonResponse({ sent: 0, skipped: 'no_subscriptions' }, 200);
  }

  // Verify mathematically that VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY form a valid matching P-256 pair
  const keyCheck = await importVapidPrivateKey(vapidPublicKey, vapidPrivateKey);
  if (!keyCheck.key) {
    console.error('send-push key check failed:', keyCheck.error, keyCheck.pubBytes, keyCheck.privBytes);
    return jsonResponse(
      {
        sent: 0,
        failed: subscriptions.length,
        pruned: 0,
        error: keyCheck.error,
        pubBytes: keyCheck.pubBytes,
        privBytes: keyCheck.privBytes,
      },
      200
    );
  }

  const pushPayload = JSON.stringify({
    title: record.title || 'PICASSO – بيكاسو',
    body: record.body || '',
    url: resolveTargetUrl(record, mode),
    tag: `picasso-${record.id}`,
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
  });

  let sent = 0;
  let failed = 0;
  const staleIds: string[] = [];
  const errors: Array<{ statusCode: number; detail: string; fcmDate?: string; skewed?: boolean }> = [];

  await Promise.all(
    subscriptions.map(async (sub) => {
      try {
        const pushSub = {
          endpoint: sub.endpoint,
          keys: {
            p256dh: sub.p256dh,
            auth: sub.auth,
          },
        };

        const details = webpush.generateRequestDetails(pushSub, pushPayload, {
          TTL: 86400,
          contentEncoding: 'aes128gcm',
        });

        const origin = new URL(sub.endpoint).origin;
        const pathPrefix = new URL(sub.endpoint).pathname.slice(0, 12);
        const expNow = Math.floor(Date.now() / 1000);
        const jwtHeaderB64 = bytesToBase64Url(
          textEncoder.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' }))
        );
        const jwtPayloadB64 = bytesToBase64Url(
          textEncoder.encode(
            JSON.stringify({ aud: origin, exp: expNow + 12 * 60 * 60, sub: vapidSubject })
          )
        );
        const unsignedJwt = `${jwtHeaderB64}.${jwtPayloadB64}`;
        const rawSigBuffer = await crypto.subtle.sign(
          { name: 'ECDSA', hash: 'SHA-256' },
          keyCheck.key!,
          textEncoder.encode(unsignedJwt)
        );
        const rawSigBytes = new Uint8Array(rawSigBuffer);
        const jwtToken = `${unsignedJwt}.${bytesToBase64Url(rawSigBytes)}`;

        // Self-verify the exact signature in Deno runtime using the public key
        let localVerify = false;
        try {
          const pubVerifyKey = await crypto.subtle.importKey(
            'raw',
            base64UrlToBytes(vapidPublicKey),
            { name: 'ECDSA', namedCurve: 'P-256' },
            false,
            ['verify']
          );
          localVerify = await crypto.subtle.verify(
            { name: 'ECDSA', hash: 'SHA-256' },
            pubVerifyKey,
            rawSigBytes,
            textEncoder.encode(unsignedJwt)
          );
        } catch {
          localVerify = false;
        }

        const headers = new Headers();
        headers.set('Authorization', `vapid t=${jwtToken}, k=${vapidPublicKey}`);
        headers.set('Content-Encoding', 'aes128gcm');
        headers.set('Content-Type', 'application/octet-stream');
        headers.set('TTL', '86400');

        const bodyBytes = details.body
          ? new Uint8Array(details.body)
          : new Uint8Array(0);

        let res = await fetch(details.endpoint, {
          method: 'POST',
          headers,
          body: bodyBytes,
        });

        if (res.ok || res.status === 201) {
          sent += 1;
          return;
        }

        let rawBody = (await res.text()).replace(/https?:\/\/\S+/g, '[url]').slice(0, 180);
        const fcmDate = res.headers.get('date') || '';

        // Fallback: try RFC draft-02 header format (WebPush + Crypto-Key) if RFC 8292 returns 403
        let fallbackStatus = 0;
        if (res.status === 403) {
          const fbHeaders = new Headers();
          fbHeaders.set('Authorization', `WebPush ${jwtToken}`);
          fbHeaders.set('Crypto-Key', `p256ecdsa=${vapidPublicKey}`);
          fbHeaders.set('Content-Encoding', 'aes128gcm');
          fbHeaders.set('Content-Type', 'application/octet-stream');
          fbHeaders.set('TTL', '86400');

          const fbRes = await fetch(details.endpoint, {
            method: 'POST',
            headers: fbHeaders,
            body: bodyBytes,
          });
          fallbackStatus = fbRes.status;
          if (fbRes.ok || fbRes.status === 201) {
            sent += 1;
            return;
          }
          res = fbRes;
          rawBody = (await fbRes.text()).replace(/https?:\/\/\S+/g, '[url]').slice(0, 180);
        }

        failed += 1;
        errors.push({
          statusCode: res.status,
          detail: rawBody,
          fcmDate,
          localVerify,
          sigLen: rawSigBytes.length,
          pathPrefix,
          fallbackStatus,
        } as { statusCode: number; detail: string; fcmDate?: string; skewed?: boolean });
        console.error('send-push dispatch error:', res.status, rawBody, {
          fcmDate,
          localVerify,
          sigLen: rawSigBytes.length,
          pathPrefix,
          fallbackStatus,
        });

        if (res.status === 404 || res.status === 410) {
          staleIds.push(sub.id);
        }
      } catch (err: unknown) {
        failed += 1;
        const errMsg = (err instanceof Error ? err.message : String(err))
          .replace(/https?:\/\/\S+/g, '[url]')
          .slice(0, 180);
        errors.push({ statusCode: 0, detail: errMsg });
        console.error('send-push exception:', errMsg);
      }
    })
  );

  if (staleIds.length > 0) {
    await supabase.from('push_subscriptions').delete().in('id', staleIds);
  }

  const diag =
    errors.length > 0
      ? {
          pubMatchesAppKey:
            vapidPublicKey ===
            'BPVpsMRaSx7Rei1-dxtnjF_ETU3JqS44Kir2qEF0GtOG2WThatcWxQSMwiTXowvpserT5217zMX6R910AVzmOoM',
          pubStrLen: vapidPublicKey.length,
          privStrLen: vapidPrivateKey.length,
          pubLen: keyCheck.pubBytes,
          privLen: keyCheck.privBytes,
          subjectOk:
            /^mailto:[^\s@]+@[^\s@]+\.[^\s@]+$/.test(vapidSubject) ||
            /^https:\/\/[^\s]+$/.test(vapidSubject),
          serverDate: new Date().toUTCString(),
        }
      : undefined;

  return jsonResponse(
    {
      sent,
      failed,
      pruned: staleIds.length,
      ...(errors.length > 0 ? { errors, diag } : {}),
    },
    200
  );
});
