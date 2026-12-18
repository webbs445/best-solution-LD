// ga-ids.ts
// Reads the visitor"s GA4 client ID and session ID for the Best Solution GA4 stream.
// Use it in the browser at form submit, then send both values to bs_space with the lead.
// Works on www.best-solution.ae and business.best-solution.ae (same GA4 tag).

import { effectiveConsent } from "./consent";

const MEASUREMENT_ID = "G-RS45F1MGL5";
const STREAM_COOKIE = "_ga_RS45F1MGL5";

export type GaIds = { ga_client_id: string; ga_session_id: string };

function readCookie(name: string): string {
  const match = document.cookie.match(new RegExp("(?:^|;\\s*)" + name + "=([^;]*)"));
  return match ? decodeURIComponent(match[1]) : "";
}

// _ga = GA1.1.1234567890.1765966245  ->  1234567890.1765966245
function clientIdFromCookie(): string {
  const parts = readCookie("_ga").split(".");
  return parts.length >= 4 ? `${parts[parts.length - 2]}.${parts[parts.length - 1]}` : "";
}

// _ga_RS45F1MGL5 = GS2.1.s1765966245$o12$g1$t...  (new format)
//               or GS1.1.1765966245.12.1.1765966290.0.0.0  (old format)
function sessionIdFromCookie(): string {
  const value = readCookie(STREAM_COOKIE);
  if (!value) return "";
  const gs2 = value.match(/^GS2\.\d+\.s(\d+)/);
  if (gs2) return gs2[1];
  const parts = value.split(".");
  return parts.length >= 3 && /^\d+$/.test(parts[2]) ? parts[2] : "";
}

function gtagGet(field: "client_id" | "session_id", timeoutMs = 1500): Promise<string> {
  return new Promise((resolve) => {
    const gtag = (window as { gtag?: (...args: unknown[]) => void }).gtag;
    if (typeof gtag !== "function") return resolve("");
    const timer = setTimeout(() => resolve(""), timeoutMs);
    try {
      gtag("get", MEASUREMENT_ID, field, (value: unknown) => {
        clearTimeout(timer);
        resolve(value == null ? "" : String(value));
      });
    } catch {
      clearTimeout(timer);
      resolve("");
    }
  });
}

// Never throws. Cookies answer at once; gtag is asked only for a value they do not have, for at most about 1.5s
// (forms that open WhatsApp after saving would have that window blocked by a longer wait).
// Returns empty strings when analytics is not allowed. The check is needed because
// "Reject all" leaves earlier _ga cookies in place.
export async function getGaIds(): Promise<GaIds> {
  const none = { ga_client_id: "", ga_session_id: "" };
  try {
    if (typeof window === "undefined" || !effectiveConsent().analytics) return none;
    const [cid, sid] = await Promise.all([
      clientIdFromCookie() || gtagGet("client_id"),
      sessionIdFromCookie() || gtagGet("session_id"),
    ]);
    return {
      ga_client_id: /^\d+\.\d+$/.test(cid) ? cid : "",
      ga_session_id: /^\d+$/.test(sid) ? sid : "",
    };
  } catch {
    return none;
  }
}
