import type { ReactNode } from "react";

export type SkeletonVariant =
  | "rows"
  | "cards"
  | "portraits"
  | "exhibits"
  | "feed"
  | "detail"
  | "collection"
  | "form"
  | "chat"
  | "search"
  | "map"
  | "stats"
  | "rail"
  | "hero"
  | "notice"
  | "inline";

export function SkeletonBlock({ className = "" }: { className?: string }) {
  return (
    <span aria-hidden="true" className={`aradam-skeleton block ${className}`} />
  );
}

/** Preserve the accessible action name and button width; replace only its visible busy label. */
export function PendingLabel({
  children,
  label = "Working",
}: {
  children: ReactNode;
  label?: string;
}) {
  return (
    <span className="aradam-pending-label" role="status">
      <span className="sr-only">{label}</span>
      <span aria-hidden="true" className="invisible">
        {children}
      </span>
      <span aria-hidden="true" className="aradam-skeleton aradam-pending-bar" />
    </span>
  );
}

function Lines() {
  return (
    <div className="min-w-0 flex-1 space-y-2">
      <SkeletonBlock className="h-3 w-3/4" />
      <SkeletonBlock className="h-2.5 w-1/2" />
    </div>
  );
}

const repeat = (count: number) => Array.from({ length: count }, (_, i) => i);

/** Layout-specific placeholders. Only the screen-reader status is text; placeholders are decorative. */
export default function Loading({
  label = "Loading content",
  variant = "rows",
  count,
  className = "",
}: {
  label?: string;
  variant?: SkeletonVariant;
  count?: number;
  className?: string;
}) {
  let body: ReactNode;
  switch (variant) {
    case "cards":
    case "portraits":
    case "exhibits":
    case "rail": {
      const rail = variant === "rail";
      body = (
        <div
          className={
            rail
              ? "flex gap-3 overflow-hidden"
              : variant === "exhibits"
                ? "grid gap-10 md:grid-cols-2 lg:gap-14"
                : "grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 lg:grid-cols-4 lg:gap-x-7 lg:gap-y-12"
          }
        >
          {repeat(count ?? 4).map((i) => (
            <div
              key={i}
              className={
                rail
                  ? "w-[42vw] max-w-[190px] flex-none space-y-3 lg:w-[230px] lg:max-w-none"
                  : "min-w-0 space-y-3"
              }
            >
              <SkeletonBlock
                className={
                  variant === "exhibits"
                    ? "aspect-[5/4] w-full"
                    : "aspect-[4/5] w-full"
                }
              />
              <Lines />
            </div>
          ))}
        </div>
      );
      break;
    }
    case "feed":
      body = (
        <div className="space-y-5 lg:max-w-2xl">
          {repeat(count ?? 2).map((i) => (
            <div key={i} className="space-y-3">
              <SkeletonBlock className="h-[140px] w-full lg:h-[240px]" />
              <Lines />
            </div>
          ))}
        </div>
      );
      break;
    case "detail":
    case "collection":
      body = (
        <div
          className={
            variant === "collection"
              ? "grid grid-cols-[minmax(0,5fr)_minmax(0,6fr)] gap-4 lg:gap-14"
              : "grid gap-6 lg:grid-cols-2 lg:gap-14"
          }
        >
          <SkeletonBlock className="aspect-[4/5] w-full max-h-[78dvh]" />
          <div className="space-y-5 lg:self-center">
            <SkeletonBlock className="h-3 w-1/4" />
            <SkeletonBlock className="h-7 w-4/5" />
            <SkeletonBlock className="h-5 w-1/3" />
            <Lines />
            <Lines />
            <SkeletonBlock className="h-10 w-3/4 rounded-[2px]" />
          </div>
        </div>
      );
      break;
    case "form":
      body = (
        <div className="mx-auto max-w-2xl space-y-5">
          <SkeletonBlock className="h-7 w-1/2" />
          {repeat(count ?? 5).map((i) => (
            <div key={i} className="space-y-2">
              <SkeletonBlock className="h-2.5 w-24" />
              <SkeletonBlock className="h-10 w-full" />
            </div>
          ))}
          <SkeletonBlock className="h-10 w-36 rounded-full" />
        </div>
      );
      break;
    case "chat":
      body = (
        <div className="flex flex-col gap-3">
          {repeat(count ?? 3).map((i) => (
            <SkeletonBlock
              key={i}
              className={`h-12 rounded-[14px] ${i % 2 ? "w-1/2 self-end" : "w-3/4 self-start"}`}
            />
          ))}
        </div>
      );
      break;
    case "search":
      body = (
        <div className="space-y-3">
          {repeat(count ?? 3).map((i) => (
            <div key={i} className="flex items-center gap-3">
              <SkeletonBlock className="size-11 flex-none" />
              <Lines />
              <SkeletonBlock className="h-3 w-12" />
            </div>
          ))}
        </div>
      );
      break;
    case "map":
      body = (
        <div className="space-y-4">
          <div className="flex gap-2">
            <SkeletonBlock className="h-8 w-28 rounded-full" />
            <SkeletonBlock className="h-8 w-28 rounded-full" />
          </div>
          <SkeletonBlock className="aspect-[2/1] min-h-40 w-full rounded-xl" />
          <Lines />
        </div>
      );
      break;
    case "stats":
      body = (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {repeat(count ?? 6).map((i) => (
            <div
              key={i}
              className="flex min-w-0 flex-col gap-3 rounded-lg border border-line p-4"
            >
              <div className="min-h-14 space-y-1">
                <SkeletonBlock className="h-7 w-1/2" />
                <SkeletonBlock className="h-3 w-3/4" />
              </div>

              <div className="min-h-8">
                <SkeletonBlock className="h-3 w-4/5" />
              </div>
            </div>
          ))}
        </div>
      );
      break;
    case "hero":
      body = (
        <SkeletonBlock className="h-[260px] w-full sm:h-[360px] lg:h-[560px]" />
      );
      break;
    case "notice":
      body = (
        <div className="mx-auto max-w-md space-y-4 py-8">
          <SkeletonBlock className="mx-auto h-7 w-3/4" />
          <SkeletonBlock className="h-3 w-full" />
          <SkeletonBlock className="mx-auto h-3 w-2/3" />
          <SkeletonBlock className="mx-auto h-10 w-32 rounded-full" />
        </div>
      );
      break;
    case "inline":
      body = <SkeletonBlock className="h-3 w-28" />;
      break;
    default:
      body = (
        <div className="space-y-3">
          {repeat(count ?? 4).map((i) => (
            <div
              key={i}
              className="flex items-center gap-3 border-b border-line py-3"
            >
              <Lines />
              <SkeletonBlock className="h-5 w-16 flex-none rounded-full" />
            </div>
          ))}
        </div>
      );
  }
  return (
    <div
      role="status"
      data-skeleton={variant}
      className={`${variant === "inline" ? "py-1" : "py-4"} ${className}`}
    >
      <span className="sr-only">{label}</span>
      <div aria-hidden="true">{body}</div>
    </div>
  );
}

/** Real table rows keep admin table headers and columns stable during the first query. */
export function TableSkeletonRows({
  columns,
  count = 4,
}: {
  columns: number;
  count?: number;
}) {
  return (
    <>
      {repeat(count).map((i) => (
        <tr key={`skeleton-${i}`} data-skeleton="table" aria-hidden="true">
          {repeat(columns).map((j) => (
            <td key={j}>
              <SkeletonBlock className={`h-3 ${j === 0 ? "w-4/5" : "w-2/3"}`} />
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}
