import { useReducedMotion } from '../hooks/useReducedMotion'
import HeroBackgroundVideo from '../components/ui/HeroBackgroundVideo'
import { hasSeenIntroToday, markIntroShown } from '../lib/dailyIntro'
import Loading, { SkeletonBlock } from '../components/ui/Loading'
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { Link } from "react-router-dom";
import { useCollection } from "../api/collections";
import { useProducts } from "../api/products";
import { useLanding } from "../api/site";
import { NAV_ENTRIES } from "../components/layout/navItems";
import ErrorMessage from "../components/ui/ErrorMessage";
import ProductCard from "../components/ui/ProductCard";
import SwanMark from "../components/ui/SwanMark";
import { usePageTitle } from "../hooks/usePageTitle";
import { dailyShuffle } from "../lib/swatch";
import { usePageMotion } from "../lib/usePageMotion";

/**
 * Landing flow
 *
 *  intro     Full-screen, blurred video playing behind a centred circular menu. Nothing else is shown.
 *  entering  The visitor tapped the centre: the menu fades away, the video un-blurs and shrinks into its
 *            normal place on the page, and the rest of the content rises in.
 *  entered   The ordinary landing page.
 *
 * Choosing any other node in the circular menu simply goes to that page.
 * The ring appears on the first landing-page visit of each browser-local calendar day.
 */
type Phase = "intro" | "entering" | "entered";

interface Target {
  top: number;
  left: number;
  width: number;
  height: number;
  radius: string;
}

const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
const MORPH_MS = 900;

const NODES = NAV_ENTRIES.map((entry, index) => {
  const angle = ((-90 + index * 45) * Math.PI) / 180;
  return {
    ...entry,
    left: 50 + 46 * Math.cos(angle),
    top: 50 + 46 * Math.sin(angle),
  };
});

function IntroRing({
  leaving,
  onEnter,
  reduceMotion,
}: {
  leaving: boolean;
  onEnter: () => void;
  reduceMotion: boolean;
}) {
  return (
    <div
      data-anim="intro-ring"
      className="fixed inset-0 z-[46] flex flex-col items-center justify-center gap-8"
      inert={leaving}
      // Fades out quickly so it is gone before the shrinking video reaches the page.
      style={{
        opacity: leaving ? 0 : 1,
        transition: reduceMotion ? "none" : "opacity 240ms ease",
        pointerEvents: "none",
      }}
    >
      <nav
        aria-label="Atelier"
        style={{ pointerEvents: leaving ? "none" : "auto" }}
        className="relative size-[min(82vw,380px)] rounded-full border border-white/25 lg:size-[440px]"
      >
        {NODES.map((node) => (
          <Link
            key={node.key}
            to={node.to}
            data-anim="node"
            style={{ left: `${node.left}%`, top: `${node.top}%` }}
            className="absolute w-max min-w-16 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full px-1 py-1.5 text-center font-sans text-[11px] tracking-[0.09em] text-on-dark/90 transition-all ease-in-out hover:text-gold-light focus-visible:outline-gold-light lg:text-[13px]"
          >
            {node.label}
          </Link>
        ))}

        <button
          type="button"
          onClick={onEnter}
          aria-label="Enter Aradam"
          data-anim="intro-enter"
          className="absolute inset-[17%] flex flex-col items-center justify-center rounded-full border border-gold-light/30 bg-dark-surface/60 text-on-dark backdrop-blur-sm transition-colors hover:bg-dark-surface/75 focus-visible:outline-gold-light"
        >
          <SwanMark onDarkSurface className="size-[clamp(64px,23vw,112px)] lg:size-[132px]" />
          <span className="mt-1 text-[8px] tracking-[0.2em] text-gold-light lg:text-[10px]">
            ENTER
          </span>
        </button>
      </nav>
      <p className="text-[10px] uppercase tracking-[0.16em] text-on-dark/70">
        Tap the centre to enter
      </p>
    </div>
  );
}

