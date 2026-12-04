/* ============================================================
   Accounting values shared by /accounting (components/accountingNew, content/accountingNew) and /api/accounting.
   The old page's own content is on the backup/accounting-old branch.
   ============================================================ */

export type ServiceKey = "bookkeeping" | "reconciliation" | "statements" | "complete" | "not_sure";

/* Service labels for the ERP lead. */
export const SERVICE_NAMES: Record<ServiceKey, string> = {
  bookkeeping: "Monthly bookkeeping",
  reconciliation: "Bank reconciliation",
  statements: "Financial statements",
  complete: "Complete accounting package",
  not_sure: "Advice on the right service",
};

/* Quote form step 2 choices. The API accepts only these values. */
export const VOLUMES = ["Under 50", "50 to 200", "200 to 500", "500+", "Not sure"];
export const SOFTWARE = ["Zoho Books", "QuickBooks", "Tally", "Excel", "None yet"];
export const BOOK_STATES = ["Up to date", "1 to 3 months behind", "3+ months behind", "No books yet"];

/* WhatsApp links with a prefilled message for each place on the page. */
const WA = "https://wa.me/97145531546?text=";
export const AC_WHATSAPP = {
  question: `${WA}Hi%2C%20I%20have%20a%20question%20about%20accounting%20services`,
};
