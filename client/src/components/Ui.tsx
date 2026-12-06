import type { ReactNode } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Search,
  ShoppingBag,
  UserRound,
} from "lucide-react";
import { Link, useLocation } from "react-router-dom";

export function Header({ minimal = false }: { minimal?: boolean }) {
  const loc = useLocation();
  return (
    <header className="border-b border-border bg-ivory/90">
      <div className="page-wrap flex h-[76px] items-center justify-between">
        <Link to="/" className="serif text-[25px] italic tracking-[.12em]">
          ARADAM
        </Link>
        {!minimal && (
          <nav className="hidden items-center gap-8 text-[11px] uppercase tracking-[.13em] text-ink-soft md:flex">
            <Link
              className={loc.pathname === "/pieces" ? "text-bronze" : ""}
              to="/pieces"
            >
              Pieces
            </Link>
            <Link to="/collections">Collections</Link>
            <Link to="/collaborations">Collaborations</Link>
            <Link to="/museum">Museum</Link>
            <Link to="/community">Community</Link>
          </nav>
        )}
        <div className="flex items-center gap-3">
          <Link
            aria-label="Search"
            to="/pieces"
            className="rounded-full border border-border p-2.5"
          >
            <Search size={16} strokeWidth={1.5} aria-hidden="true" />
          </Link>
          <Link
            aria-label="Account"
            to="/account"
            className="rounded-full border border-border p-2.5"
          >
            <UserRound size={16} strokeWidth={1.5} aria-hidden="true" />
          </Link>
          <Link
            aria-label="Cart"
            to="/cart"
            className="relative rounded-full border border-border p-2.5"
          >
            <ShoppingBag size={16} strokeWidth={1.5} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </header>
  );
}
export function PageShell({
  children,
  wide = false,
  header = true,
}: {
  children: ReactNode;
  wide?: boolean;
  header?: boolean;
}) {
  return (
    <div className="min-h-screen bg-ivory">
      {header && <Header />}
      <main
        className={`${wide ? "max-w-[1440px]" : "page-wrap"} mx-auto px-0 pb-24 pt-10 md:pt-14`}
      >
        {children}
      </main>
    </div>
  );
}
export function Intro({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-8 flex flex-col justify-between gap-5 md:mb-10 md:flex-row md:items-end">
      <div>
        {eyebrow && <div className="eyebrow mb-3">{eyebrow}</div>}
        <h1 className="serif text-4xl font-normal leading-[1.08] md:text-5xl">
          {title}
        </h1>
        {description && (
          <p className="mt-3 max-w-2xl text-sm leading-7 text-ink-soft">
            {description}
          </p>
        )}
      </div>
      {action && <div>{action}</div>}
    </div>
  );
}
export function Label({ children }: { children: ReactNode }) {
  return (
    <label className="mb-2 block text-[10px] font-semibold uppercase tracking-[.12em] text-ink-soft">
      {children}
    </label>
  );
}
export function Field({
  label,
  placeholder,
  type = "text",
}: {
  label: string;
  placeholder?: string;
  type?: string;
}) {
  return (
    <div>
      <Label>{label}</Label>
      <input className="field" type={type} placeholder={placeholder} />
    </div>
  );
}
export function Button({
  children,
  outline = false,
}: {
  children: ReactNode;
  outline?: boolean;
}) {
  return (
    <button className={outline ? "btn-outline" : "btn-primary"}>
      {children}
    </button>
  );
}
export function Swatch({
  kind = "flame",
  className = "",
}: {
  kind?: string;
  className?: string;
}) {
  return <div className={`swatch sw-${kind} ${className}`} />;
}
export function Price({ children }: { children: ReactNode }) {
  return <span className="serif text-lg">{children}</span>;
}
export function ProductCard({
  name = "Flame Polo",
  price = "₦48,000",
  kind = "flame",
}: {
  name?: string;
  price?: string;
  kind?: string;
}) {
  return (
    <Link to="/product" className="group block">
      <Swatch
        kind={kind}
        className="aspect-[.78] w-full transition-transform duration-500 group-hover:scale-[.99]"
      />
      <div className="mt-3 flex items-start justify-between gap-2">
        <div>
          <p className="text-xs font-semibold">{name}</p>
          <p className="mt-1 text-[10px] uppercase tracking-wider text-ink-faint">
            Hand-finished · Made to order
          </p>
        </div>
        <Price>{price}</Price>
      </div>
    </Link>
  );
}
export function CollectionCard({
  name,
  kind = "garden",
  detail = "A study in colour, texture and form.",
}: {
  name: string;
  kind?: string;
  detail?: string;
}) {
  return (
    <Link to="/collection" className="group block">
      <Swatch kind={kind} className="aspect-[.9] w-full" />
      <div className="mt-3">
        <p className="eyebrow">The collection</p>
        <h3 className="serif mt-1 text-2xl">{name}</h3>
        <p className="mt-1 text-xs text-ink-soft">{detail}</p>
      </div>
    </Link>
  );
}
export function BackLink({ to = "/pieces" }: { to?: string }) {
  return (
    <Link
      to={to}
      className="mb-7 inline-flex items-center gap-2 text-[11px] uppercase tracking-[.13em] text-ink-soft"
    >
      <ArrowLeft size={14} strokeWidth={1.5} aria-hidden="true" /> Back
    </Link>
  );
}
export function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div>
      <div className="serif text-3xl">{value}</div>
      <div className="mt-1 text-[9px] uppercase tracking-[.15em] text-ink-faint">
        {label}
      </div>
    </div>
  );
}
export function EmptyState({
  title,
  body,
  cta = "Explore pieces",
}: {
  title: string;
  body: string;
  cta?: string;
}) {
  return (
    <div className="panel flex min-h-[320px] flex-col items-center justify-center px-6 text-center">
      <div className="eyebrow">A quieter corner</div>
      <h2 className="serif mt-3 text-3xl">{title}</h2>
      <p className="mt-2 max-w-sm text-sm leading-6 text-ink-soft">{body}</p>
      <Link to="/pieces" className="btn-primary mt-6">
        {cta}
        <ArrowRight size={14} strokeWidth={1.5} aria-hidden="true" />
      </Link>
    </div>
  );
}
export function Footer() {
  return (
    <footer className="mt-24 border-t border-border py-8">
      <div className="page-wrap flex flex-col justify-between gap-3 text-[10px] uppercase tracking-[.14em] text-ink-faint md:flex-row">
        <span className="serif text-base italic tracking-[.1em] text-ink">
          ARADAM
        </span>
        <span>Craftsmanship over speed · Made with intention</span>
        <span>© 2026 Aradam Atelier</span>
      </div>
    </footer>
  );
}
