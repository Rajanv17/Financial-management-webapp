import { Prisma } from "../generated/prisma/client";
import {
  InvestmentAssetType,
  InvestmentTransactionType,
} from "../generated/prisma/enums";
import { prisma } from "../config";
import { ApiError } from "../utils";
import {
  calculateHolding,
  OversellError,
  type HoldingTxn,
} from "./investment-calc";

const Decimal = Prisma.Decimal;
type Tx = Prisma.TransactionClient;
type DecimalInput = string | number | Prisma.Decimal;

export interface CreateInvestmentAssetInput {
  name: string;
  symbol?: string | null;
  assetType: InvestmentAssetType;
  currentPrice?: DecimalInput;
}

export interface CreateInvestmentTransactionInput {
  assetId: string;
  type: InvestmentTransactionType;
  quantity: DecimalInput;
  price: DecimalInput;
  date: Date;
  note?: string | null;
}

const txnSelect = {
  id: true,
  type: true,
  quantity: true,
  price: true,
  date: true,
  createdAt: true,
} as const;

async function lockAsset(tx: Tx, userId: string, assetId: string) {
  const rows = await tx.$queryRaw<{ id: string; is_archived: boolean }[]>`
    SELECT id, is_archived FROM investment_assets
    WHERE id = ${assetId}::uuid AND user_id = ${userId}::uuid
    FOR UPDATE`;

  const asset = rows[0];
  if (!asset) throw new ApiError(404, "Investment asset not found");
  return { isArchived: asset.is_archived };
}

function assertNoOversell(txns: HoldingTxn[]) {
  try {
    calculateHolding(txns, null);
  } catch (error) {
    if (error instanceof OversellError) {
      throw new ApiError(400, error.message);
    }
    throw error;
  }
}

async function createInvestmentAsset(
  userId: string,
  input: CreateInvestmentAssetInput,
) {
  const price =
    input.currentPrice !== undefined ? new Decimal(input.currentPrice) : null;

  try {
    return await prisma.investmentAsset.create({
      data: {
        userId,
        name: input.name,
        symbol: input.symbol ?? null,
        assetType: input.assetType,
        currentPrice: price,
        priceUpdatedAt: price ? new Date() : null,
      },
    });
  } catch (error: any) {
    if (error?.code === "P2002") {
      throw new ApiError(400, "An investment with this name already exists");
    }
    throw error;
  }
}

async function setInvestmentAssetPrice(
  userId: string,
  assetId: string,
  price: DecimalInput,
) {
  const { count } = await prisma.investmentAsset.updateMany({
    where: { id: assetId, userId, isArchived: false },
    data: { currentPrice: new Decimal(price), priceUpdatedAt: new Date() },
  });
  if (count === 0) throw new ApiError(404, "Investment asset not found");

  return prisma.investmentAsset.findFirstOrThrow({
    where: { id: assetId, userId },
  });
}

async function createInvestmentTransaction(
  userId: string,
  input: CreateInvestmentTransactionInput,
) {
  return prisma.$transaction(async (tx) => {
    const asset = await lockAsset(tx, userId, input.assetId);
    if (asset.isArchived) {
      throw new ApiError(400, "Investment is archived");
    }

    const existing = await tx.investmentTransaction.findMany({
      where: { userId, assetId: input.assetId },
      select: txnSelect,
    });

    const candidate: HoldingTxn = {
      type: input.type,
      quantity: new Decimal(input.quantity),
      price: new Decimal(input.price),
      date: input.date,
      createdAt: new Date(),
    };
    assertNoOversell([...existing, candidate]);

    return tx.investmentTransaction.create({
      data: {
        userId,
        assetId: input.assetId,
        type: input.type,
        quantity: candidate.quantity,
        price: candidate.price,
        date: input.date,
        note: input.note ?? null,
      },
    });
  });
}

async function deleteInvestmentTransaction(
  userId: string,
  transactionId: string,
) {
  await prisma.$transaction(async (tx) => {
    const target = await tx.investmentTransaction.findFirst({
      where: { id: transactionId, userId },
      select: { id: true, assetId: true },
    });
    if (!target) throw new ApiError(404, "Investment transaction not found");

    await lockAsset(tx, userId, target.assetId);

    const remaining = await tx.investmentTransaction.findMany({
      where: { userId, assetId: target.assetId, id: { not: target.id } },
      select: txnSelect,
    });
    assertNoOversell(remaining);

    await tx.investmentTransaction.delete({ where: { id: target.id } });
  });
}

async function getInvestmentHoldings(userId: string) {
  const assets = await prisma.investmentAsset.findMany({
    where: { userId, isArchived: false },
    orderBy: { name: "asc" },
    include: { transactions: { select: txnSelect } },
  });

  const holdings = assets.map(({ transactions, ...asset }) => ({
    asset,
    ...calculateHolding(transactions, asset.currentPrice),
  }));

  const sum = (pick: (h: (typeof holdings)[number]) => Prisma.Decimal | null) =>
    holdings.reduce((acc, h) => acc.add(pick(h) ?? 0), new Decimal(0));

  const summary = {
    costBasis: sum((h) => h.costBasis),
    currentValue: sum((h) => h.currentValue),
    unrealizedPnl: sum((h) => h.unrealizedPnl),
    realizedPnl: sum((h) => h.realizedPnl),
    allHoldingsPriced: holdings
      .filter((h) => h.quantity.gt(0))
      .every((h) => h.currentPrice !== null),
  };

  return { holdings, summary };
}

export {
  createInvestmentAsset,
  createInvestmentTransaction,
  deleteInvestmentTransaction,
  getInvestmentHoldings,
  setInvestmentAssetPrice,
};
