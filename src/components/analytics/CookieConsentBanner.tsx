"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { SITE } from "@/content/site";
import { captureClickIds, setVisitorGeo, type VisitorGeo } from "@/lib/analytics";
import { ALL_DENIED, ALL_GRANTED, applyRegionDefault, readConsent, setConsent, type ConsentChoices } from "@/lib/consent";
import styles from "./CookieConsentBanner.module.css";

/*
  The cookie banner, shown to every visitor until they choose. In the EEA, UK and Switzerland every signal stays denied
  until then (ConsentInit's region default); everywhere else measurement and ads are on unless the visitor clicks
  Reject all, and the banner says so. Below the text: the Privacy Policy and "Manage preferences" links, then Reject all
  and Accept all side by side, equal in size and style, on every screen size.
*/

const TEXT_OPT_IN = "We use cookies with Google and Meta to measure visits and our ads. Choose Accept all or Reject all.";
const TEXT_DEFAULT_ON =
  "We use cookies with Google and Meta to measure visits and our ads. If you continue without choosing, they stay on. You can reject them now, or any time in Cookie Settings.";
const CATEGORIES: { key: keyof ConsentChoices; label: string; description: string }[] = [
  { key: "analytics", label: "Analytics", description: "Google Analytics and Microsoft Clarity: how visitors use the site, so we can improve it." },
  { key: "marketing", label: "Marketing", description: "Google Ads and Meta: measuring our ad campaigns and showing relevant offers." },
];

/** Dispatch this from anywhere (the footer "Cookie settings" link) to reopen the preferences. */
export const OPEN_COOKIE_PREFERENCES = "open-cookie-preferences";

/** Footer "Cookie Settings" control: reopens the banner with the preferences expanded. */
export function CookieSettingsButton({ className }: { className?: string }) {
  return (
    <button type="button" className={className} onClick={() => window.dispatchEvent(new Event(OPEN_COOKIE_PREFERENCES))}>
      Cookie Settings
    </button>
  );
}

const noSubscribe = () => () => {};

export function CookieConsentBanner() {
  // null until the visitor acts: the banner then shows only while no choice is saved. Reopen sets true, a choice false.
  const [open, setOpen] = useState<boolean | null>(null);
  const [showPrefs, setShowPrefs] = useState(false);
  const [choices, setChoices] = useState<ConsentChoices>(ALL_DENIED);
  // The cookie is only readable in the browser: "chosen" while server-rendering, so the banner appears after hydration.
  const chosen = useSyncExternalStore(noSubscribe, () => readConsent() !== null, () => true);
  const visible = open ?? !chosen;
  // From /api/geo: true in the EEA, UK and Switzerland. null until it answers, and then the opt-in wording shows,
  // since nothing is assumed on until the region is known.
  const [optIn, setOptIn] = useState<boolean | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);

  // Keyboard and screen readers: focus goes to the banner whenever it appears (its title is announced).
  useEffect(() => {
    if (visible) cardRef.current?.focus({ preventScroll: true });
  }, [visible]);

  useEffect(() => {
    // The visitor's country goes to analytics (setVisitorGeo) and sets the regional default the page follows
    // (lib/consent effectiveConsent): outside the opt-in regions Clarity, Meta and click-id capture start without a choice.
    fetch("/api/geo", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject(r)))
      .then((data: VisitorGeo & { eu?: boolean }) => {
        setVisitorGeo(data);
        const region = data.eu !== false;
        applyRegionDefault(region);
        setOptIn(region);
        captureClickIds();
      })
      .catch(() => {});

    const reopen = () => {
      setChoices(readConsent() ?? ALL_DENIED);
      setShowPrefs(true);
      setOpen(true);
    };
    window.addEventListener(OPEN_COOKIE_PREFERENCES, reopen);
    return () => window.removeEventListener(OPEN_COOKIE_PREFERENCES, reopen);
  }, []);

  const commit = (next: ConsentChoices) => {
    // WebKit loses its Tab position if the focused element is removed: blur first, so Tab carries on through the page.
    if (cardRef.current?.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
    setConsent(next);
    setOpen(false);
    setShowPrefs(false);
  };

  if (!visible) return null;

  return (
    <div className={styles.banner}>
      <div ref={cardRef} tabIndex={-1} className={styles.card} role="region" aria-labelledby="consent-title">
        <h2 id="consent-title">Your privacy choice</h2>
        {/* The full sentence on every screen size: outside the opt-in regions it is the notice that cookies stay on
            without a choice. */}
        <p className={styles.text}>{optIn === false ? TEXT_DEFAULT_ON : TEXT_OPT_IN}</p>

        {showPrefs && (
          <div className={styles.prefs}>
            <div className={styles.row}>
              <div>
                <p>Necessary</p>
                <small>Keeps the site working and remembers this choice. Always on.</small>
              </div>
              <span className={styles.always}>Always on</span>
            </div>
            {CATEGORIES.map((cat) => (
              <div key={cat.key} className={styles.row}>
                <div>
                  <p id={`consent-${cat.key}`}>{cat.label}</p>
                  <small>{cat.description}</small>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={choices[cat.key]}
                  aria-labelledby={`consent-${cat.key}`}
                  className={styles.switch}
                  onClick={() => setChoices((c) => ({ ...c, [cat.key]: !c[cat.key] }))}
                >
                  <span />
                </button>
              </div>
            ))}
            <button type="button" className={styles.save} onClick={() => commit(choices)}>
              Save preferences
            </button>
          </div>
        )}

        <div className={styles.bar}>
          <p className={styles.links}>
            <a href={SITE.privacy} target="_blank" rel="noopener">
              Privacy Policy
            </a>
            {!showPrefs && (
              <>
                <span aria-hidden="true">{" · "}</span>
                <button type="button" className={styles.manage} aria-expanded={false} onClick={() => setShowPrefs(true)}>
                  Manage preferences
                </button>
              </>
            )}
          </p>
          {/* Same class for both: equal size and style. */}
          <div className={styles.choices}>
            <button type="button" className={styles.choice} onClick={() => commit(ALL_DENIED)}>
              Reject all
            </button>
            <button type="button" className={styles.choice} onClick={() => commit(ALL_GRANTED)}>
              Accept all
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
