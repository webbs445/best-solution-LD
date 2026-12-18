import { STEPS } from "@/content/calculator";
import { DATA, formatAED, type Answers, type Estimate, type Jurisdiction } from "@/lib/pricing";
import { after } from "next/server";
import { uaeNow } from "@/lib/adsExport";
import { isGoogleAdsLead } from "@/lib/adsReport";
import { recordAdsLead, saveFallbackLead, type SheetLead } from "@/lib/adsSheet";
import { sourcePath } from "@/lib/lead";
import type { LeadLog } from "@/lib/leadLog";
import { isPreviewDeployment, previewLeadId } from "@/lib/preview";

/*
  Creates a Lead in Best Solution's ERPNext (POST /api/resource/Lead), mapped to its Lead doctype.
  Server-only: the API key and secret come from environment variables and never reach the browser.
  Select and Link values below match the options configured in that ERP; change them together.
*/

export interface LeadInput {
  lead_name: string;
  email_id: string;
  mobile_no: string;
  utm_source: string;
  utm_medium: string;
  utm_campaign: string;
  utm_content: string;
  utm_term: string;
  click_id: string;
  /** The visitor's cookie choice when they sent the lead (lib/lead LEAD_CONSENT). */
  consent?: string;
  /** GA4 client and session id (lib/calculatorLead gaFields); empty when the visitor does not allow analytics. */
  ga_client_id?: string;
  ga_session_id?: string;
  /** The dataLayer form_submit event_id, kept on the lead to match offline conversion uploads. */
  event_id?: string;
  landing_page: string;
  /** The page the lead came from, when the route knows it (/consult maps each form to its page); else the landing_page path. */
  source_page?: string;
  form_id: string;
  submission_timestamp: string;
  answers: Answers;
  estimate: Estimate | null;
  /** Which website form sent the lead. Defaults to the calculator. */
  form_name?: string;
  /** The ERP's "Service Enquired" option; must match one of its Select options exactly. Defaults to Business Setup. */
  service_enquired?: string;
  button_name?: string;
  /** Extra label/value rows for the requirement, e.g. the free zone planner's choices. */
  details?: [string, string][];
}

export type LeadResult =
  /** fallback: the ERP failed, but the lead is saved in the lead log's Fallback tab and the team was alerted. */
  | { ok: true; name?: string; fallback?: true }
  /** timeout: the create was sent but not answered in time, so the ERP may have saved it anyway. */
  | { ok: false; reason: "not_configured" | "upstream_failed" | "upstream_unreachable"; status?: number; timeout?: true };

/* Values that must match the ERP's Select options and Link records exactly. */
const SERVICE_ENQUIRED = "Business Setup";
const PREFERRED_CONTACT = "Whatsapp";
const DEFAULT_SOURCE = "Website";
const FORM_NAME = "Setup Cost Calculator";
const BUTTON_NAME = "Send My Breakdown";

const aed = (n: number) => `AED ${formatAED(n)}`;

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const optionTitle = (step: "profile" | "jurisdiction" | "workspace" | "bank", value?: string) =>
  STEPS[step].options?.find(([v]) => v === value)?.[1] ?? value;

function setupName(a: Answers): string | undefined {
  if (!a.jurisdiction || a.jurisdiction === "undecided") return undefined;
  if (a.option === "recommend") return "Consultant to recommend";
  return DATA[a.jurisdiction as Jurisdiction].find((o) => o.id === a.option)?.name ?? a.option;
}

/** The visitor's answers as label/value pairs, skipping questions they were not asked. */
function answerRows(a: Answers): [string, string][] {
  const rows: [string, string | number | undefined][] = [
    ["Profile", optionTitle("profile", a.profile)],
    ["Jurisdiction", optionTitle("jurisdiction", a.jurisdiction)],
    ["Setup", setupName(a)],
    ["People needing residency", a.jurisdiction === "offshore" ? undefined : a.residency],
    ["Workspace", optionTitle("workspace", a.workspace)],
    ["Bank account help", optionTitle("bank", a.bank)],
  ];
  return rows.filter((r): r is [string, string | number] => r[1] !== undefined && r[1] !== "").map(([k, v]) => [k, String(v)]);
}

/** Where the lead was sent from: the route's own value, else the landing page's path. */
const pageOf = (input: LeadInput) => input.source_page || sourcePath(input.landing_page);

