import { useState } from "react";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  ConfirmDialog,
  ErrorState,
  Money,
  StatusBadge,
} from "@/components/shared";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { formatCreatedAt, formatQuantity, formatTradeDate } from "./format";
import { useDeleteInvestmentTrade, useInvestmentTrades } from "./hooks";
import type { InvestmentAsset, InvestmentTrade } from "./types";

type Props = {
  asset: InvestmentAsset | null;
  onClose: () => void;
};

const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : "Something went wrong";

function TradeRow({
  trade,
  busy,
  onDelete,
}: {
  trade: InvestmentTrade;
  busy: boolean;
  onDelete: (trade: InvestmentTrade) => void;
}) {
  return (
    <li className="space-y-1 rounded-lg border p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <StatusBadge
              label={trade.type === "buy" ? "Buy" : "Sell"}
              tone={trade.type === "buy" ? "income" : "expense"}
            />
            <span className="font-medium text-foreground">
              {formatTradeDate(trade.date)}
            </span>
          </div>
          <p className="text-sm text-muted-foreground">
            {formatQuantity(trade.quantity)} units at{" "}
            <Money amount={trade.price} /> each
          </p>
          <p className="font-medium tabular-nums text-foreground">
            <Money amount={trade.quantity * trade.price} />
          </p>
          {trade.note ? (
            <p className="text-sm text-muted-foreground">{trade.note}</p>
          ) : null}
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Delete transaction"
          title="Delete"
          disabled={busy}
          onClick={() => onDelete(trade)}
        >
          <Trash2 />
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">
        Added {formatCreatedAt(trade.createdAt)}
      </p>
    </li>
  );
}

export function InvestmentHistorySheet({ asset, onClose }: Props) {
  // The parent keys this component by asset id, so state resets per asset.
  const [removing, setRemoving] = useState<InvestmentTrade | null>(null);
  const query = useInvestmentTrades(asset?.id ?? null);
  const deleteTrade = useDeleteInvestmentTrade();

  const handleDelete = () => {
    if (!removing) return;
    deleteTrade.mutate(removing.id, {
      onSuccess: () => {
        toast.success("Transaction deleted");
        setRemoving(null);
      },
      onError: (error) => {
        toast.error(errorMessage(error));
        setRemoving(null);
      },
    });
  };

  const renderBody = () => {
    if (query.isPending) {
      return (
        <ul className="space-y-3" aria-busy="true" aria-label="Loading history">
          {[0, 1, 2].map((i) => (
            <li key={i} className="h-24 animate-pulse rounded-lg bg-muted" />
          ))}
        </ul>
      );
    }

    if (query.isError) {
      return (
        <ErrorState
          message={errorMessage(query.error)}
          onRetry={() => query.refetch()}
          className="py-10"
        />
      );
    }

    if (query.data.length === 0) {
      return (
        <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
          No buys or sells recorded yet.
        </p>
      );
    }

    return (
      <ul className="space-y-3">
        {query.data.map((trade) => (
          <TradeRow
            key={trade.id}
            trade={trade}
            busy={deleteTrade.isPending}
            onDelete={setRemoving}
          />
        ))}
      </ul>
    );
  };

  return (
    <>
      <Sheet open={asset !== null} onOpenChange={(open) => !open && onClose()}>
        <SheetContent side="right" className="flex w-full flex-col sm:max-w-md">
          <SheetHeader>
            <SheetTitle>{asset?.name ?? "Transactions"}</SheetTitle>
            <SheetDescription>
              Every buy and sell recorded for this investment.
            </SheetDescription>
          </SheetHeader>
          <div className="flex-1 overflow-y-auto px-4 pb-4">{renderBody()}</div>
        </SheetContent>
      </Sheet>

      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(open) => {
          if (!open) setRemoving(null);
        }}
        title="Delete this transaction?"
        description="This can't be undone. It's blocked if a later sell depends on the units it added."
        confirmLabel="Delete"
        pendingLabel="Deleting…"
        pending={deleteTrade.isPending}
        onConfirm={handleDelete}
      />
    </>
  );
}
