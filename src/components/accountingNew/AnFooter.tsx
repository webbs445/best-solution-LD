import { SiteFooter } from "@/components/footer/SiteFooter";
import { Icon } from "@/components/xservicesx/ui";
import { DISCLAIMER } from "@/content/site";
import { AnWhatsApp } from "./AnLinks";

/*
  The /accounting footer: the shared SiteFooter (same as /services) with this page's lists. The WhatsApp button is the
  hero's link (acc_whatsapp_click "footer" plus the site-wide whatsapp_click). Server component.
*/
const ACCOUNTING = [
  { href: "#services", label: "Monthly books" },
  { href: "#services", label: "VAT returns" },
  { href: "#services", label: "Corporate Tax" },
  { href: "#reports", label: "Payroll" },
  { href: "#reports", label: "One-page report" },
];
const COMPANY = [
  { href: "#reviews", label: "Client reviews" },
  { href: "#questions", label: "Questions" },
  { href: "/services", label: "All services" },
];

export function AnFooter() {
  const year = new Date().getFullYear();
  return (
    <SiteFooter
      brand="Accountants and advisors in Business Bay, Dubai."
      whatsapp={
        <AnWhatsApp section="footer" className="xs-fwa d-only">
          <Icon name="whatsapp" size={18} />
          Chat on WhatsApp
        </AnWhatsApp>
      }
      columns={[
        { title: "ACCOUNTING", label: "Accounting", links: ACCOUNTING },
        { title: "COMPANY", label: "Company", links: COMPANY },
      ]}
      bottom={<>&copy; {year} Best Solution. A private business consultancy.</>}
      legal={<>{DISCLAIMER} We are not affiliated with the Federal Tax Authority.</>}
    />
  );
}