/** Full calculator run for "Client Profile and Requirement" (a Text Editor field, so HTML). */
function requirementHtml(input: LeadInput): string {
  const { answers, estimate: est } = input;
  const li = (items: string[]) => `<ul>${items.map((i) => `<li>${i}</li>`).join("")}</ul>`;
  const parts = [`<p><strong>${esc(input.form_name ?? FORM_NAME)} enquiry</strong></p>`];
  parts.push(li([...answerRows(answers), ...(input.details ?? [])].map(([k, v]) => `${esc(k)}: ${esc(v)}`)));
  if (est) {
    parts.push(`<p><strong>Estimate: ${esc(est.name)}</strong>${est.basis ? `<br>${esc(est.basis)}` : ""}</p>`);
    parts.push(
      li(
        est.lines.map((l) => {
          const value = l.amount !== undefined ? aed(l.amount) : l.text || "";
          return `${esc(l.label)}${l.note ? ` (${esc(l.note)})` : ""}: ${esc(value)}`;
        }),
      ),
    );
    parts.push(
      `<p>First-year estimate: <strong>${est.from ? "from " : ""}${aed(est.total)}</strong><br>Year-two renewal: ${aed(est.renewal)}</p>`,
    );
  }
  const tracking = [
    ["Source page", pageOf(input)],
    ["Landing page", input.landing_page],
    ["UTM medium", input.utm_medium],
    ["Event ID", input.event_id],
    ["Submitted", input.submission_timestamp],
    ["Cookie choice", input.consent],
  ].filter((row): row is [string, string] => !!row[1]);
  parts.push(`<p>${tracking.map(([k, v]) => `${k}: ${esc(v)}`).join("<br>")}</p>`);
  return parts.join("");
}

/** One-line summary for "Remarks", visible at a glance in list views. */
function remarks(input: LeadInput): string {
  // The page in brackets, so a lead from /freezone is identifiable in list views whatever form it came through.
  const page = pageOf(input);
  const form = `${input.form_name ?? FORM_NAME}${page ? ` (${page})` : ""}`;
  const est = input.estimate;
  if (input.form_name && !est) return `${form}: callback requested`;
  if (!est) return `${form}: estimate not available`;
  return `${form}: ${est.name}, first year ${est.from ? "from " : ""}${aed(est.total)}`;
}

function toLead(input: LeadInput) {
  const [first_name, ...rest] = input.lead_name.split(/\s+/);
  return {
    first_name,
    last_name: rest.join(" ") || undefined,
    lead_name: input.lead_name,
    email_id: input.email_id || undefined,
    mobile_no: input.mobile_no,
    whatsapp_no: input.mobile_no,
    source: process.env.ERPNEXT_LEAD_SOURCE || DEFAULT_SOURCE,
    custom_service_enquired: input.service_enquired ?? SERVICE_ENQUIRED,
    custom_preferred_contact_method: PREFERRED_CONTACT,
    custom_client_profile_and_requirement: requirementHtml(input),
    custom_remarks: remarks(input),
    custom_platform: input.utm_source || undefined,
    custom_campaign: input.utm_campaign || undefined,
    custom_ad_set_name: input.utm_term || undefined,
    custom_ad_name: input.utm_content || undefined,
    custom_clid: input.click_id || undefined,
    custom_ga_client_id: input.ga_client_id || undefined,
    custom_ga_session_id: input.ga_session_id || undefined,
    custom_form_name: input.form_name ?? FORM_NAME,
    custom_button_name: input.button_name ?? BUTTON_NAME,
  };
}

/** The fields that describe the latest estimate, for refreshing an existing lead (same number again in one visit). */
export function leadEstimateFields(input: LeadInput) {
  const l = toLead(input);
  return {
    custom_client_profile_and_requirement: l.custom_client_profile_and_requirement,
    custom_remarks: l.custom_remarks,
    custom_form_name: l.custom_form_name,
    custom_button_name: l.custom_button_name,
  };
}

function erpConfig() {
  const base = process.env.ERPNEXT_URL?.replace(/\/+$/, "");
  const key = process.env.ERPNEXT_API_KEY;
  const secret = process.env.ERPNEXT_API_SECRET;
  return base && key && secret ? { base, auth: `token ${key}:${secret}` } : null;
}

/** A lead that came with a Google click id, for the Google Ads conversion import. */
export interface ClickLead {
  name: string;
  /** ERP local time (UAE, UTC+4), "YYYY-MM-DD HH:MM:SS.ffffff". */
  creation: string;
  custom_clid: string;
  status: string;
}

