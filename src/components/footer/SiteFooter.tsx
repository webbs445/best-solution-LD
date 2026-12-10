import type { ReactNode } from "react";
import { CookieSettingsButton } from "@/components/analytics/CookieConsentBanner";
import { Icon } from "@/components/xservicesx/ui";
import { OFFICE_LINE } from "@/content/xservicesx";
import { XS_CONFIG as C } from "@/content/xservicesx.config";
import { SITE_FOOTER_CSS } from "./siteFooterCss";

export type FooterLink = { href: string; label: string };
export type FooterColumn = { title: string; label: string; links: FooterLink[] };

/*
  The full site footer (navy-deep), shared by /services and /accounting. Desktop: brand with the WhatsApp button, two
  link columns and Visit or call. Phones: an office card with Call and Directions, and the link columns open on tap.
  Office, hours, phone, email and the legal links come from XS_CONFIG, the same for every page. The tel: link carries
  data-area="footer", so the site-wide listener (AnalyticsInit) reports phone_click / whatsapp_click / email_click.
*/
export function SiteFooter({
  brand,
  whatsapp,
  columns,
  bottom,
  legal,
}: {
  /** The line under "Best Solution". */
  brand: ReactNode;
  /** The desktop "Chat on WhatsApp" button (each page brings its own link and tracking). */
  whatsapp: ReactNode;
  columns: FooterColumn[];
  /** The copyright line in the bottom row. */
  bottom: ReactNode;
  /** An extra legal line under the bottom row. */
  legal?: ReactNode;
}) {
  const links = (l: FooterLink[]) =>
    l.map((x) => (
      <a key={x.href + x.label} className="xs-fl" href={x.href}>
        {x.label}
      </a>
    ));
  return (
    <footer className="xs-footer">
      <style dangerouslySetInnerHTML={{ __html: SITE_FOOTER_CSS }} />
      <div className="xs-wrap">
        <div className="xs-fgrid">
          <div className="xs-fbrand">
            <b>Best Solution</b>
            <p>{brand}</p>
            {whatsapp}
          </div>
          <div className="xs-office m-only">
            <span>{OFFICE_LINE.replace(", Dubai", "")}</span>
            {C.officeHours && <span>{C.officeHours}</span>}
            <span className="xs-office-btns">
              <a href={C.phoneNumber.href} data-area="footer">
                Call
              </a>
              <a href={C.mapsUrl} target="_blank" rel="noopener noreferrer">
                Directions
              </a>
            </span>
          </div>
          {columns.map((c) => (
            <nav key={c.label} className="xs-fcol d-only" aria-label={c.label}>
              <span className="xs-fh">{c.title}</span>
              {links(c.links)}
            </nav>
          ))}
          <div className="xs-fcol d-only">
            <span className="xs-fh">VISIT OR CALL</span>
            <span className="xs-fline">
              <Icon name="pin" size={16} />
              {OFFICE_LINE}
            </span>
            {C.officeHours && (
              <span className="xs-fline">
                <Icon name="clock" size={16} />
                {C.officeHours}
              </span>
            )}
            <a className="xs-fl xs-fline" href={C.phoneNumber.href} data-area="footer">
              <Icon name="phone" size={16} />
              {C.phoneNumber.display}
            </a>
            <a className="xs-fl xs-fline" href={`mailto:${C.email}`}>
              <Icon name="mail" size={16} />
              {C.email}
            </a>
          </div>
          <div className="xs-facc m-only">
            {columns.map((c) => (
              <details key={c.label}>
                <summary>
                  {c.title} <span aria-hidden="true" />
                </summary>
                <div>{links(c.links)}</div>
              </details>
            ))}
          </div>
        </div>
        <div className="xs-fbottom">
          <span data-legal>{bottom}</span>
          <span className="xs-flegal">
            <a className="xs-fl" href={C.privacyUrl}>
              Privacy
            </a>
            <a className="xs-fl" href={C.termsUrl}>
              Terms
            </a>
            <CookieSettingsButton className="xs-fl xs-cookie" />
          </span>
        </div>
        {legal && (
          <p className="xs-fdisc" data-legal>
            {legal}
          </p>
        )}
      </div>
    </footer>
  );
}
