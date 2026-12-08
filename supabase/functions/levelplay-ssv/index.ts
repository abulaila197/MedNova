// Unity LevelPlay server-to-server reward callback (Yazan 2026-12-08, replacing admob-ssv). LevelPlay calls this
// URL (GET) when a player watched a rewarded ad to the end. We check LevelPlay's signature, then pay through
// ad_reward_grant (+25 Sparks or 1 token, with the daily caps), and answer "<eventId>:OK" so LevelPlay stops retrying.
// Deployed with verify_jwt off: LevelPlay sends no Supabase key, the signature is the check.
// Callback URL set on both MedNova apps in LevelPlay (Apps > ... > Set S2S callback):
//   .../functions/v1/levelplay-ssv?userId=[USER_ID]&rewards=[REWARDS]&eventId=[EVENT_ID]
// LevelPlay adds timestamp + signature, and the phone's custom parameters as custom_uid / custom_kind / custom_nonce.
// Docs: docs.unity.com/en-us/grow/levelplay/platform/settings/server-to-server-callback (+ event-handlers)
import { createClient } from 'npm:@supabase/supabase-js@2';
import { crypto } from 'jsr:@std/crypto@1';
import { encodeHex } from 'jsr:@std/encoding@1/hex';

declare const Deno: { env: { get(k: string): string | undefined }; serve(h: (req: Request) => Promise<Response>): void };

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const KEY = Deno.env.get('LEVELPLAY_PRIVATE_KEY') ?? '';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const md5 = async (s: string) => encodeHex(await crypto.subtle.digest('MD5', new TextEncoder().encode(s)));

/** Same-length compare that doesn't stop at the first different letter. */
const same = (a: string, b: string) => {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
};

Deno.serve(async (req) => {
  const p = new URL(req.url).searchParams; // values come URL-decoded, as the signature needs
  const eventId = p.get('eventId') ?? '';
  const userId = p.get('userId') ?? p.get('appUserId') ?? '';
  const rewards = p.get('rewards') ?? '';
  const timestamp = p.get('timestamp') ?? '';
  const signature = (p.get('signature') ?? '').toLowerCase();
  if (!eventId || !KEY) return new Response('bad request', { status: 400 });
  if (!same(await md5(timestamp + eventId + userId + rewards + KEY), signature)) return new Response('bad signature', { status: 403 });
  const ok = new Response(`${eventId}:OK`, { status: 200 });
  // Who and which ad, from the phone's custom parameters (the signed userId is the fallback for who).
  const uid = p.get('custom_uid') || userId;
  const kind = p.get('custom_kind') ?? '';
  const nonce = p.get('custom_nonce') ?? '';
  // LevelPlay's "Callback test" sends a made-up user and no ad: say OK so the setting saves, pay nothing.
  if (!UUID.test(uid) || !nonce) return ok;
  const { error } = await admin.rpc('ad_reward_grant', { tx: `lp:${eventId}`, uid, custom: `${kind}:${nonce}` });
  if (error) return new Response('error', { status: 500 }); // LevelPlay retries later
  return ok; // also for 'cap' / 'again': the answer is final, so no retry
});