/** Leads created in the last `days` days that carry a click id (GET /api/resource/Lead). Null when the ERP fails. */
export async function listClickLeads(days: number): Promise<ClickLead[] | null> {
  const cfg = erpConfig();
  if (!cfg) return null;
  const since = new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);
  const q = new URLSearchParams({
    fields: JSON.stringify(["name", "creation", "custom_clid", "status"]),
    filters: JSON.stringify([
      ["custom_clid", "is", "set"],
      ["creation", ">=", since],
    ]),
    order_by: "creation asc",
    // ponytail: one page; raise or paginate if click-id leads ever pass 2,000 in 90 days.
    limit_page_length: "2000",
  });
  try {
    const res = await fetch(`${cfg.base}/api/resource/Lead?${q}`, {
      headers: { Accept: "application/json", Authorization: cfg.auth },
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) {
      console.error(`ERPNext lead list failed: ${res.status}`, (await res.text()).slice(0, 500));
      return null;
    }
    return ((await res.json()) as { data?: ClickLead[] }).data ?? [];
  } catch (err) {
    console.error("ERPNext unreachable", err);
    return null;
  }
}

/** A lead's tracking and status, for the lead dashboard. No name, phone or email is ever read. */
export interface ReportLead extends ClickLead {
  source: string;
  custom_platform: string;
  custom_campaign: string;
  custom_ad_set_name: string;
  custom_ad_name: string;
  custom_form_name: string;
}

