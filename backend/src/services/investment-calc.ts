import { Prisma } from "../generated/prisma/client";

const Decimal = Prisma.Decimal;
type Dec = Prisma.Decimal;
const ZERO = new Decimal(0);
const HALF_UP = Decimal.ROUND_HALF_UP;

export type HoldingTxn = {
  type: "buy" | "sell";
  quantity: Dec;
  price: Dec;
  date: Date;
  createdAt: Date;
};

export class OversellError extends Error {
  constructor(
    public readonly available: Dec,
    public readonly attempted: Dec,
  ) {
    super(
      `Cannot sell ${attempted.toString()}; only ${available.toString()} held at that point`,
    );
  }
}

export type Holding = {
  quantity: Dec;
  avgCost: Dec | null;
  costBasis: Dec;
  realizedPnl: Dec;
  currentPrice: Dec | null;
  currentValue: Dec | null;
  unrealizedPnl: Dec | null;
  unrealizedPnlPct: Dec | null;
};

/**
 * Weighted-average-cost holding from a list of buy/sell transactions.
 * Replays in date order (createdAt breaks ties). Throws OversellError if
 * quantity would ever go negative, so it doubles as the validation rule.
 */
export function calculateHolding(
  txns: HoldingTxn[],
  currentPrice: Dec | null,
): Holding {
  const sorted = [...txns].sort(
    (a, b) =>
      a.date.getTime() - b.date.getTime() ||
      a.createdAt.getTime() - b.createdAt.getTime(),
  );

  let qty = ZERO;
  let cost = ZERO;
  let realized = ZERO;

  for (const t of sorted) {
    if (t.type === "buy") {
      qty = qty.add(t.quantity);
      cost = cost.add(t.quantity.mul(t.price));
    } else {
      if (t.quantity.gt(qty)) throw new OversellError(qty, t.quantity);
      const removed = cost.mul(t.quantity).div(qty);
      realized = realized.add(t.quantity.mul(t.price)).sub(removed);
      qty = qty.sub(t.quantity);
      cost = cost.sub(removed);
      if (qty.isZero()) cost = ZERO; // avoid residual dust
    }
  }

  const currentValue = currentPrice ? qty.mul(currentPrice) : null;
  const unrealized = currentValue ? currentValue.sub(cost) : null;
  const pct = unrealized && cost.gt(0) ? unrealized.div(cost).mul(100) : null;

  return {
    quantity: qty,
    avgCost: qty.isZero() ? null : cost.div(qty).toDecimalPlaces(4, HALF_UP),
    costBasis: cost.toDecimalPlaces(2, HALF_UP),
    realizedPnl: realized.toDecimalPlaces(2, HALF_UP),
    currentPrice,
    currentValue: currentValue
      ? currentValue.toDecimalPlaces(2, HALF_UP)
      : null,
    unrealizedPnl: unrealized ? unrealized.toDecimalPlaces(2, HALF_UP) : null,
    unrealizedPnlPct: pct ? pct.toDecimalPlaces(2, HALF_UP) : null,
  };
}
