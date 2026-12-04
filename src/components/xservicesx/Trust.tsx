import { CTA_NOTE, OFFICE_LINE, PLAN_CTA, WALL_MIN } from "@/content/xservicesx";
import { GOOGLE_RATING_CHECKED, XS_CONFIG as C } from "@/content/xservicesx.config";
import { Icon, MapArt, Stars } from "./ui";
import { XsCta } from "./XsCta";
import { CallbackButton, WallToggle } from "./TrustParts";
import { Reviews } from "./Reviews";

/*
  Trust (design/xservicesx/06-Trust.desktop.html; replaces S7, after S6 when advisors exist): the Google rating (the
  only place on the page that shows it), real Google reviews word for word from XS_CONFIG (Reviews), the office card
  and the plan button. The office card is left out when S6 is on the page (it has its own).
*/

export function Trust({ withOffice }: { withOffice: boolean }) {
  const wall = C.reviews.length >= WALL_MIN;
  const rating = C.googleRating && C.googleReviewCount ? { score: C.googleRating, count: C.googleReviewCount } : null;
  const checked = <small className="xs-trust-checked">Checked {GOOGLE_RATING_CHECKED}</small>;
  const readAll = C.googleReviewsUrl && (
    <a className="xs-ulink" href={C.googleReviewsUrl} target="_blank" rel="noopener">
      Read them all on Google <span aria-hidden="true">→</span>
    </a>
  );

  return (
    <section className="xs-sec xs-trustsec" id="reviews" aria-labelledby="xsTrust">
      <div className="xs-wrap">
        <div className="xs-trust-head">
          <div>
            <span className="xs-eyebrow">WHY FOUNDERS TRUST US</span>
            <h2 id="xsTrust">Don&apos;t take our word for it.</h2>
            <p>Real Google reviews from founders we&apos;ve advised. Word for word.</p>
          </div>
          <div className="xs-trust-meta d-only">
            {rating && (
              <b className="xs-trust-score" data-google-rating>
                {rating.score}
              </b>
            )}
            <span className="xs-trust-meta-col">
              {rating && (
                <span className="xs-contents" data-google-rating>
                  <Stars label={`Rated ${rating.score} out of 5`} size={20} />
                  <span>from {rating.count} Google reviews</span>
                </span>
              )}
              {rating && checked}
              {readAll}
            </span>
            {wall && <WallToggle />}
          </div>
        </div>
        <div className="xs-trust-pill m-only">
          {rating && (
            <span className="xs-trust-rating" data-google-rating>
              <b>{rating.score}</b>
              <Stars label={`Rated ${rating.score} out of 5`} />
              <span>from {rating.count} Google reviews</span>
            </span>
          )}
          {rating && checked}
          {readAll}
          {wall && <WallToggle target="xs-pwall" />}
        </div>
      </div>

      <Reviews />

      <div className="xs-wrap">
        {withOffice && (
          <div className="xs-office-card">
            <div className="xs-oc-map d-only">
              <MapArt />
              <span className="xs-pulse" aria-hidden="true" />
            </div>
            <div className="xs-oc-visit">
              <span className="xs-eyebrow">VISIT US</span>
              <b>{OFFICE_LINE}</b>
              {C.officeHours && (
                <span className="xs-oc-line">
                  <Icon name="clock" size={15} className="m-only" />
                  {C.officeHours}
                  <span className="d-only"> · or by video from anywhere</span>
                </span>
              )}
              <a className="xs-ulink" href={C.mapsUrl} target="_blank" rel="noopener noreferrer">
                Get directions <span aria-hidden="true">→</span>
              </a>
            </div>
            <div className="xs-oc-call">
              <b className="d-only">Prefer to talk first?</b>
              <p>
                <strong className="m-only">Prefer to talk first? </strong>The first available advisor calls you in office hours.
              </p>
              <CallbackButton />
            </div>
          </div>
        )}
        <div className="xs-trust-cta">
          <XsCta id="trust_plan" location="trust">
            {PLAN_CTA}
          </XsCta>
          <span className="d-only">Join them. {CTA_NOTE}</span>
        </div>
      </div>
    </section>
  );
}
