"use client";

import { getGaIds } from "@/lib/ga-ids";
import { useRef, useState, type FormEvent } from "react";
import { ADVICE_FORM_ID, LEAD_RULES, TRAP_FIELD } from "@/lib/lead";
import { DEFAULT_PHONE_COUNTRY, phoneErrorText, phonePlaceholder, toE164Phone, type PhoneCountry } from "@/lib/phone";
import { PhoneCountrySelect } from "@/components/ui/PhoneCountrySelect";
import { SITE } from "@/content/site";
import { CONSULT_ERRORS, CONSULT_TOPICS } from "@/content/consult";
import "./consult-form.css";
import { genEventId, isConfirmedLeadResponse, pushFormSubmit, pushGenerateLead } from "@/lib/analytics";
import { attributionFields } from "@/lib/attribution";

type Field = keyof typeof CONSULT_ERRORS;
type Status = { kind: "idle" } | { kind: "sending" } | { kind: "sent" } | { kind: "error" };

/*
  The /consult "Book a consultation" form. Same flow as the callback form: the same field rules, attribution and
  consent fields, and form_submit (with an evt_ id shared with the ERP lead) only after the API confirms a new lead.
  form_start / form_error / form_abandon come from AnalyticsInit through data-track.
*/
type Props = {
  /** dataLayer form_id; must be a key of CONSULT_FORMS (lib/lead). Pages that replaced a form keep that form's id. */
  formId?: string;
  /** form_data.form_type in the dataLayer: the replaced form's type, so reports keep grouping the same way. */
  formType?: string;
  /** Prefix for element ids, so the form can appear twice on one page. */
  idPrefix?: string;
  /** Starting text for the message box (e.g. the planner choices); the visitor can edit or clear it. */
  message?: string;
  /** A CONSULT_TOPICS entry to preselect (e.g. "Budget planning"); the visitor can change it. */
  topic?: string;
};

