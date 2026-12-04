"use client";

import { useSyncExternalStore } from "react";
import { TOPICS, WALL_MIN } from "@/content/xservicesx";
import { XS_CONFIG as C, type Review } from "@/content/xservicesx.config";
import { Stars } from "./ui";

/*
  The review cards of the Trust section. A client component that reads the reviews itself, so the page's HTML carries
  each review once (in the desktop rows or still list) and none in the page data. In the browser it adds the rest:
  the aria-hidden copy that makes each moving row loop, the phone row and the phone swipe row. Desktop: with 6 or more
  reviews a two-row wall that drifts (row 1 left, row 2 right; CSS transform only), paused on hover, on focus and with
  the button; with fewer, a still row of equal columns showing each review in full. Reduced motion: no movement, the
  rows scroll by hand. Phones and tablets: one flowing row, or the swipe row with reduced motion or few reviews.
*/
const noSubscribe = () => () => {};

/** An upright, rounded opening quote mark for the desktop still cards. */
const QuoteMark = () => (
  <svg className="xs-rmark" width="36" height="28" viewBox="0 0 36 28" aria-hidden="true" focusable="false">
    {[0, 19].map((x) => (
      <g key={x} transform={`translate(${x} 0)`}>
        <circle cx="8.5" cy="19.5" r="7.5" />
        <path d="M2.2 19.5C2.2 10.5 6.5 4.2 14 1.6" fill="none" strokeWidth="4.2" strokeLinecap="round" />
      </g>
    ))}
  </svg>
);

/** A review card. wall: the cream card in the moving wall (3 lines on screen); still: full text, large quote. */
function Card({ r, kind, copy, featured }: { r: Review; kind: "wall" | "still" | "swipe"; copy?: boolean; featured?: boolean }) {
  const stars = r.stars === 5 && <Stars label={copy ? undefined : "5 out of 5 stars"} size={kind === "still" ? 16 : 14} />;
  const tag = r.topic && <span className="xs-rtag">{TOPICS[r.topic].short}</span>;
  return (
    <article className={`xs-rcard is-${kind}${featured ? " is-featured" : ""}`} tabIndex={copy ? -1 : 0} aria-label={copy ? undefined : `Google review from ${r.firstNameInitial}`}>
      {kind === "still" ? (
        <div className="xs-rcard-top">
          <QuoteMark />
          <span className="xs-rcard-tags">
            {tag}
            {stars}
          </span>
        </div>
      ) : (
        <div className="xs-rcard-top">
          {stars || <span />}
          {tag}
        </div>
      )}
      {/* The whole review stays in the page; the wall and phone cards only clamp it on screen. */}
      <p className="xs-rtext" data-review-quote>
        {kind === "still" ? r.text : <>&ldquo;{r.text}&rdquo;</>}
      </p>
      <div className="xs-rby">
        <span className="xs-rinitial" aria-hidden="true">
          {r.firstNameInitial.charAt(0)}
        </span>
        <b>{r.firstNameInitial}</b>
        <small>· Google review</small>
      </div>
    </article>
  );
}

/** A moving row. loop: the browser has added the aria-hidden copy, so the row may move (CSS holds it still until then). */
function Row({ list, dir, loop }: { list: Review[]; dir: "left" | "right"; loop: boolean }) {
  return (
    <div className={`xs-wall-row is-${dir}`}>
      <div className={`xs-wall-track${loop ? " is-loop" : ""}`}>
        {list.map((r, i) => (
          <Card key={`a${i}`} r={r} kind="wall" />
        ))}
        {loop && (
          <div className="xs-wall-copy" aria-hidden="true">
            {list.map((r, i) => (
              <Card key={`b${i}`} r={r} kind="wall" copy />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function Reviews() {
  // false in the server HTML and while hydrating, true in the browser after that.
  const browser = useSyncExternalStore(noSubscribe, () => true, () => false);
  const reviews = C.reviews;
  if (!reviews.length) return null;
  const wall = reviews.length >= WALL_MIN;
  return (
    <>
      {wall ? (
        <div className="xs-wall d-only" id="xs-wall" role="region" aria-label="Client reviews">
          <Row list={reviews.filter((_, i) => i % 2 === 0)} dir="left" loop={browser} />
          <Row list={reviews.filter((_, i) => i % 2 === 1)} dir="right" loop={browser} />
        </div>
      ) : (
        <div className="xs-wrap d-only">
          <div className={`xs-still${reviews.length === 2 ? " is-two" : ""}`}>
            {reviews.map((r, i) => (
              <Card key={i} r={r} kind="still" featured={i === 0} />
            ))}
          </div>
        </div>
      )}
      {/* Phones and tablets (browser only): with 6 or more reviews, one row that flows (paused by touch or the button);
          with reduced motion, or fewer reviews, the swipe row below instead. */}
      {wall && (
        <div className="xs-pwall m-only" id="xs-pwall" role="region" aria-label="Client reviews">
          {browser && <Row list={reviews} dir="left" loop />}
        </div>
      )}
      {browser && (
        <div className={`xs-wrap m-only${wall ? " xs-swipe-alt" : ""}`}>
          <div className="xs-swipe">
            {reviews.map((r, i) => (
              <Card key={i} r={r} kind="swipe" featured={i === 0} />
            ))}
          </div>
          {reviews.length > 1 && (
            <p className="xs-swipe-hint">
              Swipe for more reviews <span aria-hidden="true">→</span>
            </p>
          )}
        </div>
      )}
    </>
  );
}
