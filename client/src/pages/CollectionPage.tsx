import AtelierSelect from '../components/ui/AtelierSelect'
import { usePageMotion } from "../lib/usePageMotion";
import { useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { useCollection } from "../api/collections";
import { useProducts } from "../api/products";
import { IconArrow, IconBack } from "../components/icons";
import ErrorMessage from "../components/ui/ErrorMessage";
import HelpLink from "../components/ui/HelpLink";
import Loading from "../components/ui/Loading";
import Media from "../components/ui/Media";
import ProductCard from "../components/ui/ProductCard";
import { useDebouncedValue } from "../hooks/useDebouncedValue";
import { usePageTitle } from "../hooks/usePageTitle";
import { formatDate } from "../lib/format";

/**
 * A collection: cover art and story side by side (at every screen size),
 * with its pieces underneath in one horizontally scrolling row.
 */
export default function CollectionPage() {
  const { idOrSlug } = useParams();
  const { data, isLoading, error } = useCollection(idOrSlug);
  const collection = data?.collection;
  usePageTitle(collection?.title ?? "Collection");

  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [sort, setSort] = useState<"release" | "price-asc" | "price-desc">(
    "release",
  );
  const min = useDebouncedValue(minPrice, 400);
  const max = useDebouncedValue(maxPrice, 400);
  const railRef = useRef<HTMLUListElement>(null);

  const pieces = useProducts(
    {
      collectionId: collection?.id,
      status: "all",
      minPrice: min ? Number(min) : undefined,
      maxPrice: max ? Number(max) : undefined,
      sort: sort === "release" ? "release" : "price",
      order: sort === "price-desc" ? "desc" : "asc",
    },
    !!collection,
  );

  function scrollRail(direction: 1 | -1) {
    const rail = railRef.current;
    if (rail)
      rail.scrollBy({
        left: direction * rail.clientWidth * 0.8,
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
      });
  }

  const motionRoot = usePageMotion({
    revealKey: !isLoading && !error && collection ? collection.id : false,
    listKey:
      !isLoading && !error && collection && pieces.data
        ? JSON.stringify([
            collection.id,
            ...pieces.data.map((piece) => piece.id),
          ])
        : false,
    collectionIntro: true,
  });

  if (isLoading) return <Loading variant="collection" />;
  if (error || !collection)
    return <ErrorMessage error={error ?? new Error("Collection not found")} />;

  const archived = collection.status === "archived";

  return (
    <article ref={motionRoot} className="atelier-collection pt-1 lg:pt-6">
      {/* Cover art and story, side by side at every size */}
      <div
        data-anim="collection-intro"
        className="grid grid-cols-[minmax(0,5fr)_minmax(0,6fr)] gap-4 sm:gap-6 lg:grid-cols-[minmax(0,4fr)_minmax(0,7fr)] lg:gap-14 items-center"
      >
        <Media
          src={collection.coverImageUrl}
          seed={collection.slug}
          alt={collection.title}
          locked={archived}
          className="aspect-[4/5] w-full lg:max-h-[520px]"
        />
        <div className="min-w-0 lg:self-center">
          <p className="eyebrow mb-2">The collection</p>
          <h1
            data-anim="reveal"
            className="font-serif text-[26px] leading-tight sm:text-[34px] lg:text-[54px]"
          >
            {collection.title}
          </h1>
          {collection.story ? (
            <p className="mt-3 text-[12px] leading-relaxed text-ink-soft sm:text-[14px] lg:mt-4 lg:max-w-[520px] lg:text-[16px]">
              {collection.story}
            </p>
          ) : null}
          {!archived && collection.availability === "upcoming" ? (
            <p className="tag mt-3">
              Opens {formatDate(collection.availableFrom, true)}
            </p>
          ) : null}
          {!archived &&
          collection.availability !== "upcoming" &&
          collection.availableUntil ? (
            <p className="tag mt-3">
              Available until {formatDate(collection.availableUntil, true)}
            </p>
          ) : null}
          {archived ? (
            <p className="tag mt-3">
              Archived
              {collection.archiveReason === "sold_out" ? " · sold out" : ""}
            </p>
          ) : null}
        </div>
      </div>

      {archived ? (
        <aside
          role="note"
          className="mt-6 rounded-[2px] border border-line bg-surface-subtle p-4"
        >
          <p className="text-[12px] leading-relaxed text-ink-soft">
            This collection has been archived and can no longer be ordered.
          </p>
          <div className="mt-3">
            <HelpLink about={collection.title} />
          </div>
        </aside>
      ) : null}

      {/* Pieces: one horizontally scrolling row */}
      <div className="atelier-catalog-toolbar mt-10 flex flex-wrap items-end justify-between gap-3">
        <p className="tag">
          {pieces.data?.length ?? 0}{" "}
          {pieces.data?.length === 1 ? "piece" : "pieces"} in this drop
        </p>
        <div className="flex items-center gap-3">
          <details className="text-[12px] text-ink-soft">
            <summary>Filter &amp; sort</summary>
            <div className="mt-3 grid min-w-[260px] grid-cols-2 gap-3">
              <label>
                <span>Min ₦</span>
                <input
                  type="number"
                  min={0}
                  value={minPrice}
                  onChange={(e) => setMinPrice(e.target.value)}
                />
              </label>
              <label>
                <span>Max ₦</span>
                <input
                  type="number"
                  min={0}
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(e.target.value)}
                />
              </label>
              <label className="col-span-2">
                <span>Sort by</span>
                <AtelierSelect
                  value={sort}
                  onValueChange={(value) => setSort(value as typeof sort)}
                >
                  <option value="release">Release order</option>
                  <option value="price-asc">Price: low to high</option>
                  <option value="price-desc">Price: high to low</option>
                </AtelierSelect>
              </label>
            </div>
          </details>
          {/* Mouse users get arrows; touch users just swipe. */}
          <div className="hidden gap-2 lg:flex">
            <button
              type="button"
              aria-label="Scroll pieces left"
              onClick={() => scrollRail(-1)}
              className="flex size-[34px] items-center justify-center rounded-full border border-line bg-surface hover:bg-bg-alt"
            >
              <IconBack />
            </button>
            <button
              type="button"
              aria-label="Scroll pieces right"
              onClick={() => scrollRail(1)}
              className="flex size-[34px] items-center justify-center rounded-full border border-line bg-surface hover:bg-bg-alt"
            >
              <IconArrow />
            </button>
          </div>
        </div>
      </div>

      {pieces.isLoading ? <Loading variant="rail" /> : null}
      <ErrorMessage error={pieces.error} />
      <ul
        ref={railRef}
        data-anim="stagger"
        aria-label="Pieces"
        className="no-scrollbar -mx-[18px] mt-4 flex snap-x scroll-px-[18px] gap-3 overflow-x-auto px-[18px] lg:-mx-10 lg:scroll-px-10 lg:gap-6 lg:px-10"
      >
        {pieces.data?.map((p) => (
          <li
            key={p.id}
            className="w-[42vw] max-w-[190px] flex-none snap-start lg:w-[230px] lg:max-w-none"
          >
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
        <p className="mt-4 text-[13px] text-ink-faint">
          No pieces match these filters.
        </p>
      ) : null}
    </article>
  );
}
