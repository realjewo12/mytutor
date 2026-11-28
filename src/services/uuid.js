// © MBOGLABS. All rights reserved.
// Random unique ids (UUID v4), e.g. "3f2b8c1e-9a4d-4f6e-8b2a-1c3d5e7f9a0b".
// crypto.randomUUID() only exists on secure pages, so we build one ourselves
// from crypto.getRandomValues() when it is missing (e.g. http://192.168.x.x).

export function uuid() {
  if (globalThis.crypto?.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40; // version 4
  b[8] = (b[8] & 0x3f) | 0x80; // variant
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
