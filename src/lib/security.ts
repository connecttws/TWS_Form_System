import dns from "node:dns/promises";
import net from "node:net";

/**
 * Validates that a URL is strictly HTTP or HTTPS (blocks javascript:, data:, vbscript:, file:, etc.).
 */
export function isSafeHttpUrl(raw: string | null | undefined): boolean {
  if (!raw) return false;
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

/**
 * Returns true if an IPv4 or IPv6 address belongs to loopback, private, link-local, or reserved space.
 */
export function isPrivateOrReservedIp(ip: string): boolean {
  const normalized = ip.trim().toLowerCase();

  // Handle IPv4-mapped IPv6 addresses like ::ffff:127.0.0.1
  if (normalized.startsWith("::ffff:")) {
    const mappedV4 = normalized.slice("::ffff:".length);
    if (net.isIPv4(mappedV4)) {
      return isPrivateOrReservedIp(mappedV4);
    }
  }

  if (net.isIPv4(normalized)) {
    const parts = normalized.split(".").map((n) => Number(n));
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
      return true;
    }
    const [a, b] = parts;
    if (a === 0) return true; // 0.0.0.0/8
    if (a === 10) return true; // 10.0.0.0/8
    if (a === 127) return true; // 127.0.0.0/8 loopback
    if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local / cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
    if (a === 192 && b === 168) return true; // 192.168.0.0/16
    if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
    if (a >= 224) return true; // Multicast & reserved
    return false;
  }

  if (net.isIPv6(normalized)) {
    if (normalized === "::" || normalized === "::1") return true;
    if (normalized.startsWith("fe80:") || normalized.startsWith("fe90:") || normalized.startsWith("fea0:") || normalized.startsWith("feb0:")) {
      return true; // Link-local
    }
    if (normalized.startsWith("fc") || normalized.startsWith("fd")) {
      return true; // Unique local address (fc00::/7)
    }
    if (normalized.startsWith("ff")) {
      return true; // Multicast
    }
    return false;
  }

  return true;
}

/**
 * Validates static webhook URL shape against SSRF (blocks non-HTTP(S), localhost, internal hostnames, and private IPs).
 */
export function isSafeWebhookUrl(
  raw: string,
  options?: { requireHttps?: boolean }
): boolean {
  try {
    const parsed = new URL(raw.trim());
    const requireHttps = options?.requireHttps ?? process.env.NODE_ENV === "production";
    if (requireHttps && parsed.protocol !== "https:") return false;
    if (!requireHttps && parsed.protocol !== "https:" && parsed.protocol !== "http:") return false;

    if (parsed.username || parsed.password) return false;

    const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");
    if (
      !host ||
      host === "localhost" ||
      host.endsWith(".localhost") ||
      host.endsWith(".local") ||
      host.endsWith(".internal")
    ) {
      return false;
    }

    if (net.isIP(host)) {
      return !isPrivateOrReservedIp(host);
    }

    return host.includes(".");
  } catch {
    return false;
  }
}

/**
 * Performs DNS resolution check before outbound webhook fetch to defend against DNS rebinding / SSRF.
 */
export async function resolveAndAssertSafeWebhookUrl(raw: string): Promise<boolean> {
  if (!isSafeWebhookUrl(raw)) return false;

  try {
    const parsed = new URL(raw.trim());
    const host = parsed.hostname.replace(/^\[|\]$/g, "");
    if (net.isIP(host)) {
      return !isPrivateOrReservedIp(host);
    }

    const records = await dns.lookup(host, { all: true });
    if (records.length === 0) return false;
    return records.every((rec) => !isPrivateOrReservedIp(rec.address));
  } catch {
    return false;
  }
}
