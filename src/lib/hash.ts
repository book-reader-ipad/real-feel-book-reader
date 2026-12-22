/**
 * Deterministic content fingerprint so reopening the same file from iPad Files
 * resumes at the exact saved passage without storing the book bytes.
 */
export async function computeContentFingerprint(buffer: ArrayBuffer): Promise<string> {
  const byteLength = buffer.byteLength;
  const CHUNK_LIMIT = 4 * 1024 * 1024; // Sample up to 4MB (head + middle + tail) for instant speed on huge PDFs

  let sample: Uint8Array;
  if (byteLength <= CHUNK_LIMIT) {
    sample = new Uint8Array(buffer);
  } else {
    const part = 1024 * 1024;
    const mid = Math.floor((byteLength - part) / 2);
    const merged = new Uint8Array(part * 3 + 8);
    merged.set(new Uint8Array(buffer, 0, part), 0);
    merged.set(new Uint8Array(buffer, mid, part), part);
    merged.set(new Uint8Array(buffer, byteLength - part, part), part * 2);
    const view = new DataView(merged.buffer);
    view.setFloat64(part * 3, byteLength);
    sample = merged;
  }

  // Prefer Web Crypto SHA-256 (available on HTTPS and localhost)
  if (typeof crypto !== 'undefined' && crypto.subtle && typeof crypto.subtle.digest === 'function') {
    const hashBuffer = await crypto.subtle.digest('SHA-256', sample as BufferSource);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const hex = hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
    return `sha256_${hex.slice(0, 24)}_${byteLength}`;
  }

  // Fast non-crypto deterministic FNV-1a fallback for non-secure LAN HTTP testing
  let h1 = 0x811c9dc5;
  let h2 = 0x1000193;
  for (let i = 0; i < sample.length; i++) {
    h1 ^= sample[i];
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= sample[sample.length - 1 - i];
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const part1 = (h1 >>> 0).toString(16).padStart(8, '0');
  const part2 = (h2 >>> 0).toString(16).padStart(8, '0');
  return `fnv_${part1}${part2}_${byteLength}`;
}

export function uid(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
}
