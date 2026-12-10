/*
  SiteFooter's styles as a string, rendered in a <style> inside the footer. As an imported .css file shared by two pages,
  Next served it as extra render-blocking files, which cost /accounting about 0.3 s of mobile LCP for the last thing on
  the page. Self-contained: its own tokens, gutters, resets and phone/desktop helpers. footer.xs-footer on the focus rule
  beats each page's own focus colour. .xs-fdisc is the optional legal line under the bottom row.
*/
export const SITE_FOOTER_CSS = String.raw`
.xs-footer {
  --navy-deep:#0E1830; --copper-l:#E3A47E; --on-navy:#C3CAD8; --on-navy-m:#8C96AB;
  --head:var(--font-inter-tight),var(--font-inter),system-ui,sans-serif;
  --gut:20px;
  font:400 15px/1.55 var(--font-inter),system-ui,sans-serif;
}
.xs-footer *, .xs-footer *::before, .xs-footer *::after {box-sizing:border-box}
.xs-footer p {margin:0;padding:0}
.xs-footer a {color:inherit}
.xs-footer button {font-family:inherit;color:inherit}
footer.xs-footer a:focus-visible, footer.xs-footer button:focus-visible, footer.xs-footer summary:focus-visible {outline:3px solid #fff;outline-offset:3px}
.xs-footer .xs-wrap {width:100%;max-width:calc(1200px + 2 * var(--gut));margin-inline:auto;padding-inline:var(--gut)}
@media (max-width:1023px) {.xs-footer .d-only {display:none !important}}
@media (min-width:1024px) {.xs-footer .m-only {display:none !important}}
.xs-footer {background:var(--navy-deep);color:#fff;padding:44px 0 calc(110px + env(safe-area-inset-bottom,0px))}
.xs-footer .xs-fgrid {display:flex;flex-direction:column;gap:18px}
.xs-footer .xs-fbrand {display:flex;flex-direction:column;gap:8px}
.xs-footer .xs-fbrand > b {font:800 24px var(--head);letter-spacing:-.01em}
.xs-footer .xs-fbrand p {font-size:14px;line-height:1.55;color:var(--on-navy)}
.xs-footer .xs-office {display:flex;flex-direction:column;gap:10px;padding:16px;border-radius:16px;background:rgba(255,255,255,.05);font-size:14px;color:var(--on-navy)}
.xs-footer .xs-office-btns {display:flex;gap:8px;margin-top:4px}
.xs-footer .xs-office-btns a {flex:1;min-height:44px;border-radius:12px;border:1px solid rgba(255,255,255,.2);display:inline-flex;align-items:center;justify-content:center;color:#fff;font-size:14px;font-weight:600;text-decoration:none}
.xs-footer .xs-facc details {border-top:1px solid rgba(255,255,255,.1)}
.xs-footer .xs-facc details:last-child {border-bottom:1px solid rgba(255,255,255,.1)}
.xs-footer .xs-facc summary {display:flex;align-items:center;justify-content:space-between;min-height:52px;font-size:13px;font-weight:700;letter-spacing:.08em;color:var(--copper-l);cursor:pointer;list-style:none}
.xs-footer .xs-facc summary::-webkit-details-marker {display:none}
.xs-footer .xs-facc summary span::before {content:"+";font-size:18px;font-weight:400}
.xs-footer .xs-facc details[open] summary span::before {content:"\2212"}
.xs-footer .xs-facc details > div {padding-bottom:10px}
.xs-footer .xs-fl {display:flex;align-items:center;min-height:44px;font-size:15px;color:var(--on-navy);text-decoration:none;transition:color .2s}
.xs-footer .xs-fl:hover {color:#fff}
.xs-footer .xs-fbottom {margin-top:18px;display:flex;flex-direction:column;gap:6px;font-size:12px;line-height:1.55;color:var(--on-navy-m)}
.xs-footer .xs-flegal {display:flex;flex-wrap:wrap;gap:0 18px}
.xs-footer .xs-flegal .xs-fl {font-size:13px}
.xs-footer .xs-cookie {background:none;border:0;padding:0;cursor:pointer;font-family:inherit}
.xs-footer .xs-fdisc {margin-top:14px;font-size:12px;line-height:1.55;color:var(--on-navy-m)}
@media (min-width:768px) {
  .xs-footer {--gut:32px}
  .xs-footer .xs-wrap {max-width:calc(720px + 2 * var(--gut))}
}
@media (min-width:1024px) {
  .xs-footer {--gut:48px;font-size:17px}
  .xs-footer .xs-wrap {max-width:calc(1200px + 2 * var(--gut))}
  .xs-footer .xs-fdisc {font-size:13px}
  .xs-footer {padding:72px 0 32px}
  .xs-footer .xs-fgrid {display:grid;grid-template-columns:1.4fr 1fr 1fr 1.2fr;gap:clamp(32px,4vw,56px)}
  .xs-footer .xs-fbrand {gap:16px}
  .xs-footer .xs-fbrand > b {font-size:26px}
  .xs-footer .xs-fbrand p {font-size:15px;line-height:1.6;max-width:300px}
  .xs-footer .xs-fwa {align-self:flex-start;margin-top:6px;display:inline-flex;align-items:center;gap:10px;height:48px;padding:0 20px;border-radius:14px;border:1px solid rgba(255,255,255,.2);color:#fff;font-size:15px;font-weight:600;text-decoration:none;transition:background .2s,border-color .2s}
  .xs-footer .xs-fwa svg {color:var(--copper-l)}
  .xs-footer .xs-fwa:hover {background:rgba(255,255,255,.08);border-color:var(--copper-l)}
  .xs-footer .xs-fcol {display:flex;flex-direction:column;gap:4px}
  .xs-footer .xs-fh {font-size:12px;font-weight:700;letter-spacing:.08em;color:var(--copper-l);margin-bottom:6px}
  .xs-footer .xs-fl {position:relative;align-self:flex-start}
  .xs-footer .xs-fl::after {content:"";position:absolute;left:0;bottom:8px;height:1.5px;width:0;background:var(--copper-l);transition:width .25s}
  .xs-footer .xs-fl:hover::after {width:100%}
  .xs-footer .xs-fline {display:flex;gap:10px;align-items:center;font-size:15px;line-height:1.5;color:var(--on-navy);min-height:44px}
  .xs-footer .xs-fline svg {flex:none;color:var(--copper-l)}
  .xs-footer .xs-fbottom {margin-top:48px;flex-direction:row;justify-content:space-between;align-items:center;gap:40px;padding-top:22px;border-top:1px solid rgba(255,255,255,.1);font-size:13px}
  .xs-footer .xs-flegal {flex:none;gap:24px}
}
@media (max-width:767px) {
  .xs-footer {padding-top:32px}
}
`;
