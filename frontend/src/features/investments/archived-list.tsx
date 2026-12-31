import { RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { EmptyState, StatusBadge } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { formatTimestampDate } from "./format";
import { useInvestments, useRestoreInvestment } from "./hooks";
import { INVESTMENT_ASSET_TYPE_LABELS, type InvestmentAsset } from "./types";

const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : "Something went wrong";

export function ArchivedInvestments() {
  const query = useInvestments(true);
  const restore = useRestoreInvestment();

  const handleRestore = (asset: InvestmentAsset) =>
    restore.mutate(asset.id, {
      onSuccess: () => toast.success(`${asset.name} restored`),
      onError: (e) => toast.error(errorMessage(e)),
    });

  if (query.isPending) {
    return (
      <div
        className="grid gap-4 md:grid-cols-2 xl:grid-cols-3"
        aria-busy="true"
        aria-label="Loading archived investments"
      >
        {[0, 1].map((i) => (
          <div key={i} className="h-28 animate-pulse rounded-xl bg-muted" />
        ))}
      </div>
    );
  }

  if (query.isError) {
    return (
      <EmptyState
        title="Could not load archived investments"
        description={errorMessage(query.error)}
        action={
          <Button type="button" onClick={() => query.refetch()}>
            Try again
          </Button>
        }
      />
    );
  }

  if (query.data.length === 0) {
    return (
      <EmptyState
        title="No archived investments"
        description="Investments you archive appear here and can be restored."
      />
    );
  }

  return (
    <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {query.data.map((asset) => (
        <li key={asset.id}>
          <Card className="gap-0 py-0">
            <CardContent className="space-y-3 p-4">
              <div className="space-y-2">
                <p className="truncate font-semibold text-foreground">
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
                </div>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-muted-foreground">
                  {asset.archivedAt
                    ? `Archived ${formatTimestampDate(asset.archivedAt)}`
                    : "Archived"}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={restore.isPending}
                  onClick={() => handleRestore(asset)}
                >
                  <RotateCcw />
                  Restore
                </Button>
              </div>
            </CardContent>
          </Card>
        </li>
      ))}
    </ul>
  );
}
