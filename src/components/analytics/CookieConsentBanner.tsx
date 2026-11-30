"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { SITE } from "@/content/site";
import { captureClickIds, setVisitorGeo, type VisitorGeo } from "@/lib/analytics";
import { ALL_DENIED, ALL_GRANTED, applyRegionDefault, readConsent, setConsent, type ConsentChoices } from "@/lib/consent";
import styles from "./CookieConsentBanner.module.css";

/*
  The cookie banner, shown to every visitor until they choose. In the EEA, UK and Switzerland every signal stays denied
  until then (ConsentInit's region default); everywhere else measurement and ads are on unless the visitor clicks
  Reject all, and the banner says so. Below the text: the Privacy Policy and "Cookie Settings" links, then Reject all
  and Accept all side by side, equal in size and style, on every screen size. Outside those regions only, once the
  visitor scrolls more than a screen from where the banner appeared, it shrinks to a "Cookie settings" pill (no choice
  is recorded); tapping the pill opens it again, and it then stays open for the rest of the page view.
*/

const TEXT_OPT_IN = "We use cookies with Google and Meta to measure visits and our ads. Choose Accept all or Reject all.";
const TEXT_DEFAULT_ON = "We use cookies with Google and Meta to measure visits and ads. They stay on unless you reject them.";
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
  const pillRef = useRef<HTMLButtonElement>(null);
  // Collapsed to the pill (records no choice). stayOpen: reopened by the visitor, so no auto-collapse in this page view.
  const [collapsed, setCollapsed] = useState(false);
  const [stayOpen, setStayOpen] = useState(false);
  const startY = useRef(0);
  const focusPill = useRef(false);

  // Keyboard and screen readers: focus goes to the banner whenever it appears (its title is announced), and to the
  // pill when the banner collapses while focus was inside it.
  useEffect(() => {
    if (!visible) return;
    if (!collapsed) cardRef.current?.focus({ preventScroll: true });
    else if (focusPill.current) pillRef.current?.focus({ preventScroll: true });
  }, [visible, collapsed]);

  // Where the page was when the banner appeared: pages that open already scrolled don't collapse at once.
  useEffect(() => {
    if (visible) startY.current = window.scrollY;
  }, [visible]);

  // Outside the EEA, UK and Switzerland only (optIn false), with no saved choice.
  const autoCollapse = visible && optIn === false && !chosen && !collapsed && !stayOpen;
  useEffect(() => {
    if (!autoCollapse) return;
    const onScroll = () => {
      if (Math.abs(window.scrollY - startY.current) <= window.innerHeight) return;
      // Only a visitor who tabbed into the banner follows it to the pill; focus the page gave the card on its own is
      // released (blur first, so WebKit keeps Tab working), so phones don't show a focus ring on the pill.
      const active = document.activeElement;
      focusPill.current = !!cardRef.current?.contains(active) && active !== cardRef.current;
      if (active === cardRef.current) (active as HTMLElement).blur();
      setCollapsed(true);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, [autoCollapse]);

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
      setCollapsed(false);
      setStayOpen(true);
    };
    window.addEventListener(OPEN_COOKIE_PREFERENCES, reopen);
    return () => window.removeEventListener(OPEN_COOKIE_PREFERENCES, reopen);
  }, []);

  const commit = (next: ConsentChoices) => {
    // WebKit: removing the focused card leaves Tab stuck on <body>; blur first so Tab moves through the page again.
    if (cardRef.current?.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
    setConsent(next);
    setOpen(false);
    setShowPrefs(false);
  };

  if (!visible) return null;

  // The region and its hidden title stay in the pill too: StickyBar measures [aria-labelledby="consent-title"].
  if (collapsed)
    return (
      <div className={`${styles.banner} ${styles.collapsed}`}>
        <div className={styles.pillRegion} role="region" aria-labelledby="consent-title">
          <h2 id="consent-title">Your privacy choice</h2>
          <button
            ref={pillRef}
            type="button"
            className={styles.pill}
            onClick={() => {
              setStayOpen(true);
              setCollapsed(false);
            }}
          >
            Cookie settings
          </button>
        </div>
      </div>
    );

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
                <span className={styles.dot} aria-hidden="true">{" · "}</span>
                <button type="button" className={styles.manage} aria-expanded={false} onClick={() => setShowPrefs(true)}>
                  Cookie Settings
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
