import { Banknote, PiggyBank, TrendingUp, Wallet } from "lucide-react";
import {
  EmptyState,
  Money,
  PageHeader,
  StatCard,
  StatusBadge,
} from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useInvestmentHoldings } from "@/features/investments/hooks";
import {
  INVESTMENT_ASSET_TYPE_LABELS,
  type InvestmentHolding,
} from "@/features/investments/types";

const GRID = "grid gap-4 md:grid-cols-2 xl:grid-cols-3";

const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : "Something went wrong";

const formatQuantity = (value: number) =>
  value.toLocaleString("en-IN", { maximumFractionDigits: 6 });

function Pnl({ amount }: { amount: number }) {
  if (amount === 0) return <Money amount={0} />;
  return amount > 0 ? (
    <Money amount={amount} type="income" />
  ) : (
    <Money amount={Math.abs(amount)} type="expense" />
  );
}

function PageSkeleton() {
  return (
    <div
      className="space-y-6"
      aria-busy="true"
      aria-label="Loading investments"
    >
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-32 animate-pulse rounded-xl bg-muted" />
        ))}
      </div>
      <div className={GRID}>
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-48 animate-pulse rounded-xl bg-muted" />
        ))}
      </div>
    </div>
  );
}

function HoldingCard({ holding }: { holding: InvestmentHolding }) {
  const { asset } = holding;
  const closed = holding.quantity === 0;

  return (
    <Card>
      <CardHeader className="space-y-2">
        <CardTitle className="text-lg">{asset.name}</CardTitle>
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge label={INVESTMENT_ASSET_TYPE_LABELS[asset.assetType]} />
          {asset.symbol ? (
            <span className="text-xs text-muted-foreground">
              {asset.symbol}
            </span>
          ) : null}
          {closed ? <StatusBadge label="Closed position" /> : null}
          {holding.currentPrice === null && !closed ? (
            <StatusBadge label="No price set" tone="warning" />
          ) : null}
        </div>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        <div>
          <p className="text-muted-foreground">Current value</p>
          <p className="text-2xl font-semibold">
            {holding.currentValue === null ? (
              "–"
            ) : (
              <Money amount={holding.currentValue} />
            )}
          </p>
        </div>
        <div className="flex justify-between gap-3">
          <span className="text-muted-foreground">Quantity</span>
          <span className="tabular-nums">
            {formatQuantity(holding.quantity)}
          </span>
        </div>
        <div className="flex justify-between gap-3">
          <span className="text-muted-foreground">Average cost</span>
          {holding.avgCost === null ? "–" : <Money amount={holding.avgCost} />}
        </div>
        <div className="flex justify-between gap-3">
          <span className="text-muted-foreground">Invested</span>
          <Money amount={holding.costBasis} />
        </div>
        <div className="flex justify-between gap-3">
          <span className="text-muted-foreground">Unrealized gain/loss</span>
          {holding.unrealizedPnl === null ? (
            "–"
          ) : (
            <span>
              <Pnl amount={holding.unrealizedPnl} />
              {holding.unrealizedPnlPct !== null
                ? ` (${holding.unrealizedPnlPct.toFixed(2)}%)`
                : ""}
            </span>
          )}
        </div>
        <div className="flex justify-between gap-3">
          <span className="text-muted-foreground">Realized gain/loss</span>
          <Pnl amount={holding.realizedPnl} />
        </div>
      </CardContent>
    </Card>
  );
}

export default function InvestmentsPage() {
  const query = useInvestmentHoldings();

  const renderBody = () => {
    if (query.isPending) return <PageSkeleton />;

    if (query.isError) {
      return (
        <EmptyState
          title="Could not load investments"
          description={errorMessage(query.error)}
          action={
            <Button type="button" onClick={() => query.refetch()}>
              Try again
            </Button>
          }
        />
      );
    }

    const { holdings, summary } = query.data;

    if (holdings.length === 0) {
      return (
        <EmptyState
          title="No investments yet"
          description="Adding investments and recording buys and sells is coming in the next step."
        />
      );
    }

    return (
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Invested"
            icon={Wallet}
            value={<Money amount={summary.costBasis} />}
          />
          <StatCard
            label="Current value"
            icon={Banknote}
            value={<Money amount={summary.currentValue} />}
            description={
              summary.allHoldingsPriced
                ? undefined
                : "Leaves out holdings with no price"
            }
          />
          <StatCard
            label="Unrealized gain/loss"
            icon={TrendingUp}
            value={<Pnl amount={summary.unrealizedPnl} />}
          />
          <StatCard
            label="Realized gain/loss"
            icon={PiggyBank}
            value={<Pnl amount={summary.realizedPnl} />}
          />
        </div>
        <div className={GRID}>
          {holdings.map((holding) => (
            <HoldingCard key={holding.asset.id} holding={holding} />
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Investments"
        description="Manual tracking. Prices are entered by you, not live market prices."
        badge={
          query.data && !query.data.summary.allHoldingsPriced ? (
            <StatusBadge label="Some holdings have no price" tone="warning" />
          ) : undefined
        }
      />
      {renderBody()}
    </div>
  );
}
