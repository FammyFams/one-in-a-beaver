import { hashString, seededRandom } from './random.ts';

// Day files are scrambled so answers aren't readable at a glance in the network tab.
// This only deters casual peeking: the key is in the client code. Truly hidden
// answers need a server (phase 2 in the plan).

function keystream(date: string, length: number): Uint8Array {
  const rand = seededRandom(hashString(`one-in-a-beaver:${date}`));
  const out = new Uint8Array(length);
  for (let i = 0; i < length; i++) out[i] = Math.floor(rand() * 256);
  return out;
}

function toBase64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

function fromBase64(text: string): Uint8Array {
  const s = atob(text);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

export function encodeDay(date: string, payload: unknown): string {
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  const key = keystream(date, bytes.length);
  for (let i = 0; i < bytes.length; i++) bytes[i]! ^= key[i]!;
  return toBase64(bytes);
}

export function decodeDay(date: string, data: string): unknown {
  const bytes = fromBase64(data);
  const key = keystream(date, bytes.length);
  for (let i = 0; i < bytes.length; i++) bytes[i]! ^= key[i]!;
  return JSON.parse(new TextDecoder().decode(bytes));
}
