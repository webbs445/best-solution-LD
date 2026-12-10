import { SiteFooter } from "@/components/footer/SiteFooter";
import { TOPICS } from "@/content/xservicesx";
import { XS_CONFIG as C } from "@/content/xservicesx.config";
import { Icon } from "./ui";
import { XsWhatsApp } from "./XsCta";

/* The /services footer: the shared SiteFooter with the services lists. */
export function XsFooter({ showReviews }: { showReviews: boolean }) {
  const services = (Object.keys(C.servicePages) as (keyof typeof C.servicePages)[]).map((t) => ({ href: C.servicePages[t], label: TOPICS[t].label }));
  const company = [
    ...(C.aboutUrl ? [{ href: C.aboutUrl, label: "About us" }] : []),
    ...(C.advisors.length ? [{ href: "#advisors", label: "Our advisors" }] : []),
    ...(showReviews ? [{ href: "#reviews", label: "Client reviews" }] : []),
    { href: "#faq", label: "Questions" },
  ];
  const year = new Date().getFullYear();
  return (
    <SiteFooter
      brand={
        <>
          Private advisors in Business Bay, Dubai.<span className="d-only"> Clear answers, in writing, before you commit your savings.</span>
        </>
      }
      whatsapp={
        <XsWhatsApp location="footer" className="xs-fwa d-only">
          <Icon name="whatsapp" size={18} />
          Chat on WhatsApp
        </XsWhatsApp>
      }
      columns={[
        { title: "SERVICES", label: "Services", links: services },
        { title: "COMPANY", label: "Company", links: company },
      ]}
      bottom={<>&copy; {year} Best Solution. A private business consultancy. Not a government office or free zone authority.</>}
    />
  );
}
