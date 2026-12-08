// Lets the app's typecheck read the edge functions' Deno-style import (was kept in the old online functions).
declare module 'npm:@supabase/supabase-js@2' {
  export * from '@supabase/supabase-js';
}
// levelplay-ssv (2026-12-08): Deno's std crypto (WebCrypto plus MD5) and hex encoding.
declare module 'jsr:@std/crypto@1' {
  export const crypto: { subtle: { digest(alg: string, data: Uint8Array): Promise<ArrayBuffer> } };
}
declare module 'jsr:@std/encoding@1/hex' {
  export function encodeHex(data: ArrayBuffer | Uint8Array): string;
}
