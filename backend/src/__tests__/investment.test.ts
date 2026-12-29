import { describe, expect, it } from "vitest";
import { prisma } from "../config";
import {
  createInvestmentAsset,
  createInvestmentTransaction,
  deleteInvestmentTransaction,
  getInvestmentHoldings,
  setInvestmentAssetPrice,
} from "../services";
import { registerUser } from "./helpers";

const newUserId = async () => (await registerUser()).user.id as string;

const day = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

const trade = (
  userId: string,
  assetId: string,
  type: "buy" | "sell",
  quantity: number,
  price: number,
  date: string,
) =>
  createInvestmentTransaction(userId, {
    assetId,
    type,
    quantity,
    price,
    date: day(date),
  });

describe("investment assets", () => {
  it("rejects a duplicate asset name for the same user", async () => {
    const userId = await newUserId();
    await createInvestmentAsset(userId, {
      name: "Nifty 50 Index Fund",
      assetType: "mutual_fund",
    });

    await expect(
      createInvestmentAsset(userId, {
        name: "Nifty 50 Index Fund",
        assetType: "etf",
      }),
    ).rejects.toMatchObject({
      statusCode: 400,
      message: "An investment with this name already exists",
    });
  });

  it("allows the same asset name for different users", async () => {
    const userA = await newUserId();
    const userB = await newUserId();

    await createInvestmentAsset(userA, { name: "Gold ETF", assetType: "etf" });
    const second = await createInvestmentAsset(userB, {
      name: "Gold ETF",
      assetType: "etf",
    });

    expect(second.userId).toBe(userB);
  });
});

describe("investment transactions", () => {
  it("rejects selling more than is held", async () => {
    const userId = await newUserId();
    const asset = await createInvestmentAsset(userId, {
      name: "Test Fund",
      assetType: "mutual_fund",
    });
    await trade(userId, asset.id, "buy", 10, 100, "2026-01-01");

    await expect(
      trade(userId, asset.id, "sell", 11, 100, "2026-01-02"),
    ).rejects.toMatchObject({ statusCode: 400 });
    expect(
      await prisma.investmentTransaction.count({ where: { userId } }),
    ).toBe(1);
  });

  it("rejects a backdated sell that predates the first buy", async () => {
    const userId = await newUserId();
    const asset = await createInvestmentAsset(userId, {
      name: "Backdate Stock",
      assetType: "stock",
    });
    await trade(userId, asset.id, "buy", 10, 100, "2026-01-05");

    await expect(
      trade(userId, asset.id, "sell", 5, 100, "2026-01-03"),
    ).rejects.toMatchObject({ statusCode: 400 });
  });

  it("lets only one of two concurrent sells succeed", async () => {
    const userId = await newUserId();
    const asset = await createInvestmentAsset(userId, {
      name: "Race Stock",
      assetType: "stock",
    });
    await trade(userId, asset.id, "buy", 10, 100, "2026-01-01");

    const results = await Promise.allSettled([
      trade(userId, asset.id, "sell", 6, 100, "2026-01-02"),
      trade(userId, asset.id, "sell", 6, 100, "2026-01-02"),
    ]);

    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const rejected = results.find(
      (r): r is PromiseRejectedResult => r.status === "rejected",
    );
    expect(rejected?.reason).toMatchObject({ statusCode: 400 });

    const { holdings } = await getInvestmentHoldings(userId);
    expect(holdings[0].quantity.toString()).toBe("4");
  });

  it("blocks deleting a buy that a later sell depends on", async () => {
    const userId = await newUserId();
    const asset = await createInvestmentAsset(userId, {
      name: "Dependent Stock",
      assetType: "stock",
    });
    const buy = await trade(userId, asset.id, "buy", 10, 100, "2026-01-01");
    const sell = await trade(userId, asset.id, "sell", 5, 100, "2026-01-02");

    await expect(
      deleteInvestmentTransaction(userId, buy.id),
    ).rejects.toMatchObject({ statusCode: 400 });

    await deleteInvestmentTransaction(userId, sell.id);
    await deleteInvestmentTransaction(userId, buy.id);
    expect(
      await prisma.investmentTransaction.count({ where: { userId } }),
    ).toBe(0);
  });

  it("returns 404 when the asset belongs to another user", async () => {
    const owner = await newUserId();
    const other = await newUserId();
    const asset = await createInvestmentAsset(owner, {
      name: "Private Stock",
      assetType: "stock",
    });

    await expect(
      trade(other, asset.id, "buy", 1, 100, "2026-01-01"),
    ).rejects.toMatchObject({ statusCode: 404 });
  });

  it("returns 404 when deleting another user's transaction", async () => {
    const owner = await newUserId();
    const other = await newUserId();
    const asset = await createInvestmentAsset(owner, {
      name: "Owner Stock",
      assetType: "stock",
    });
    const buy = await trade(owner, asset.id, "buy", 1, 100, "2026-01-01");

    await expect(
      deleteInvestmentTransaction(other, buy.id),
    ).rejects.toMatchObject({ statusCode: 404 });
  });

  it("rejects new transactions on an archived asset", async () => {
    const userId = await newUserId();
    const asset = await createInvestmentAsset(userId, {
      name: "Old Fund",
      assetType: "mutual_fund",
    });
    await prisma.investmentAsset.update({
      where: { id: asset.id },
      data: { isArchived: true },
    });

    await expect(
      trade(userId, asset.id, "buy", 1, 100, "2026-01-01"),
    ).rejects.toMatchObject({
      statusCode: 400,
      message: "Investment is archived",
    });
  });

  it("is enforced by the database: quantity must be greater than zero", async () => {
    const userId = await newUserId();
    const asset = await createInvestmentAsset(userId, {
      name: "Check Constraint Stock",
      assetType: "stock",
    });

    await expect(
      prisma.investmentTransaction.create({
        data: {
          userId,
          assetId: asset.id,
          type: "buy",
          quantity: 0,
          price: 100,
          date: day("2026-01-01"),
        },
      }),
    ).rejects.toThrow();
  });
});

