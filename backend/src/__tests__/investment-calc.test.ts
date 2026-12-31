import { describe, it, expect } from "vitest";
import { Prisma } from "../generated/prisma/client";
import { calculateHolding, OversellError, type HoldingTxn } from "../services";

const D = (v: Prisma.Decimal.Value) => new Prisma.Decimal(v);
let n = 0;
const t = (
  type: "buy" | "sell",
  q: number,
  p: number,
  date: string,
): HoldingTxn => ({
  type,
  quantity: D(q),
  price: D(p),
  date: new Date(date),
  createdAt: new Date(1_700_000_000_000 + n++),
});

describe("calculateHolding (weighted average cost)", () => {
  it("computes avg cost, realized and unrealized P/L", () => {
    const h = calculateHolding(
      [
        t("buy", 10, 100, "2026-01-01"),
        t("buy", 10, 120, "2026-01-02"),
        t("sell", 5, 130, "2026-01-03"),
      ],
      D(140),
    );
    expect(h.quantity.toString()).toBe("15");
    expect(h.avgCost?.toString()).toBe("110");
    expect(h.costBasis.toString()).toBe("1650");
    expect(h.realizedPnl.toString()).toBe("100");
    expect(h.currentValue?.toString()).toBe("2100");
    expect(h.unrealizedPnl?.toString()).toBe("450");
    expect(h.unrealizedPnlPct?.toString()).toBe("27.27");
  });

  it("closing a position leaves zero cost and null avgCost", () => {
    const h = calculateHolding(
      [t("buy", 10, 100, "2026-01-01"), t("sell", 10, 150, "2026-01-02")],
      null,
    );
    expect(h.quantity.isZero()).toBe(true);
    expect(h.costBasis.isZero()).toBe(true);
    expect(h.avgCost).toBeNull();
    expect(h.realizedPnl.toString()).toBe("500");
  });

  it("returns null value fields when no price is set", () => {
    const h = calculateHolding([t("buy", 1, 100, "2026-01-01")], null);
    expect(h.currentValue).toBeNull();
    expect(h.unrealizedPnl).toBeNull();
  });

  it("rejects selling more than held", () => {
    expect(() =>
      calculateHolding(
        [t("buy", 10, 100, "2026-01-01"), t("sell", 11, 100, "2026-01-02")],
        null,
      ),
    ).toThrow(OversellError);
  });

  it("rejects a backdated sell that predates the buy", () => {
    expect(() =>
      calculateHolding(
        [t("buy", 10, 100, "2026-01-05"), t("sell", 5, 100, "2026-01-03")],
        null,
      ),
    ).toThrow(OversellError);
  });
});
