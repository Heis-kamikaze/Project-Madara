import { useReducedMotion } from "../../hooks/useReducedMotion";
import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { NAV_ENTRIES, isNavActive } from "./navItems";
import SwanMark from "../ui/SwanMark";

/**
 * Eight navigation nodes arranged around the radial menu.
 *
 * The horizontal centre is shifted right (54%) to give the navigation labels
 * more room within the expanded shape. The centre branding uses the same
 * centre so everything stays concentric.
 */
const CENTRE_X = 54;
const NODES = NAV_ENTRIES.map((entry, index) => {
  const angle = ((-90 + index * 45) * Math.PI) / 180;
  return {
    ...entry,
    left: CENTRE_X + 34 * Math.cos(angle),
    top: 50 + 36 * Math.sin(angle),
  };
});

const MENU_SIZE = "min(78vw, 300px, calc(100dvh - 18px))";
const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";

/** Design tokens (see styles/aradam.css), used inline because these values animate. */
const COLOR = {
  ink: "var(--color-ink)",
  onDark: "var(--color-on-dark)",
  darkSurface: "var(--color-dark-surface)",
  line: "var(--color-line)",
  closedFill: "var(--color-surface)", // same fill as the other round buttons in the topbar
};

/**
 * The hamburger that morphs into the radial menu. Small screens only.
 *
 * NOTE: the open menu is `position: fixed`. Keep it inside an ancestor that has no
 * transform / filter / backdrop-filter (e.g. do not put `backdrop-blur` on the header),
 * otherwise "fixed" stops meaning "relative to the screen" and the menu is clipped.
 */
