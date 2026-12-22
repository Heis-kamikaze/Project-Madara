import { Link, useLocation, useMatches, useNavigate } from "react-router-dom";
import { useRef, useState } from "react";
import { EASE, MOTION_OK, ScrollTrigger, gsap, useGSAP } from "../../lib/anim";
import { useUnreadCount } from "../../api/inbox";
import { useAuth } from "../../auth/useAuth";
import { useCart } from "../../cart/useCart";
import { useHelp } from "../../help/useHelp";
import { IconBack, IconBag, IconMail, IconSearch, IconUser } from "../icons";
import IconButton from "../ui/IconButton";
import SwanMark from "../ui/SwanMark";
import { NAV_ENTRIES_L, isNavActiveL } from "./navItemsLarge";
import type { PageHandle } from "./pageMeta";
import HouseMenu from "./HouseMenu";
import SearchBox from "./SearchBox";
import SearchOverlay from "./SearchOverlay";

// 1. Update the shared constants at the top of Topbar.tsx
const titleClass =
  "font-sans text-[12px] font-medium uppercase tracking-[0.16em]";
const navLink =
  "atelier-nav-link text-[11px] font-medium tracking-[0.09em] transition-colors hover:text-gold";

/**
 * The one topbar for the whole app. It reads the current route's `handle` (see pageMeta.ts):
 *
 *  Large screens (lg+)   wordmark · full navbar · search · help/bag/inbox/account
 *  Small, main page      radial-menu button · page title · search icon
 *  Small, sub-page       back arrow · sub-page title
 *
 * The header deliberately has NO backdrop-filter: the radial menu inside it is `position: fixed`, and a
 * backdrop-filter would turn the header into its containing block and clip the menu.
 */