export default function LandingPage() {
  usePageTitle("");
  const landing = useLanding();
  const featured = useCollection(
    landing.data?.featuredCollectionId ?? undefined,
  );
  const pieces = useProducts({ limit: 24, sort: "release", order: "desc" });
  const stream = useMemo(
    () => dailyShuffle(pieces.data ?? []).slice(0, 12),
    [pieces.data],
  );
  const l = landing.data;

  const [phase, setPhase] = useState<Phase>(() =>
    hasSeenIntroToday() ? "entered" : "intro",
  );
  const [target, setTarget] = useState<Target | null>(null);
  const reduceMotion = useReducedMotion();
  const slotRef = useRef<HTMLElement>(null);
  const rootRef = usePageMotion<HTMLDivElement>({
    revealKey: phase === "entered" && !landing.isLoading ? `hero:${!!l?.subheadline}` : false,
    listKey: phase === "entered" && pieces.data ? JSON.stringify(stream.map((piece) => piece.id)) : false,
    scroll: true,
    hero: "landing",
  });

  // While the intro is up: hide the topbar (CSS in aradam.css), freeze scrolling, start at the top.
  useLayoutEffect(() => {
    if (phase !== "intro") return;
    markIntroShown();
    const root = document.documentElement;
    root.dataset.intro = "true";
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.scrollTo(0, 0);
    return () => {
      delete root.dataset.intro;
      document.body.style.overflow = previousOverflow;
    };
  }, [phase]);

  // When the shrink finishes, hand the video over to normal page layout (same box, so nothing jumps).
  useEffect(() => {
    if (phase !== "entering") return;
    const timer = setTimeout(
      () => {
        setPhase("entered");
      },
      reduceMotion ? 0 : MORPH_MS + 60,
    );
    return () => clearTimeout(timer);
  }, [phase, reduceMotion]);

  function enter() {
    const slot = slotRef.current;
    if (!slot) return;
    // FLIP: measure where the video belongs on the normal page, then animate the full-screen video to that box.
    const box = slot.getBoundingClientRect();
    setTarget({
      top: box.top,
      left: box.left,
      width: box.width,
      height: box.height,
      radius: getComputedStyle(slot).borderTopLeftRadius,
    });
    setPhase("entering");
  }

  const intro = phase === "intro";
  const morph = (props: string[]) =>
    reduceMotion
      ? "none"
      : props.map((p) => `${p} ${MORPH_MS}ms ${EASE}`).join(", ");

  const stageStyle: CSSProperties =
    phase === "entered"
      ? { position: "absolute", inset: 0 }
      : intro || !target
        ? {
            position: "fixed",
            top: 0,
            left: 0,
            width: "100%",
            height: "100dvh",
            borderRadius: 0,
            zIndex: 45,
          }
        : {
            position: "fixed",
            top: target.top,
            left: target.left,
            width: target.width,
            height: target.height,
            borderRadius: target.radius,
            zIndex: 45,
            transition: morph([
              "top",
              "left",
              "width",
              "height",
              "border-radius",
            ]),
          };

  const videoStyle: CSSProperties = {
    filter: intro ? "blur(18px)" : "blur(0px)",
    transform: intro ? "scale(1.12)" : "scale(1)",
    transition: morph(["filter", "transform"]),
  };

  const fade = (visible: boolean, delay = 0): CSSProperties => ({
    opacity: visible ? 1 : 0,
    transition: reduceMotion
      ? "none"
      : `opacity 700ms ease ${visible ? delay : 0}ms`,
  });

  return (
    <div ref={rootRef} className="atelier-landing pt-1 lg:pt-4">
      {/* The video's normal place on the page. It stays in the layout during the intro so nothing below jumps. */}
      <section
        ref={slotRef}
        data-anim="hero"
        className="atelier-hero relative min-h-[420px] h-[min(75dvh,680px)] rounded-[2px]"
      >
        <div
          data-anim="hero-stage"
          data-phase={phase}
          style={stageStyle}
          className="overflow-hidden bg-dark-surface"
        >
          {l?.heroVideoUrl ? (
            <HeroBackgroundVideo
              src={l.heroVideoUrl}
              poster={l.heroPosterUrl ?? undefined}
              key={`${l.heroVideoUrl}:${reduceMotion ? "still" : "motion"}`}
              autoPlay={!reduceMotion}
              showControl={phase !== "entering"}
              style={videoStyle}
            />
          ) : (
            <div
              className="size-full bg-[radial-gradient(ellipse_at_top_right,#65533d,#211c17_65%)]"
              aria-hidden="true"
              style={videoStyle}
            />
          )}

          {/* Darkens the blurred video so the circular menu reads clearly. */}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-dark-surface/40"
            style={fade(intro)}
          />

          <div
            className="on-dark absolute inset-x-0 bottom-0 bg-gradient-to-t from-dark-surface/90 via-dark-surface/55 to-transparent p-6 pt-24 text-on-dark lg:p-14 lg:pt-32"
            style={fade(!intro, 450)}
            inert={phase !== "entered"}
          >
            <p className="atelier-hero-kicker">The house of Aradam</p>
            <h1
              data-anim="reveal"
              className="atelier-hero-title font-serif text-[clamp(40px,7vw,92px)] leading-[0.98]"
            >
              {landing.isLoading ? <><span className="sr-only" role="status">Loading headline</span><SkeletonBlock className="h-[1em] w-40 max-w-full sm:w-64" /></> : l?.headline ?? "Aradam"}
            </h1>
            {l?.subheadline ? (
              <p
                data-anim="reveal"
                className="mt-3 max-w-[520px] text-[14px] leading-relaxed text-on-dark/90 lg:text-[16px]"
              >
                {l.subheadline}
              </p>
            ) : null}
            <div className="house-hero-actions">
              <Link to={featured.data?.collection ? `/collections/${featured.data.collection.slug}` : '/collections'}>Explore collections ↗</Link>
              <Link to="/world">Discover our world ↗</Link>
            </div>
          </div>
        </div>
      </section>

      {phase !== "entered" ? (
        <IntroRing
          reduceMotion={reduceMotion}
          leaving={phase === "entering"}
          onEnter={enter}
        />
      ) : null}

      {/* Everything else rises in once the visitor has entered. */}
      <div
        inert={phase !== "entered"}
        data-anim="landing-content"
        style={{
          opacity: intro ? 0 : 1,
          transform: intro ? "translateY(32px)" : "translateY(0)",
          transition: reduceMotion
            ? "none"
            : `opacity 700ms ease ${intro ? 0 : 500}ms, transform 800ms ${EASE} ${intro ? 0 : 500}ms`,
        }}
      >
        <div className="atelier-feature-caption mt-5 flex flex-wrap items-center justify-between gap-4 lg:mt-7">
          <div>
            <p className="tag">
              {featured.isLoading ? <><span className="sr-only" role="status">Loading featured collection</span><SkeletonBlock className="h-3 w-32" /></> : featured.data?.collection
                ? featured.data.collection.title
                : "Current runway film"}
            </p>
            <p className="mt-1 text-[13px] text-ink-soft">
              The house’s rotating shop window
            </p>
          </div>
          {featured.data?.collection ? (
            <Link
              to={`/collections/${featured.data.collection.slug}`}
              className="btn btn-outline btn-sm"
            >
              Explore the collection
            </Link>
          ) : null}
        </div>
        <ErrorMessage error={landing.error} />

        <div className="divider lg:my-12" />
        <div className="atelier-section-heading"><p className="eyebrow">The house selection</p><h2>Discover the pieces</h2></div>
        {pieces.isLoading ? <Loading variant="cards" label="Loading pieces" /> : null}
        <ErrorMessage error={pieces.error} />
        <ul
          data-anim="stagger"
          className="atelier-gallery-grid grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 lg:grid-cols-4 lg:gap-x-7 lg:gap-y-12"
        >
          {stream.map((p) => (
            <li key={p.id}>
              <ProductCard
                slug={p.slug}
                title={p.title}
                priceNgn={p.priceNgn}
                imageUrl={p.imageUrls[0]}
                status={p.collection?.status === 'archived' ? 'archived' : p.status}
              />
            </li>
          ))}
        </ul>
        {pieces.data && pieces.data.length === 0 ? (
          <p className="text-[13px] text-ink-faint">
            New pieces are on their way.
          </p>
        ) : null}
        <div className="mt-8 text-center">
          <Link to="/pieces" className="btn btn-outline">
            View all pieces
          </Link>
        </div>
      </div>
    </div>
  );
}
