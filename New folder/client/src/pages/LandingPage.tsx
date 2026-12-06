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
import { usePageTitle } from "../hooks/usePageTitle";
import { dailyShuffle } from "../lib/swatch";
import {
  EASE as GSAP_EASE,
  MOTION_OK,
  ScrollTrigger,
  gsap,
  useGSAP,
} from "../lib/anim";

/**
 * Landing flow
 *
 *  intro     Full-screen, blurred video playing behind a centred circular menu. Nothing else is shown.
 *  entering  The visitor tapped the centre: the menu fades away, the video un-blurs and shrinks into its
 *            normal place on the page, and the rest of the content rises in.
 *  entered   The ordinary landing page.
 *
 * Choosing any other node in the circular menu simply goes to that page.
 * A page reload shows the intro again; coming back to "/" during the same visit skips it.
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

let introSeen = false;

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
  onNavigate,
}: {
  leaving: boolean;
  onEnter: () => void;
  onNavigate: () => void;
}) {
  return (
    <div
      data-anim="intro-ring"
      className="fixed inset-0 z-[46] flex flex-col items-center justify-center gap-8"
      // Fades out quickly so it is gone before the shrinking video reaches the page.
      style={{
        opacity: leaving ? 0 : 1,
        transition: "opacity 240ms ease",
        pointerEvents: leaving ? "none" : "auto",
      }}
    >
      <nav
        aria-label="Atelier"
        className="relative size-[min(82vw,380px)] rounded-full border border-white/25 lg:size-[440px]"
      >
        {NODES.map((node) => (
          <Link
            key={node.key}
            to={node.to}
            onClick={onNavigate}
            data-anim="node"
            style={{ left: `${node.left}%`, top: `${node.top}%` }}
            className="absolute w-max min-w-16 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full px-1 py-1.5 text-center font-sans text-[11px] tracking-[0.05em] text-bg/90 transition-colors hover:text-gold-light focus-visible:outline-gold-light lg:text-[13px]"
          >
            {node.label}
          </Link>
        ))}

        <button
          type="button"
          onClick={onEnter}
          aria-label="Enter Aradam"
          data-anim="intro-enter"
          className="absolute inset-[17%] flex flex-col items-center justify-center rounded-full border border-gold-light/30 bg-ink/60 text-bg backdrop-blur-sm transition-colors hover:bg-ink/75 focus-visible:outline-gold-light"
        >
          <span className="font-sans text-[17px] italic tracking-[0.1em] lg:text-[22px]">
            ARADAM
          </span>
          <span className="mt-1 text-[8px] tracking-[0.2em] text-gold-light lg:text-[10px]">
            ENTER
          </span>
        </button>
      </nav>
      <p className="text-[10px] uppercase tracking-[0.16em] text-bg/70">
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
    introSeen ? "entered" : "intro",
  );
  const [target, setTarget] = useState<Target | null>(null);
  const [reduceMotion] = useState(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const slotRef = useRef<HTMLElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  // Wait until the intro has finished and the product data has arrived.
  const ready = phase === "entered" && pieces.data !== undefined;

  useGSAP(
    () => {
      if (!ready) return;
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        gsap.from('[data-anim="reveal"]', {
          opacity: 0,
          y: 20,
          duration: 0.7,
          ease: GSAP_EASE,
        });

        const items = gsap.utils.toArray<HTMLElement>(
          '[data-anim="stagger"] > li',
        );
        gsap.set(items, { opacity: 0, y: -30 });
        ScrollTrigger.batch(items, {
          start: "top 92%",
          once: true,
          onEnter: (batch) =>
            gsap.to(batch, {
              opacity: 1,
              y: 0,
              duration: 0.6,
              ease: GSAP_EASE,
              stagger: 0.08,
              overwrite: true,
            }),
        });
      });
      return () => mm.revert();
    },
    { scope: rootRef, dependencies: [ready], revertOnUpdate: true },
  );

  // While the intro is up: hide the topbar (CSS in aradam.css), freeze scrolling, start at the top.
  useLayoutEffect(() => {
    if (phase !== "intro") return;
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
        introSeen = true;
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
    <div ref={rootRef} className="pt-1 lg:pt-4">
      {/* The video's normal place on the page. It stays in the layout during the intro so nothing below jumps. */}
      <section
        ref={slotRef}
        data-anim="hero"
        className="relative h-[260px] rounded-md sm:h-[360px] lg:h-[560px] lg:rounded-xl"
      >
        <div
          data-anim="hero-stage"
          data-phase={phase}
          style={stageStyle}
          className="overflow-hidden bg-ink"
        >
          {l?.heroVideoUrl ? (
            <video
              src={l.heroVideoUrl}
              poster={l.heroPosterUrl ?? undefined}
              autoPlay
              muted
              loop
              playsInline
              aria-hidden="true"
              className="size-full object-cover"
              style={videoStyle}
            />
          ) : (
            <div
              className="swatch sw-video size-full"
              aria-hidden="true"
              style={videoStyle}
            />
          )}

          {/* Darkens the blurred video so the circular menu reads clearly. */}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-ink/40"
            style={fade(intro)}
          />

          <div
            className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink/75 via-ink/20 to-transparent p-5 text-bg lg:p-10"
            style={fade(!intro, 450)}
          >
            <h1
              data-anim="reveal"
              className="text-[clamp(28px,5vw,56px)] leading-[1.05]"
            >
              {l?.headline ?? "Aradam"}
            </h1>
            {l?.subheadline ? (
              <p
                data-anim="reveal"
                className="mt-2 max-w-[520px] text-[13px] text-bg/80 lg:text-[15px]"
              >
                {l.subheadline}
              </p>
            ) : null}
          </div>
        </div>
      </section>

      {phase !== "entered" ? (
        <IntroRing
          leaving={phase === "entering"}
          onEnter={enter}
          onNavigate={() => (introSeen = true)}
        />
      ) : null}

      {/* Everything else rises in once the visitor has entered. */}
      <div
        inert={intro}
        data-anim="landing-content"
        style={{
          opacity: intro ? 0 : 1,
          transform: intro ? "translateY(32px)" : "translateY(0)",
          transition: reduceMotion
            ? "none"
            : `opacity 700ms ease ${intro ? 0 : 500}ms, transform 800ms ${EASE} ${intro ? 0 : 500}ms`,
        }}
      >
        <div className="mt-3 flex flex-wrap items-end justify-between gap-3 lg:mt-5">
          <div>
            <p className="tag">
              {featured.data?.collection
                ? featured.data.collection.title
                : "Current runway film"}
            </p>
            <p className="mt-1 text-[13px] text-ink-soft">
              The house's rotating shop window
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

        <div className="divider lg:my-10" />
        <p className="mb-3 text-[10px] uppercase tracking-[0.08em] text-ink-faint">
          Peices across Aradam...
        </p>
        <ul
          data-anim="stagger"
          className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 lg:gap-6"
        >
          {stream.map((p) => (
            <li key={p.id}>
              <ProductCard
                slug={p.slug}
                title={p.title}
                priceNgn={p.priceNgn}
                imageUrl={p.imageUrls[0]}
                status={p.status}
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
          <Link to="/pieces" className="btn btn-outline btn-sm">
            See all singles
          </Link>
        </div>
      </div>
    </div>
  );
}
