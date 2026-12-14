import { useAdminStats } from "../../api/admin";
import { useAuth } from "../../auth/useAuth";
import ErrorMessage from "../../components/ui/ErrorMessage";
import Loading from "../../components/ui/Loading";
import { usePageTitle } from "../../hooks/usePageTitle";
import { formatNaira } from "../../lib/format";

const available = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);
const metric = (value: unknown) => (available(value) ? value : "Unavailable");

export default function AdminDashboardPage() {
  usePageTitle("Admin");
  const { can, me } = useAuth();
  const canSeeStats = can("analytics:read");
  const {
    data: s,
    isLoading,
    isFetching,
    error,
    refetch,
  } = useAdminStats(canSeeStats);
  const values = [
    s?.orders?.revenueNgn,
    s?.orders?.total,
    s?.orders?.paid,
    s?.orders?.pendingPayment,
    s?.orders?.needsAttention,
    s?.pieces?.active,
    s?.pieces?.soldOut,
    s?.collections?.active,
    s?.collections?.archived,
    s?.consultations?.requested,
    s?.consultations?.confirmed,
    s?.support?.openConversations,
    s?.customers,
  ];
  const incomplete = values.some((value) => !available(value));

  return (
    <div>
      <h1 data-anim="content">Overview</h1>
      {!canSeeStats ? (
        <p>
          Welcome{me?.profile?.displayName ? `, ${me.profile.displayName}` : ""}
          . Use the menu to open the tools available to your role.
        </p>
      ) : null}
      {canSeeStats && isLoading ? <Loading variant="stats" count={8} /> : null}
      {canSeeStats && !isLoading ? (
        <>
          <button
            type="button"
            disabled={isFetching}
            onClick={() => void refetch()}
          >
            {isFetching ? "Refreshing…" : "Refresh statistics"}
          </button>
          <ErrorMessage error={error} />
          {error && s ? (
            <p role="status">
              Showing previously loaded statistics. Refresh failed.
            </p>
          ) : null}
          {incomplete ? (
            <p role="status">
              Some statistics are unavailable. Refresh to retry; if this
              persists, contact an administrator.
            </p>
          ) : null}
          <dl
            data-anim="content"
            className="grid grid-cols-2 gap-3 py-4 sm:grid-cols-3"
          >
            {[
              {
                label: "Revenue (paid orders)",
                value: available(s?.orders?.revenueNgn)
                  ? formatNaira(s.orders.revenueNgn)
                  : "Unavailable",
              },
              {
                label: "Orders",
                value: metric(s?.orders?.total),
                detail: `${metric(s?.orders?.paid)} paid · ${metric(s?.orders?.pendingPayment)} awaiting payment`,
              },
              {
                label: "Orders needing attention",
                value: metric(s?.orders?.needsAttention),
                alert:
                  available(s?.orders?.needsAttention) &&
                  s.orders.needsAttention > 0,
              },
              {
                label: "Pieces",
                value: metric(s?.pieces?.active),
                detail: `${metric(s?.pieces?.soldOut)} sold out`,
              },
              {
                label: "Collections",
                value: metric(s?.collections?.active),
                detail: `${metric(s?.collections?.archived)} archived`,
              },
              {
                label: "Consultations",
                value: metric(s?.consultations?.requested),
                detail: `${metric(s?.consultations?.confirmed)} scheduled`,
              },
              {
                label: "Open support chats",
                value: metric(s?.support?.openConversations),
              },
              {
                label: "Customers",
                value: metric(s?.customers),
              },
            ].map(({ label, value, detail, alert }) => (
              <div
                key={label}
                className="flex min-w-0 flex-col gap-3 rounded-[2px] border border-line p-4"
              >
                <dt className="order-2 m-0 min-h-8 text-xs leading-4">
                  {label}
                </dt>

                <dd
                  data-alert={alert || undefined}
                  className="order-1 m-0 min-h-14 break-words"
                >
                  <div className="text-xl font-semibold leading-7 tabular-nums">
                    {value}
                  </div>

                  {detail && (
                    <div className="mt-1 text-xs leading-4 opacity-70">
                      {detail}
                    </div>
                  )}
                </dd>
              </div>
            ))}
          </dl>
        </>
      ) : null}
    </div>
  );
}