export default function RadialMenu() {
  const [isOpen, setIsOpen] = useState(false);
  const { pathname, search } = useLocation();
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (!isOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setIsOpen(false);
    }
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  const closeMenu = () => setIsOpen(false);
  const none = "none";

  const lineStyle = (open: boolean, transform: string, extra: object = {}) => ({
    transform,
    backgroundColor: open ? COLOR.onDark : COLOR.ink,
    transition: reduceMotion
      ? none
      : "transform 300ms ease, background-color 300ms ease, opacity 200ms ease",
    ...extra,
  });

  return (
    <>
      {/* Background dimming */}
      <div
        aria-hidden="true"
        onClick={closeMenu}
        data-anim="radial-backdrop"
        className={`fixed inset-0 z-[50] bg-scrim/45 backdrop-blur-[1px] transition-opacity duration-500 motion-reduce:transition-none ${
          isOpen
            ? "pointer-events-auto opacity-100"
            : "pointer-events-none opacity-0"
        }`}
      />

      {/*
        MORPHING MENU CONTAINER
        Fixed top-left anchor. Width grows rightward, height grows downward. No positional translation.
      */}
      <div
        role={isOpen ? "dialog" : undefined}
        aria-modal={isOpen || undefined}
        aria-label="Main navigation"
        data-anim="radial-menu"
        data-open={isOpen}
        className="fixed left-[18px] top-[9px] z-[60] overflow-hidden border lg:hidden"
        style={{
          width: isOpen ? MENU_SIZE : "54px",
          height: isOpen ? MENU_SIZE : "36px",
          // Top-left keeps a small radius; the other corners round into the circle.
          borderRadius: isOpen ? "15px 50% 50% 50%" : "19px",
          backgroundColor: isOpen ? COLOR.darkSurface : COLOR.closedFill,
          borderColor: isOpen ? "transparent" : COLOR.line,
          transition: reduceMotion
            ? none
            : [
                `width 650ms ${EASE}`,
                `height 650ms ${EASE}`,
                `border-radius 650ms ${EASE}`,
                "background-color 350ms ease",
                "border-color 350ms ease",
              ].join(", "),
        }}
      >
        {/* Hamburger / Close button */}
        <button
          type="button"
          aria-label={isOpen ? "Close menu" : "Open menu"}
          aria-expanded={isOpen}
          aria-controls="radial-navigation"
          onClick={() => setIsOpen((previous) => !previous)}
          className={`absolute z-30 flex items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 ${
            isOpen
              ? "focus-visible:ring-gold-light"
              : "focus-visible:ring-gold-bright"
          }`}
          style={{
            left: isOpen ? "8px" : "0px",
            top: isOpen ? "4px" : "0px",
            width: isOpen ? "42px" : "52px",
            height: isOpen ? "38px" : "34px",
            transition: reduceMotion
              ? none
              : [
                  `left 50ms ${EASE}`,
                  `top 50ms ${EASE}`,
                  `width 50ms ${EASE}`,
                  `height 50ms ${EASE}`,
                ].join(", "),
          }}
        >
          <span className="relative h-[18px] w-[20px]">
            {/* Top line */}
            <span
              className="absolute left-0 top-1/2 h-[1.5px] w-full rounded-full"
              style={lineStyle(
                isOpen,
                isOpen
                  ? "translateY(-50%) rotate(45deg)"
                  : "translateY(calc(-50% - 6px))",
              )}
            />

            {/* Middle line */}
            <span
              className="absolute left-0 top-1/2 h-[1.5px] w-full rounded-full"
              style={lineStyle(
                isOpen,
                isOpen
                  ? "translateY(-50%) scaleX(0)"
                  : "translateY(-50%) scaleX(1)",
                { opacity: isOpen ? 0 : 1 },
              )}
            />

            {/* Bottom line */}
            <span
              className="absolute left-0 top-1/2 h-[1.5px] w-full rounded-full"
              style={lineStyle(
                isOpen,
                isOpen
                  ? "translateY(-50%) rotate(-45deg)"
                  : "translateY(calc(-50% + 6px))",
              )}
            />
          </span>
        </button>

        {/* Radial navigation */}
        <nav
          id="radial-navigation"
          aria-label="Atelier navigation"
          aria-hidden={!isOpen}
          className="absolute inset-0"
        >
          {NODES.map((node, index) => {
            const delay = 650 + index * 24;
            const active = isNavActive(node, pathname, search);

            return (
              <Link
                key={node.key}
                to={node.to}
                tabIndex={isOpen ? 0 : -1}
                onClick={closeMenu}
                aria-current={active ? "page" : undefined}
                data-anim="node"
                style={{
                  left: `${node.left}%`,
                  top: `${node.top}%`,
                  opacity: isOpen ? 1 : 0,
                  transform: isOpen
                    ? "translate(-50%, -50%) scale(1)"
                    : "translate(-50%, calc(-50% + 7px)) scale(0.9)",
                  transition: reduceMotion
                    ? none
                    : isOpen
                      ? `opacity 180ms ease ${delay}ms, transform 180ms ${EASE} ${delay}ms`
                      : "opacity 100ms ease, transform 100ms ease",
                  pointerEvents: isOpen ? "auto" : "none",
                }}
                className={`absolute w-max min-w-[64px] whitespace-nowrap rounded-full px-1 py-1.5 text-center font-sans text-[10px] tracking-[0.05em] transition-colors hover:text-gold-light focus-visible:outline-gold-light ${
                  active
                    ? "font-semibold text-gold-light underline decoration-gold-light/60 decoration-1 underline-offset-4"
                    : "text-on-dark/90"
                }`}
              >
                {node.label}
              </Link>
            );
          })}

          {/* Centre branding (concentric with the ring) */}
          <Link
            to="/"
            tabIndex={isOpen ? 0 : -1}
            onClick={closeMenu}
            data-anim="node"
            aria-label="Aradam home"
            className="absolute flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full focus-visible:outline-gold-light"
            style={{
              left: `${CENTRE_X}%`,
              top: "50%",
              opacity: isOpen ? 1 : 0,
              transition: reduceMotion
                ? none
                : isOpen
                  ? "opacity 200ms ease 650ms"
                  : "opacity 100ms ease",
              pointerEvents: isOpen ? "auto" : "none",
            }}
          >
            <SwanMark onDarkSurface forceWhite className="size-[clamp(48px,17vw,68px)]" />
          </Link>
        </nav>
      </div>
    </>
  );
}
