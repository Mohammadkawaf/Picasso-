// Supabase Edge Function: send-push
// Triggered by a Supabase Database Webhook on INSERT into public.notifications.
// Enforces strict server-side routing:
//   - target_staff_role IS NOT NULL  -> ONLY active staff members (manager + supervisor)
//   - recipient_user_id IS NOT NULL  -> ONLY that exact customer user_id
//   - Otherwise                      -> fail closed (no broadcast)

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

function timingSafeEqual(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const ab = enc.encode(a);
  const bb = enc.encode(b);
  if (ab.length !== bb.length) return false;
  let diff = 0;
  for (let i = 0; i < ab.length; i += 1) {
    diff |= ab[i] ^ bb[i];
  }
  return diff === 0;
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

  if (type === 'restock_alert' && record.reference_id && /^[0-9a-f-]{36}$/i.test(record.reference_id)) {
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

  const cleanSecret = (val: string) => val.trim().replace(/^["']|["']$/g, '').trim();

  const webhookSecret = cleanSecret(Deno.env.get('PUSH_WEBHOOK_SECRET') || '');
  const supabaseUrl = cleanSecret(Deno.env.get('SUPABASE_URL') || '');
  const serviceRoleKey = cleanSecret(Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '');
  const vapidPublicKey = cleanSecret(Deno.env.get('VAPID_PUBLIC_KEY') || '');
  const vapidPrivateKey = cleanSecret(Deno.env.get('VAPID_PRIVATE_KEY') || '');
  const vapidSubject = cleanSecret(Deno.env.get('VAPID_SUBJECT') || 'mailto:picasso@example.com');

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
      new Set((staffRows || []).map((row: { user_id: string | null }) => String(row.user_id || '')).filter(Boolean))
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

  try {
    webpush.setVapidDetails(vapidSubject, vapidPublicKey, vapidPrivateKey);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error('send-push setVapidDetails failed:', msg.slice(0, 200));
    return jsonResponse({ sent: 0, failed: subscriptions.length, pruned: 0, error: msg.slice(0, 200) }, 200);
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
  const errors: Array<{ statusCode: number; detail: string }> = [];

  await Promise.all(
    subscriptions.map(async (sub) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: {
              p256dh: sub.p256dh,
              auth: sub.auth,
            },
          },
          pushPayload,
          { TTL: 86400 }
        );
        sent += 1;
      } catch (err: unknown) {
        failed += 1;
        const statusCode =
          typeof err === 'object' && err !== null && 'statusCode' in err
            ? Number((err as { statusCode?: number }).statusCode)
            : 0;
        const rawBody =
          typeof err === 'object' && err !== null && 'body' in err
            ? String((err as { body?: unknown }).body || '')
            : '';
        const errMsg = err instanceof Error ? err.message : String(err);
        const detail = (rawBody || errMsg).replace(/https?:\/\/\S+/g, '[url]').slice(0, 180);
        errors.push({ statusCode, detail });
        console.error('send-push dispatch error:', statusCode, detail);

        if (statusCode === 404 || statusCode === 410) {
          staleIds.push(sub.id);
        }
      }
    })
  );

  if (staleIds.length > 0) {
    await supabase.from('push_subscriptions').delete().in('id', staleIds);
  }

  return jsonResponse({ sent, failed, pruned: staleIds.length, ...(errors.length > 0 ? { errors } : {}) }, 200);
});