describe("getInvestmentHoldings", () => {
  it("totals priced holdings and flags unpriced ones", async () => {
    const userId = await newUserId();
    const priced = await createInvestmentAsset(userId, {
      name: "Priced Stock",
      assetType: "stock",
      currentPrice: 140,
    });
    const unpriced = await createInvestmentAsset(userId, {
      name: "Unpriced Fund",
      assetType: "mutual_fund",
    });
    await trade(userId, priced.id, "buy", 10, 100, "2026-01-01");
    await trade(userId, unpriced.id, "buy", 1, 50, "2026-01-01");

    const first = await getInvestmentHoldings(userId);
    expect(first.holdings).toHaveLength(2);
    expect(first.summary.costBasis.toString()).toBe("1050");
    expect(first.summary.currentValue.toString()).toBe("1400");
    expect(first.summary.unrealizedPnl.toString()).toBe("400");
    expect(first.summary.allHoldingsPriced).toBe(false);

    await setInvestmentAssetPrice(userId, unpriced.id, 60);

    const second = await getInvestmentHoldings(userId);
    expect(second.summary.currentValue.toString()).toBe("1460");
    expect(second.summary.unrealizedPnl.toString()).toBe("410");
    expect(second.summary.allHoldingsPriced).toBe(true);
  });

  it("leaves archived assets out", async () => {
    const userId = await newUserId();
    const asset = await createInvestmentAsset(userId, {
      name: "Archived Stock",
      assetType: "stock",
    });
    await prisma.investmentAsset.update({
      where: { id: asset.id },
      data: { isArchived: true },
    });

    const { holdings } = await getInvestmentHoldings(userId);
    expect(holdings).toHaveLength(0);
  });

  it("only returns the user's own holdings", async () => {
    const userA = await newUserId();
    const userB = await newUserId();
    const asset = await createInvestmentAsset(userA, {
      name: "A's Stock",
      assetType: "stock",
    });
    await trade(userA, asset.id, "buy", 1, 100, "2026-01-01");

    expect((await getInvestmentHoldings(userB)).holdings).toHaveLength(0);
    expect((await getInvestmentHoldings(userA)).holdings).toHaveLength(1);
  });

  it("rejects a price update for another user's asset", async () => {
    const owner = await newUserId();
    const other = await newUserId();
    const asset = await createInvestmentAsset(owner, {
      name: "Owner Fund",
      assetType: "mutual_fund",
    });

    await expect(
      setInvestmentAssetPrice(other, asset.id, 10),
    ).rejects.toMatchObject({ statusCode: 404 });
  });
});
