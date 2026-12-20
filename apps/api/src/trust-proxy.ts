export type TrustProxySetting = false | number | string[];

const IPV4 = /^(\d{1,3}\.){3}\d{1,3}(\/\d{1,2})?$/;
const IPV6 = /^[0-9a-fA-F:]+(\/\d{1,3})?$/;
const KEYWORDS = new Set(['loopback', 'linklocal', 'uniquelocal']);

/**
 * TRUST_PROXY controls which X-Forwarded-* headers Fastify believes, which in
 * turn decides request.ip (used by the login rate limiter and audit logs).
 *
 *  unset / "false"  → trust nothing (the socket peer is the client).
 *  "1".."10"        → trust that many reverse-proxy hops (use 1 behind Caddy/Nginx).
 *  "10.0.0.0/8,..." → trust only proxies with these addresses/CIDRs
 *                     (also: loopback, linklocal, uniquelocal).
 *
 * "true" is rejected on purpose: it trusts every hop, so any client could forge
 * its own IP and bypass the per-IP login throttle.
 */
export function parseTrustProxy(value: string | undefined): TrustProxySetting {
  const text = (value ?? '').trim();
  if (text === '' || text.toLowerCase() === 'false') return false;
  if (text.toLowerCase() === 'true') {
    throw new Error('TRUST_PROXY=true is unsafe (clients could spoof their IP); use a hop count such as 1, or a list of proxy addresses.');
  }
  if (/^\d+$/.test(text)) {
    const hops = Number(text);
    if (hops < 1 || hops > 10) throw new Error('TRUST_PROXY hop count must be between 1 and 10.');
    return hops;
  }
  const entries = text.split(',').map((item) => item.trim()).filter(Boolean);
  if (!entries.length) return false;
  for (const entry of entries) {
    if (!(KEYWORDS.has(entry) || IPV4.test(entry) || (entry.includes(':') && IPV6.test(entry)))) {
      throw new Error(`TRUST_PROXY contains an invalid address: ${entry}`);
    }
  }
  return entries;
}
