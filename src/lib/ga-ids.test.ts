import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getGaIds } from "./ga-ids";
import { gaFields, trackingFields } from "./calculatorLead";

const CID = "1234567890.1765966245";
const NONE = { ga_client_id: "", ga_session_id: "" };
const consent = (analytics: boolean) => `bs_consent=${encodeURIComponent(JSON.stringify({ v: 2, ts: 1, analytics, marketing: analytics }))}`;

function browser(cookies: string[], gtag?: (...a: unknown[]) => void) {
  vi.stubGlobal("document", { cookie: cookies.join("; ") });
  vi.stubGlobal("window", { gtag });
}

describe("getGaIds", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("reads the new and the old session cookie format without asking gtag", async () => {
    const gtag = vi.fn();
    browser([consent(true), `_ga=GA1.1.${CID}`, "_ga_RS45F1MGL5=GS2.1.s1765966245$o12$g1$t1765966290"], gtag);
    expect(await getGaIds()).toEqual({ ga_client_id: CID, ga_session_id: "1765966245" });
    browser([consent(true), `_ga=GA1.1.${CID}`, "_ga_RS45F1MGL5=GS1.1.1765966245.12.1.1765966290.0.0.0"], gtag);
    expect(await getGaIds()).toEqual({ ga_client_id: CID, ga_session_id: "1765966245" });
    expect(gtag).not.toHaveBeenCalled();
  });

  it("sends nothing after Reject all, even with earlier _ga cookies and a gtag that answers", async () => {
    const gtag = vi.fn((...a: unknown[]) => (a[3] as (v: string) => void)(CID));
    browser([consent(false), `_ga=GA1.1.${CID}`, "_ga_RS45F1MGL5=GS2.1.s1765966245$o12"], gtag);
    expect(await getGaIds()).toEqual(NONE);
    expect(gtag).not.toHaveBeenCalled();
  });

  it("asks gtag for what the cookies do not have", async () => {
    browser([consent(true)], (...a) => (a[3] as (v: unknown) => void)(a[2] === "client_id" ? CID : 1765966245));
    expect(await getGaIds()).toEqual({ ga_client_id: CID, ga_session_id: "1765966245" });
  });

  it("gives up after 1.5s when gtag never answers, and never throws", async () => {
    browser([consent(true)], () => {});
    const pending = getGaIds();
    await vi.advanceTimersByTimeAsync(1500);
    expect(await pending).toEqual(NONE);
    browser([consent(true), "_ga=%E0%A4%A"]);
    expect(await getGaIds()).toEqual(NONE);
  });
});

describe("gaFields", () => {
  it("keeps well-formed ids and drops anything else", () => {
    const ids = { ga_client_id: CID, ga_session_id: "1765966245" };
    expect(gaFields(ids)).toEqual(ids);
    expect(trackingFields(ids)).toMatchObject(ids);
    expect(gaFields({ ga_client_id: "<b>x</b>", ga_session_id: 5 })).toEqual(NONE);
  });
});