/** Every lead created on or after `since` (UAE date, "YYYY-MM-DD"), tracking fields only (GET /api/resource/Lead). Null when the ERP fails. */
export async function listLeads(since: string): Promise<ReportLead[] | null> {
  const cfg = erpConfig();
  if (!cfg) return null;
  const q = new URLSearchParams({
    fields: JSON.stringify([
      "name",
      "creation",
      "status",
      "source",
      "custom_platform",
      "custom_campaign",
      "custom_ad_set_name",
      "custom_ad_name",
      "custom_clid",
      "custom_form_name",
    ]),
    filters: JSON.stringify([["creation", ">=", since]]),
    order_by: "creation desc",
    // ponytail: one page of 5,000 (about 280 leads a month today). Paginate if the report window ever passes that.
    limit_page_length: "5000",
  });
  try {
    const res = await fetch(`${cfg.base}/api/resource/Lead?${q}`, {
      headers: { Accept: "application/json", Authorization: cfg.auth },
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) {
      console.error(`ERPNext lead list failed: ${res.status}`, (await res.text()).slice(0, 500));
      return null;
    }
    return ((await res.json()) as { data?: ReportLead[] }).data ?? [];
  } catch (err) {
    console.error("ERPNext unreachable", err);
    return null;
  }
}

/** Updates fields on an existing lead (PUT /api/resource/Lead/<name>). */
export async function updateErpLead(name: string, fields: Record<string, unknown>): Promise<LeadResult> {
  if (isPreviewDeployment()) return { ok: true, name };
  const cfg = erpConfig();
  if (!cfg) return { ok: false, reason: "not_configured" };
  try {
    const res = await fetch(`${cfg.base}/api/resource/Lead/${encodeURIComponent(name)}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Accept: "application/json", Authorization: cfg.auth },
      body: JSON.stringify(fields),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      console.error(`ERPNext lead update failed: ${res.status}`, (await res.text()).slice(0, 1000));
      // The status lets /api/lead tell a deleted lead (404, create it again) from any other refusal.
      return { ok: false, reason: "upstream_failed", status: res.status };
    }
    return { ok: true, name };
  } catch (err) {
    console.error("ERPNext unreachable", err);
    return { ok: false, reason: "upstream_unreachable" };
  }
}

/** Google Ads leads also go to the lead log sheet (lib/adsSheet), after the response so the form is not slowed. */
function logGoogleAdsLead(name: string, l: ReturnType<typeof toLead>, consent = "") {
  const row: SheetLead = {
    name,
    creation: uaeNow(),
    source: l.source,
    custom_platform: l.custom_platform ?? "",
    custom_campaign: l.custom_campaign ?? "",
    custom_ad_set_name: l.custom_ad_set_name ?? "",
    custom_ad_name: l.custom_ad_name ?? "",
    custom_clid: l.custom_clid ?? "",
    custom_form_name: l.custom_form_name,
    consent,
  };
  if (!isGoogleAdsLead({ ...row, status: "" })) return;
  try {
    after(() => recordAdsLead(row));
  } catch {
    void recordAdsLead(row); // outside a request (scripts, tests)
  }
}

/** The lead, readable, for the Fallback tab: contact details, where it came from and why the ERP did not take it. */
function fallbackRow(input: LeadInput, failure: Extract<LeadResult, { ok: false }>) {
  return {
    received: uaeNow(),
    lead_name: input.lead_name,
    mobile_no: input.mobile_no,
    email_id: input.email_id,
    form_name: input.form_name ?? FORM_NAME,
    source_page: pageOf(input),
    landing_page: input.landing_page,
    utm_source: input.utm_source,
    utm_medium: input.utm_medium,
    utm_campaign: input.utm_campaign,
    utm_term: input.utm_term,
    utm_content: input.utm_content,
    click_id: input.click_id,
    consent: input.consent ?? "",
    event_id: input.event_id ?? "",
    erp_error: `${failure.reason}${failure.status ? ` ${failure.status}` : ""}`,
    // A timed-out create may have reached the ERP: check there before adding it by hand, so it is not entered twice.
    erp_check: failure.timeout ? "yes (timeout, may already exist)" : "no (ERP refused or down)",
    details: [
      ...answerRows(input.answers),
      ...(input.details ?? []),
      ...(input.ga_client_id ? [["GA Client ID", input.ga_client_id]] : []),
      ...(input.ga_session_id ? [["GA Session ID", input.ga_session_id]] : []),
    ]
      .map(([k, v]) => `${k}: ${v}`)
      .join("; "),
  };
}

/**
 * Creates the ERP lead. If the ERP refuses it, times out or is not configured, the lead goes to the lead log's
 * Fallback tab instead (which alerts the team) and the result is ok with `fallback: true`. Only when both fail is
 * the result a failure, so a visitor is never told "sent" for a lead that was saved nowhere.
 */
export async function createErpLead(input: LeadInput): Promise<LeadResult> {
  // Second line of defence for every lead route: a preview deployment never writes to the ERP.
  if (isPreviewDeployment()) return { ok: true, name: previewLeadId() };
  const result = await postErpLead(input);
  if (result.ok) return result;
  return (await saveFallbackLead(fallbackRow(input, result))) ? { ok: true, fallback: true } : result;
}

/**
 * A lead route's answer for a create result: ERP id or ERP status into the log line, 502/503 when the lead was
 * saved nowhere, else ok. created is true for a new ERP lead or a fallback lead (a real lead either way, so the
 * page counts the conversion); fallback: true lets the log line say where it went.
 */
export function leadReply(result: LeadResult, log: LeadLog, extra: Record<string, unknown> = {}): Response {
  if (!result.ok) {
    log.erp_status = result.status;
    return Response.json({ error: result.reason }, { status: result.reason === "not_configured" ? 503 : 502 });
  }
  log.erp_id = result.name;
  return Response.json({ ok: true, created: !!result.name?.trim() || !!result.fallback, ...(result.fallback ? { fallback: true } : null), ...extra });
}

async function postErpLead(input: LeadInput): Promise<LeadResult> {
  const base = process.env.ERPNEXT_URL?.replace(/\/+$/, "");
  const key = process.env.ERPNEXT_API_KEY;
  const secret = process.env.ERPNEXT_API_SECRET;
  if (!base || !key || !secret) return { ok: false, reason: "not_configured" };

  try {
    const res = await fetch(`${base}/api/resource/Lead`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: `token ${key}:${secret}`,
      },
      body: JSON.stringify(toLead(input)),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      // ERPNext explains the failure (missing permission, duplicate email, bad option) in the body.
      console.error(`ERPNext lead create failed: ${res.status}`, (await res.text()).slice(0, 1000));
      return { ok: false, reason: "upstream_failed", status: res.status };
    }
    const json = (await res.json().catch(() => null)) as { data?: { name?: string } } | null;
    const name = json?.data?.name;
    if (name) logGoogleAdsLead(name, toLead(input), input.consent);
    return { ok: true, name };
  } catch (err) {
    console.error("ERPNext unreachable", err);
    return { ok: false, reason: "upstream_unreachable", ...((err as Error)?.name === "TimeoutError" ? { timeout: true as const } : null) };
  }
}
