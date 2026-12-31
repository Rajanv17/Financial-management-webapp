import { ArrowLeftRight, Archive, History, IndianRupee } from "lucide-react";
import { Money, StatusBadge } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { formatQuantity, formatTimestampDate } from "./format";
import { Pnl } from "./pnl";
import {
  INVESTMENT_ASSET_TYPE_LABELS,
  type InvestmentAsset,
  type InvestmentHolding,
} from "./types";

type Props = {
  holding: InvestmentHolding;
  busy: boolean;
  onTrade: (asset: InvestmentAsset) => void;
  onHistory: (asset: InvestmentAsset) => void;
  onSetPrice: (asset: InvestmentAsset) => void;
  onArchive: (asset: InvestmentAsset) => void;
};

export function HoldingCard({
  holding,
  busy,
  onTrade,
  onHistory,
  onSetPrice,
  onArchive,
}: Props) {
  const { asset } = holding;
  const hasUnits = holding.quantity > 0;

  const footerText = asset.priceUpdatedAt
    ? `Price updated ${formatTimestampDate(asset.priceUpdatedAt)}`
    : "No price set yet";

  return (
    <Card className="gap-0 py-0">
      <CardContent className="space-y-3 p-4 text-sm">
        <div className="space-y-2">
          <p className="truncate text-lg font-semibold text-foreground">
            {asset.name}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge
              label={INVESTMENT_ASSET_TYPE_LABELS[asset.assetType]}
            />
            {asset.symbol ? (
              <span className="text-xs text-muted-foreground">
                {asset.symbol}
              </span>
            ) : null}
            {!hasUnits ? <StatusBadge label="No units held" /> : null}
            {hasUnits && holding.currentPrice === null ? (
              <StatusBadge label="No price set" tone="warning" />
            ) : null}
          </div>
        </div>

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
          <span className="text-muted-foreground">Price per unit</span>
          {holding.currentPrice === null ? (
            "–"
          ) : (
            <Money amount={holding.currentPrice} />
          )}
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

      <div className="flex items-center justify-between gap-2 border-t px-4 py-1.5">
        <span className="truncate text-xs text-muted-foreground">
          {footerText}
        </span>
        <div className="flex shrink-0">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`Buy or sell ${asset.name}`}
            title="Buy / sell"
            disabled={busy}
            onClick={() => onTrade(asset)}
          >
            <ArrowLeftRight />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`Transaction history for ${asset.name}`}
            title="History"
            onClick={() => onHistory(asset)}
          >
            <History />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`Set price for ${asset.name}`}
            title="Set price"
            disabled={busy}
            onClick={() => onSetPrice(asset)}
          >
            <IndianRupee />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`Archive ${asset.name}`}
            title="Archive"
            disabled={busy}
            onClick={() => onArchive(asset)}
          >
            <Archive />
          </Button>
        </div>
      </div>
    </Card>
  );
}
