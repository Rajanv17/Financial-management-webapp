import { useState } from "react";
import { Banknote, PiggyBank, Plus, TrendingUp, Wallet } from "lucide-react";
import { toast } from "sonner";
import {
  ConfirmDialog,
  EmptyState,
  Money,
  PageHeader,
  StatCard,
  StatusBadge,
} from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ArchivedInvestments } from "@/features/investments/archived-list";
import { HoldingCard } from "@/features/investments/holding-card";
import {
  useArchiveInvestment,
  useInvestmentHoldings,
} from "@/features/investments/hooks";
import { InvestmentFormDialog } from "@/features/investments/investment-form-dialog";
import { InvestmentHistorySheet } from "@/features/investments/investment-history-sheet";
import { InvestmentPriceDialog } from "@/features/investments/investment-price-dialog";
import { InvestmentTradeDialog } from "@/features/investments/investment-trade-dialog";
import { Pnl } from "@/features/investments/pnl";
import type { InvestmentAsset } from "@/features/investments/types";

type Filter = "active" | "archived";

const GRID = "grid gap-4 md:grid-cols-2 xl:grid-cols-3";

const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : "Something went wrong";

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
          <div key={i} className="h-64 animate-pulse rounded-xl bg-muted" />
        ))}
      </div>
    </div>
  );
}

export default function InvestmentsPage() {
  const [filter, setFilter] = useState<Filter>("active");
  const [formOpen, setFormOpen] = useState(false);
  const [formNonce, setFormNonce] = useState(0);
  const [tradeFor, setTradeFor] = useState<InvestmentAsset | null>(null);
  const [historyFor, setHistoryFor] = useState<InvestmentAsset | null>(null);
  const [priceFor, setPriceFor] = useState<InvestmentAsset | null>(null);
  const [archiving, setArchiving] = useState<InvestmentAsset | null>(null);

  const query = useInvestmentHoldings();
  const archive = useArchiveInvestment();

  const openAdd = () => {
    setFormNonce((n) => n + 1);
    setFormOpen(true);
  };

  const renderActive = () => {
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
          description="Add a stock, fund or crypto holding to start tracking its value and gain/loss. Prices are entered by you."
          action={
            <Button type="button" onClick={openAdd}>
              <Plus />
              Add investment
            </Button>
          }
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
        <ul className={GRID}>
          {holdings.map((holding) => (
            <li key={holding.asset.id}>
              <HoldingCard
                holding={holding}
                busy={archive.isPending}
                onTrade={setTradeFor}
                onHistory={setHistoryFor}
                onSetPrice={setPriceFor}
                onArchive={setArchiving}
              />
            </li>
          ))}
        </ul>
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
        action={
          <Button type="button" onClick={openAdd}>
            <Plus />
            Add investment
          </Button>
        }
      />

      <Tabs value={filter} onValueChange={(v) => setFilter(v as Filter)}>
        <TabsList>
          <TabsTrigger value="active">Active</TabsTrigger>
          <TabsTrigger value="archived">Archived</TabsTrigger>
        </TabsList>
      </Tabs>

      {filter === "active" ? renderActive() : <ArchivedInvestments />}

      <InvestmentFormDialog
        key={`new-investment-${formNonce}`}
        open={formOpen}
        onOpenChange={setFormOpen}
      />

      {tradeFor ? (
        <InvestmentTradeDialog
          key={tradeFor.id}
          asset={tradeFor}
          onOpenChange={(open) => {
            if (!open) setTradeFor(null);
          }}
        />
      ) : null}

      <InvestmentHistorySheet
        key={historyFor?.id ?? "none"}
        asset={historyFor}
        onClose={() => setHistoryFor(null)}
      />

      {priceFor ? (
        <InvestmentPriceDialog
          key={priceFor.id}
          asset={priceFor}
          onOpenChange={(open) => {
            if (!open) setPriceFor(null);
          }}
        />
      ) : null}

      <ConfirmDialog
        open={archiving !== null}
        onOpenChange={(open) => {
          if (!open) setArchiving(null);
        }}
        title="Archive this investment?"
        description="It leaves your holdings and totals and cannot take new transactions. Its history is kept and you can restore it from the Archived tab."
        confirmLabel="Archive"
        pendingLabel="Archiving…"
        pending={archive.isPending}
        onConfirm={() => {
          if (!archiving) return;
          archive.mutate(archiving.id, {
            onSuccess: () => {
              toast.success(`${archiving.name} archived`);
              setArchiving(null);
            },
            onError: (e) => {
              toast.error(errorMessage(e));
              setArchiving(null);
            },
          });
        }}
      />
    </div>
  );
}