export function ConsultForm({ formId = ADVICE_FORM_ID, formType = "consultation", idPrefix = "ad", message: startMessage = "", topic: startTopic = "" }: Props = {}) {
  const [errors, setErrors] = useState<Partial<Record<Field, boolean>>>({});
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [country, setCountry] = useState<PhoneCountry>(DEFAULT_PHONE_COUNTRY);
  const success = useRef<HTMLDivElement>(null);
  const honeypot = useRef<HTMLInputElement>(null);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const v = (k: string) => String(f.get(k) || "").trim();
    const name = v("lead_name"), phone = v("mobile_no"), email = v("email_id"), topic = v("topic"), message = v("message");
    // Checked and normalised for the chosen country (spaces, a leading 0, 00971 or 971 all work).
    const e164 = toE164Phone(phone, country);
    const next: Partial<Record<Field, boolean>> = {
      name: !LEAD_RULES.lead_name(name),
      phone: !e164,
      email: !LEAD_RULES.email_id(email),
      topic: !(CONSULT_TOPICS as readonly string[]).includes(topic),
    };
    setErrors(next);
    const first = (Object.keys(next) as Field[]).find((k) => next[k]);
    if (first) return (e.currentTarget.elements.namedItem(first === "name" ? "lead_name" : first === "phone" ? "mobile_no" : first === "email" ? "email_id" : "topic") as HTMLElement | null)?.focus();

    // One id for the dataLayer conversion and the ERP lead, so offline conversions can be matched later.
    const eventId = genEventId();
    const [firstName, ...rest] = name.split(/\s+/);
    setStatus({ kind: "sending" });
    try {
      const res = await fetch("/api/consult", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lead_name: name,
          mobile_no: e164,
          country,
          email_id: email,
          topic,
          message,
          ...attributionFields(),
          ...(await getGaIds()),
          event_id: eventId,
          landing_page: window.location.href.split("#")[0],
          form_id: formId,
          [TRAP_FIELD]: honeypot.current?.value || "",
        }),
      });
      if (!res.ok) throw new Error(String(res.status));
      const responseBody = (await res.json().catch(() => ({}))) as { created?: unknown };
      setStatus({ kind: "sent" });
      // The thank-you replaces the form; bring it into view on phones.
      requestAnimationFrame(() => success.current?.scrollIntoView({ block: "center" }));
      if (!isConfirmedLeadResponse(responseBody)) return;
      pushFormSubmit({ formId, formType, serviceInterest: topic, email, phone: e164 ?? phone, firstName, lastName: rest.join(" "), eventId });
      pushGenerateLead({ formId, service: topic, email, phone: e164 ?? phone });
    } catch {
      setStatus({ kind: "error" });
    }
  };

  if (status.kind === "sent") {
    return (
      <div className="ad-cf ad-success" ref={success} role="status" tabIndex={-1}>
        <span aria-hidden="true">✓</span>
        <p>Thank you. An advisor will contact you soon.</p>
      </div>
    );
  }

  const err = (k: Field) =>
    errors[k] ? (
      <p className="ad-err" id={`${idPrefix}-${k}-err`}>
        {k === "phone" ? phoneErrorText(country) : CONSULT_ERRORS[k]}
      </p>
    ) : null;
  const aria = (k: Field) => ({ "aria-invalid": errors[k] || undefined, "aria-describedby": errors[k] ? `${idPrefix}-${k}-err` : undefined });

  return (
    <form className="ad-cf ad-form" onSubmit={submit} noValidate data-track={formId}>
      <div className="ad-field">
        <label htmlFor={`${idPrefix}-name`}>Full name</label>
        <input id={`${idPrefix}-name`} name="lead_name" type="text" autoComplete="name" required {...aria("name")} />
        {err("name")}
      </div>
      <div className="ad-field">
        <label htmlFor={`${idPrefix}-phone`}>WhatsApp number</label>
        <div className="ad-tel">
          <PhoneCountrySelect
            value={country}
            onChange={(e) => {
              setCountry(e.target.value as PhoneCountry);
              setErrors((x) => ({ ...x, phone: false }));
            }}
          />
          <input id={`${idPrefix}-phone`} name="mobile_no" type="tel" inputMode="tel" autoComplete="tel" placeholder={phonePlaceholder(country)} required {...aria("phone")} />
        </div>
        {err("phone")}
      </div>
      <div className="ad-field">
        <label htmlFor={`${idPrefix}-email`}>Email</label>
        <input id={`${idPrefix}-email`} name="email_id" type="email" inputMode="email" autoComplete="email" placeholder="you@company.com" required {...aria("email")} />
        {err("email")}
      </div>
      <div className="ad-field">
        <label htmlFor={`${idPrefix}-topic`}>What would you like advice on?</label>
        <select id={`${idPrefix}-topic`} name="topic" required defaultValue={startTopic} {...aria("topic")}>
          <option value="" disabled>
            Choose one
          </option>
          {CONSULT_TOPICS.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
        {err("topic")}
      </div>
      <div className="ad-field">
        <label htmlFor={`${idPrefix}-message`}>
          Message <span>(optional)</span>
        </label>
        <textarea id={`${idPrefix}-message`} name="message" rows={3} maxLength={1000} defaultValue={startMessage} />
      </div>
      {/* Spam trap: invisible to people, tempting to bots. */}
      <div className="sr-only" aria-hidden="true">
        <label htmlFor={`${idPrefix}-hp`}>Leave this field empty</label>
        <input ref={honeypot} id={`${idPrefix}-hp`} name={TRAP_FIELD} type="text" tabIndex={-1} autoComplete="off" />
      </div>
      {status.kind === "error" && (
        <p className="ad-err" role="alert">
          We could not send your details. Please try again, or call {SITE.phone.display}.
        </p>
      )}
      <button type="submit" className="btn btn-primary btn-block ad-submit" disabled={status.kind === "sending"}>
        {status.kind === "sending" ? "Sending..." : "Book a Consultation"}
      </button>
      <p className="ad-privacy">
        By sending, you agree that Best Solution may contact you by phone, WhatsApp or email. No obligation.{" "}
        <a href={SITE.privacy} target="_blank" rel="noopener">
          Privacy policy
        </a>
      </p>
    </form>
  );
}
