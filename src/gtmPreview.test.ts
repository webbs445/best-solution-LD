import { describe, expect, it } from "vitest";
import { gtmPreview } from "../next.config";

describe("GTM on preview builds", () => {
  it("is on only for Preview builds of feat/consent-default, never on Production", () => {
    expect(gtmPreview({ VERCEL_ENV: "preview", VERCEL_GIT_COMMIT_REF: "feat/consent-default" })).toBe(true);
    expect(gtmPreview({ VERCEL_ENV: "production", VERCEL_GIT_COMMIT_REF: "feat/consent-default" })).toBe(false);
    expect(gtmPreview({ VERCEL_ENV: "production", VERCEL_GIT_COMMIT_REF: "main" })).toBe(false);
    expect(gtmPreview({ VERCEL_ENV: "preview", VERCEL_GIT_COMMIT_REF: "feat/accounting-new" })).toBe(false);
    expect(gtmPreview({})).toBe(false);
  });
});
