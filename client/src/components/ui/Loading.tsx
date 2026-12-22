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
  | "inline"
  | "collection-pieces"
  | "world"
  | "post"
  | "order"
  | "consultation"
  | "bag"
  | "checkout"
  | "closet"
  | "account"
  | "intro"
  | "admin-table"
  | "closet-detail"
  | "admin-media"
  | "admin-records"
  | "admin-support"
  | "admin-consultations"
  | "admin-qr"
  | "admin-site"
  | "admin-community"
  | "admin-authenticity"
  | "admin-media-page"
  | "admin-message"
  | "admin-custom"
  | "admin-product-form"
  | "admin-collection-form";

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
  columns = 4,
  labels,
  className = "",
}: {
  label?: string;
  variant?: SkeletonVariant;
  count?: number;
  columns?: number;
  labels?: string[];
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
    case "collection-pieces":
      body = <div className="collection-piece-grid">{repeat(count ?? 4).map(i => <div key={i} className="min-w-0 space-y-3"><SkeletonBlock className="aspect-[4/5] w-full"/><Lines/></div>)}</div>;
      break;
    case "collection":
      body = <div className="collection-editorial">
        <div className="collection-editorial-head"><SkeletonBlock className="h-3 w-24"/><SkeletonBlock className="mx-auto h-3 w-44"/><SkeletonBlock className="collection-title-skeleton mx-auto"/><SkeletonBlock className="mx-auto h-3 w-2/3"/></div>
        <div className="collection-cover"><SkeletonBlock className="collection-cover-media"/><div className="mt-3 flex justify-between gap-4"><SkeletonBlock className="h-3 w-1/3"/><SkeletonBlock className="h-3 w-1/4"/></div></div>
        <div className="collection-story space-y-4"><SkeletonBlock className="h-3 w-20"/>{repeat(4).map(i=><SkeletonBlock key={i} className={`h-4 ${i===3?'w-2/3':'w-full'}`}/>)}</div>
        <div className="collection-pieces"><SkeletonBlock className="h-8 w-3/4"/><SkeletonBlock className="my-5 h-3 w-24"/><div className="collection-piece-grid">{repeat(4).map(i=><div key={i} className="space-y-3"><SkeletonBlock className="aspect-[4/5] w-full"/><Lines/></div>)}</div></div>
      </div>;
      break;
    case "detail":
      body = (
        <div
          className="grid gap-6 lg:grid-cols-2 lg:gap-16"
        >
          <div><SkeletonBlock className="aspect-[4/5] w-full max-h-[78dvh]" /><div className="mt-3 flex gap-2">{repeat(3).map(i=><SkeletonBlock key={i} className="size-16"/>)}</div></div>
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
    case "world":
      body = <div className="world-page world-loading on-dark"><div className="world-copy"><SkeletonBlock className="h-3 w-48"/><SkeletonBlock className="world-title-skeleton"/><SkeletonBlock className="h-4 w-4/5"/><div className="world-metrics">{repeat(2).map(i=><div key={i}><SkeletonBlock className="world-metric-skeleton"/><SkeletonBlock className="h-3 w-20"/></div>)}</div><Lines/><div className="world-actions"><SkeletonBlock className="h-11 w-36"/><SkeletonBlock className="h-11 w-36"/></div></div><div className="world-visual"><SkeletonBlock className="h-3 w-40"/><SkeletonBlock className="yarn-stage world-sphere-skeleton"/><div className="yarn-controls">{repeat(7).map(i=><SkeletonBlock key={i} className="size-11"/>)}</div><SkeletonBlock className="h-11 w-full max-w-[480px]"/><SkeletonBlock className="h-3 w-3/4"/></div></div>;
      break;
    case "intro":
      body = <div className="intro-route-skeleton"><SkeletonBlock className="intro-route-ring rounded-full"/><SkeletonBlock className="h-3 w-28"/></div>;
      break;
    case "post":
      body = <div className="mx-auto max-w-2xl space-y-4"><SkeletonBlock className="h-3 w-24"/><SkeletonBlock className="h-9 w-4/5"/><SkeletonBlock className="h-3 w-40"/><SkeletonBlock className="h-[200px] w-full lg:h-[340px]"/>{repeat(4).map(i=><SkeletonBlock key={i} className="h-3 w-full"/>)}<SkeletonBlock className="mt-10 h-6 w-32"/><Lines/><Lines/></div>;
      break;
    case "order":
    case "bag":
      body = <div className="mx-auto max-w-2xl space-y-5"><SkeletonBlock className="h-3 w-24"/><SkeletonBlock className="h-8 w-1/2"/>{repeat(3).map(i=><div key={i} className="flex items-center gap-3 border-b border-line py-3"><SkeletonBlock className="h-20 w-16 flex-none"/><Lines/><SkeletonBlock className="h-4 w-16 flex-none"/></div>)}<div className="flex justify-between"><SkeletonBlock className="h-4 w-20"/><SkeletonBlock className="h-4 w-24"/></div>{variant==='order' ? <><SkeletonBlock className="mt-8 h-6 w-36"/><Lines/><Lines/></> : <SkeletonBlock className="h-11 w-full"/>}</div>;
      break;
    case "consultation":
      body = <div className="mx-auto max-w-xl space-y-4"><SkeletonBlock className="h-3 w-24"/><SkeletonBlock className="h-8 w-2/3"/><SkeletonBlock className="h-5 w-24"/>{repeat(4).map(i=><Lines key={i}/>)}<SkeletonBlock className="h-10 w-32"/></div>;
      break;
    case "checkout":
      body = <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-14"><SkeletonBlock className="h-9 w-1/2 lg:col-span-2"/><div className="space-y-4"><SkeletonBlock className="h-6 w-40"/>{repeat(6).map(i=><div key={i} className="space-y-2"><SkeletonBlock className="h-3 w-24"/><SkeletonBlock className="h-11 w-full"/></div>)}<SkeletonBlock className="h-11 w-full"/></div><div className="space-y-4 border border-line p-4 self-start"><SkeletonBlock className="h-3 w-24"/>{repeat(3).map(i=><Lines key={i}/>)}<SkeletonBlock className="h-4 w-full"/></div></div>;
      break;
    case "closet":
      body = <section className="closet-v6"><header className="closet-masthead"><div className="space-y-3"><SkeletonBlock className="h-3 w-28"/><SkeletonBlock className="closet-title-placeholder"/><SkeletonBlock className="h-4 w-full max-w-[340px]"/></div><div className="closet-metrics">{repeat(3).map(i=><div key={i} className="space-y-2"><SkeletonBlock className="h-3 w-12"/><SkeletonBlock className="h-8 w-10"/></div>)}</div></header><div className="closet-toolbar"><div className="closet-filters">{repeat(3).map(i=><SkeletonBlock key={i} className="h-10 w-24 max-w-full"/>)}</div><SkeletonBlock className="h-3 w-14"/></div><div className="closet-grid">{repeat(count??3).map(i=><div key={i} className="closet-card"><SkeletonBlock className="aspect-[4/5] w-full"/><div className="closet-card-copy space-y-3"><SkeletonBlock className="h-3 w-24"/><SkeletonBlock className="h-7 w-4/5"/><div className="flex justify-between gap-2"><SkeletonBlock className="h-6 w-16"/><SkeletonBlock className="h-4 w-20"/></div><SkeletonBlock className="h-3 w-24"/></div></div>)}</div><aside className="closet-auth"><div className="space-y-3"><SkeletonBlock className="h-3 w-28"/><SkeletonBlock className="h-10 w-48"/><Lines/></div><div className="space-y-3"><SkeletonBlock className="h-3 w-24"/><SkeletonBlock className="h-12 w-full"/><SkeletonBlock className="h-11 w-full"/></div></aside></section>;
      break;
    case "closet-detail":
      body = <div className="closet-detail-v6"><div className="closet-detail-gallery"><SkeletonBlock className="aspect-[4/5] w-full"/></div><div className="closet-detail-copy space-y-5"><SkeletonBlock className="h-4 w-24"/><SkeletonBlock className="h-3 w-24"/><SkeletonBlock className="h-10 w-4/5"/><SkeletonBlock className="h-6 w-36"/><Lines/><Lines/><SkeletonBlock className="h-8 w-28"/><SkeletonBlock className="h-11 w-44"/><div className="closet-notes space-y-3"><SkeletonBlock className="h-3 w-24"/><SkeletonBlock className="h-24 w-full"/><SkeletonBlock className="h-11 w-28"/></div></div></div>;
      break;
    case "admin-media":
    case "admin-records":
    case "admin-support":
    case "admin-consultations":
      body = <div className="admin-skeleton-list">{repeat(count??4).map(i=><div className="admin-record" key={i}>{variant==='admin-media'&&<SkeletonBlock className="admin-record-media aspect-square"/>}<div className="admin-record-copy space-y-2"><SkeletonBlock className="h-4 w-3/4"/><SkeletonBlock className="h-3 w-1/2"/>{variant!=='admin-media'&&<SkeletonBlock className="h-3 w-2/3"/>}</div><div className="admin-record-actions"><SkeletonBlock className={variant==='admin-support'?'size-5':'h-6 w-20'}/>{(variant==='admin-media'||variant==='admin-records')&&<SkeletonBlock className="h-9 w-20"/>}</div></div>)}</div>;
      break;
    case "admin-qr":
      body = <div className="admin-qr-grid">{repeat(count??6).map(i=><div key={i} className="admin-qr-skeleton"><SkeletonBlock className="mx-auto aspect-square w-[120px] max-w-full"/><SkeletonBlock className="mx-auto h-4 w-4/5"/><SkeletonBlock className="mx-auto h-3 w-2/3"/></div>)}</div>;
      break;
    case "admin-site":
    case "admin-community":
    case "admin-authenticity":
    case "admin-message":
    case "admin-custom":
    case "admin-product-form":
    case "admin-collection-form": {
      const shapes: Record<string, string[]> = {
        'admin-authenticity':['field','field'],
        'admin-community':['field','field','story','upload'],
        'admin-product-form':['field','field','field','story','field','field','field','field','upload','field','field','field'],
        'admin-collection-form':['field','field','story','upload','field','field'],
        'admin-custom':['field','field','field','story','upload','field','field'],
        'admin-site':['field','field','field','heading','video','upload','upload'],
        'admin-message':['field','field','field','story','field','check'],
      };
      body = <div className="admin-form-placeholder"><div className="admin-form-skeleton">{shapes[variant].map((shape,i)=><div key={i} className="space-y-2"><SkeletonBlock className="h-3 w-28"/><SkeletonBlock className={shape==='story'?'h-28 w-full':shape==='upload'?'h-16 w-full':shape==='video'?'aspect-video w-full max-w-[320px]':shape==='heading'?'h-7 w-40':shape==='check'?'h-5 w-44':'h-11 w-full'}/></div>)}<SkeletonBlock className="h-11 w-36"/></div>{variant==='admin-community'&&<><SkeletonBlock className="h-7 w-40"/><div className="flex gap-2"><SkeletonBlock className="h-10 w-24"/><SkeletonBlock className="h-10 w-24"/></div><Loading variant="admin-media"/></>}{variant==='admin-authenticity'&&<><SkeletonBlock className="h-7 w-40"/><SkeletonBlock className="h-10 w-32"/><Loading variant="admin-qr"/></>}{variant==='admin-custom'&&<div className="admin-form-skeleton"><SkeletonBlock className="h-7 w-3/4"/>{repeat(3).map(i=><div key={i} className="space-y-2"><SkeletonBlock className="h-3 w-24"/><SkeletonBlock className="h-11 w-full"/></div>)}<SkeletonBlock className="h-11 w-40"/></div>}</div>;
      break;
    }
    case "admin-media-page":
      body=<div className="space-y-4"><SkeletonBlock className="h-11 w-36"/><Loading variant="admin-media"/></div>;
      break;
    case "account":
      body = <div className="mx-auto max-w-2xl space-y-6"><div className="atelier-masthead space-y-3"><SkeletonBlock className="h-3 w-24"/><SkeletonBlock className="h-10 w-48"/></div><SkeletonBlock className="h-8 w-2/3"/><SkeletonBlock className="h-3 w-1/2"/><div className="divide-y divide-line border-y border-line">{repeat(4).map(i=><div key={i} className="flex items-center gap-3 py-4"><SkeletonBlock className="size-5 flex-none"/><SkeletonBlock className="h-4 w-1/2"/><SkeletonBlock className="ml-auto size-4 flex-none"/></div>)}</div><SkeletonBlock className="h-6 w-40"/><SkeletonBlock className="h-16 w-full"/><SkeletonBlock className="h-6 w-32"/>{repeat(3).map(i=><SkeletonBlock key={i} className="h-11 w-full"/>)}</div>;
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
    case "admin-table":
      body = <div className="space-y-4"><div className="atelier-table-scroll"><table className="admin-responsive-table" role="table"><thead role="rowgroup"><tr role="row">{repeat(columns).map(i=><th key={i} role="columnheader"><SkeletonBlock className="h-3 w-4/5"/></th>)}</tr></thead><tbody role="rowgroup"><TableSkeletonRows columns={columns} labels={labels} count={count ?? 4}/></tbody></table></div></div>;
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
      className={`${variant === "inline" ? "py-1" : ["world", "intro", "collection", "closet", "closet-detail"].includes(variant) ? "" : "py-4"} ${className}`}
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
  labels,
}: {
  columns: number;
  count?: number;
  labels?: string[];
}) {
  return (
    <>
      {repeat(count).map((i) => (
        <tr key={`skeleton-${i}`} role="row" data-skeleton="table" aria-hidden="true">
          {repeat(columns).map((j) => (
            <td key={j} role="cell" data-label={labels?.[j]}>
              <div className="admin-cell-value"><SkeletonBlock className={`h-3 ${j === 0 ? "w-4/5" : "w-2/3"}`} /></div>
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}