export default function Topbar() {
  const matches = useMatches();
  const location = useLocation();
  const navigate = useNavigate();
  const { status, isStaff } = useAuth();
  const signedIn = status === "signedIn";
  const { count } = useCart();
  const { open: openHelp } = useHelp();
  const { data: unread } = useUnreadCount(signedIn);
  const [searchOpen, setSearchOpen] = useState(false);

  const handle = [...matches]
    .reverse()
    .map((m) => m.handle as PageHandle | undefined)
    .find((h) => h?.title);
  const title = handle?.title ?? "";
  const isSub = handle?.kind === "sub";
  const isHome = !!handle?.home;
  const adminActive = location.pathname.startsWith("/admin");

  function goBack() {
    // `default` = the first page of this visit, so there is nothing to go back to inside the app.
    if (location.key !== "default") navigate(-1);
    else navigate(handle?.back ?? "/");
  }

  const unreadCount = unread?.unread ?? 0;

  const headerRef = useRef<HTMLElement>(null);
  useGSAP(
    () => {
      const header = headerRef.current;
      if (!header) return;
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, (context) => {
        let hidden = false;
        let last = window.scrollY;
        const locked = () =>
          searchOpen ||
          !!header.querySelector(
            '[data-anim="radial-menu"][data-open="true"]',
          ) ||
          !!header.querySelector('[data-anim="search-results"]') ||
          header.contains(document.activeElement) ||
          document.documentElement.dataset.intro === "true";
        const showNow = () => {
          hidden = false;
          // A transformed header becomes the containing block for the fixed radial menu.
          // Clear the transform before a menu opens or a keyboard user focuses the header.
          gsap.killTweensOf(header);
          context.add(() => gsap.set(header, { clearProps: "transform" }));
        };
        const move = (hide: boolean) => {
          if (hide === hidden) return;
          hidden = hide;
          context.add(() =>
            gsap.to(header, {
              yPercent: hide ? -100 : 0,
              duration: 0.32,
              ease: EASE,
              overwrite: true,
              onComplete: () => {
                if (!hidden)
                  context.add(() =>
                    gsap.set(header, { clearProps: "transform" }),
                  );
              },
            }),
          );
        };
        const trigger = ScrollTrigger.create({
          start: 0,
          end: "max",
          onUpdate: (self) => {
            const current = self.scroll();
            if (locked()) {
              if (hidden || header.style.transform) showNow();
              last = current;
              return;
            }
            if (current <= 8) {
              move(false);
              last = current;
              return;
            }
            if (Math.abs(current - last) < 10) return;
            move(current > last && current > header.offsetHeight + 12);
            last = current;
          },
        });
        const observer = new MutationObserver(() => {
          if (locked()) showNow();
        });
        observer.observe(header, {
          subtree: true,
          childList: true,
          attributes: true,
          attributeFilter: ["data-open"],
        });
        header.addEventListener("focusin", showNow);
        header.addEventListener("pointerdown", showNow);
        return () => {
          trigger.kill();
          observer.disconnect();
          header.removeEventListener("focusin", showNow);
          header.removeEventListener("pointerdown", showNow);
        };
      });
      return () => mm.revert();
    },
    {
      scope: headerRef,
      dependencies: [location.pathname, location.search, searchOpen],
      revertOnUpdate: true,
    },
  );

  return (
    <>
      <header
        ref={headerRef}
        className="aradam-topbar sticky top-0 z-40"
        data-anim="topbar"
      >
        {/* Progressive backdrop blur */}
        <div className="topbar-blur" aria-hidden="true">
          <div className="topbar-blur-layer" />
          <div className="topbar-blur-layer" />
          <div className="topbar-blur-layer" />
          <div className="topbar-blur-layer" />
          <div className="topbar-blur-layer" />
        </div>

        {/* Existing small and large screen navigation */}
        {/* ── Small screens ───────────────────────────── */}
        <div className="relative z-10 grid h-14 grid-cols-[60px_minmax(0,1fr)_auto] sm:grid-cols-[1fr_auto_1fr] items-center gap-2 px-[18px] lg:hidden">
          {/* Left: radial menu (main pages) or back arrow (sub-pages) */}
          <div className="flex items-center justify-start">
            {isSub ? (
              <IconButton label="Back" onClick={goBack}>
                <IconBack />
              </IconButton>
            ) : (
              <HouseMenu />
            )}
          </div>

          {/* Centre: page title */}
          <p
            data-page-title
            className={
              isHome
                ? "flex items-center justify-center"
                : `${titleClass} truncate text-center`
            }
          >
            {isHome ? <SwanMark alt="Aradam" className="size-8" /> : title}
          </p>

          {/* Right: help, search, bag */}
          <div className="flex shrink-0 items-center justify-end gap-0.5">
            <button
              type="button"
              onClick={() => openHelp()}
              className="px-1 text-[12px] text-ink-soft transition-colors hover:text-gold"
            >
              Help
            </button>

            {!isSub && (
              <IconButton label="Search" onClick={() => setSearchOpen(true)}>
                <IconSearch />
              </IconButton>
            )}

            <Link
              to="/cart"
              aria-label={`Bag${count > 0 ? `, ${count} items` : ""}`}
              className="atelier-icon-button relative flex size-[34px] shrink-0 items-center justify-center rounded-full border border-line bg-transparent hover:bg-bg-alt"
            >
              <IconBag />
              {count > 0 ? (
                <span className="absolute -right-1 -top-1 flex size-4 items-center justify-center rounded-full bg-ink text-[9px] font-semibold text-bg">
                  {count}
                </span>
              ) : null}
            </Link>
          </div>
        </div>

        {/* ── Large screens ───────────────────────────── */}
        <div className="relative z-10 mx-auto hidden h-[76px] max-w-[1280px] items-center gap-4 px-10 lg:flex">
          <Link
            to="/"
            aria-label="Aradam home"
            className="atelier-brand flex flex-none items-center justify-center gap-2"
          >
            <SwanMark className="size-9" /><span className="atelier-wordmark hidden 2xl:inline">ARADAM</span>
          </Link>

          <nav
            aria-label="Main"
            className="flex min-w-0 flex-1 items-center justify-center gap-3 xl:gap-5"
          >
            {NAV_ENTRIES_L.map((entry) => {
              const active = isNavActiveL(
                entry,
                location.pathname,
                location.search,
              );
              return (
                <Link
                  key={entry.key}
                  to={entry.to}
                  aria-current={active ? "page" : undefined}
                  className={`${navLink} ${entry.xlOnly ? "hidden xl:inline" : ""} ${
                    active
                      ? "text-ink underline decoration-gold decoration-1 underline-offset-[9px]"
                      : "text-ink-soft"
                  }`}
                >
                  {entry.label}
                </Link>
              );
            })}
            {isStaff ? (
              <Link
                to="/admin"
                aria-current={adminActive ? "page" : undefined}
                className={`${navLink} ${adminActive ? "text-ink underline decoration-gold decoration-1 underline-offset-[9px]" : "text-ink-soft"}`}
              >
                Admin
              </Link>
            ) : null}
          </nav>

          <SearchBox floating className="w-44 flex-none xl:w-60" />

          <div className="flex flex-none items-center gap-2">
            <button
              type="button"
              onClick={() => openHelp()}
              className="mr-1 text-[12px] text-ink-soft hover:text-gold"
            >
              Help
            </button>

            <Link
              to="/cart"
              aria-label={`Bag${count > 0 ? `, ${count} items` : ""}`}
              className="atelier-icon-button relative flex size-[34px] items-center justify-center rounded-full border border-line bg-transparent hover:bg-bg-alt"
            >
              <IconBag />
              {count > 0 ? (
                <span className="absolute -right-1 -top-1 flex size-4 items-center justify-center rounded-full bg-ink text-[9px] font-semibold text-bg">
                  {count}
                </span>
              ) : null}
            </Link>
            {signedIn ? (
              <Link
                to="/account/inbox"
                aria-label={`Inbox${unreadCount > 0 ? `, ${unreadCount} unread` : ""}`}
                className="atelier-icon-button relative flex size-[34px] items-center justify-center rounded-full border border-line bg-transparent hover:bg-bg-alt"
              >
                <IconMail />
                {unreadCount > 0 ? (
                  <span className="absolute right-0.5 top-0.5 size-2 rounded-full bg-gold" />
                ) : null}
              </Link>
            ) : null}
            <Link
              to={signedIn ? "/account" : "/login"}
              aria-label={signedIn ? "Account" : "Sign in"}
              className="atelier-icon-button flex size-[34px] items-center justify-center rounded-full border border-line bg-transparent hover:bg-bg-alt"
            >
              <IconUser />
            </Link>
          </div>
        </div>
      </header>

      {searchOpen ? (
        <SearchOverlay onClose={() => setSearchOpen(false)} />
      ) : null}
    </>
  );
}
