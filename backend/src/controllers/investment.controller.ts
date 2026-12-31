import { Response } from "express";
import { prisma } from "../config";
import { AuthenticatedRequest } from "../middlewares";
import {
  ApiError,
  ApiResponse,
  optionalString,
  optionalQueryString,
  parseDate,
  parseDecimal,
  parseEnum,
  requireId,
  requireString,
} from "../utils";
import {
  createInvestmentAsset,
  createInvestmentTransaction,
  deleteInvestmentTransaction,
  getInvestmentHoldings,
  setInvestmentAssetPrice,
} from "../services";
import {
  InvestmentAssetType,
  InvestmentTransactionType,
} from "../generated/prisma/enums";
import {
  InvestmentAsset,
  InvestmentTransaction,
  Prisma,
} from "../generated/prisma/client";

const ASSET_TYPES = Object.values(InvestmentAssetType);
const TRANSACTION_TYPES = Object.values(InvestmentTransactionType);

// Column sizes: quantity Decimal(18,6), price Decimal(14,4).
const QUANTITY_RULES = { maxIntDigits: 12, maxDecimals: 6 };
const PRICE_RULES = { maxIntDigits: 10, maxDecimals: 4, allowZero: true };

const requireUserId = (req: AuthenticatedRequest): string => {
  const userId = req.user?.id;
  if (!userId) {
    throw new ApiError(401, "Unauthorized request");
  }
  return userId;
};

const num = (value: Prisma.Decimal | null): number | null =>
  value === null ? null : value.toNumber();

const serializeAsset = (asset: InvestmentAsset) => ({
  ...asset,
  currentPrice: num(asset.currentPrice),
});

const serializeTransaction = (row: InvestmentTransaction) => ({
  ...row,
  quantity: row.quantity.toNumber(),
  price: row.price.toNumber(),
});

const createInvestment = async (req: AuthenticatedRequest, res: Response) => {
  const userId = requireUserId(req);
  const body = req.body;

  const name = requireString(body.name, "Name", 100);
  const symbol = optionalString(body.symbol, "Symbol", 20);
  const assetType = parseEnum(body.assetType, ASSET_TYPES, "Asset type");
  const currentPrice =
    body.currentPrice === undefined || body.currentPrice === null
      ? undefined
      : parseDecimal(body.currentPrice, "Current price", PRICE_RULES);

  const asset = await createInvestmentAsset(userId, {
    name,
    symbol,
    assetType,
    currentPrice,
  });

  return res
    .status(201)
    .json(
      new ApiResponse(
        201,
        serializeAsset(asset),
        "Investment created successfully",
      ),
    );
};

const fetchInvestments = async (req: AuthenticatedRequest, res: Response) => {
  const userId = requireUserId(req);
  const archivedParam = optionalQueryString(req.query.archived, "archived");
  if (
    archivedParam !== undefined &&
    archivedParam !== "true" &&
    archivedParam !== "false"
  ) {
    throw new ApiError(400, "archived must be true or false");
  }

  const assets = await prisma.investmentAsset.findMany({
    where: { userId, isArchived: archivedParam === "true" },
    orderBy: { name: "asc" },
  });

  return res
    .status(200)
    .json(
      new ApiResponse(
        200,
        assets.map(serializeAsset),
        "Investments fetched successfully",
      ),
    );
};

const fetchInvestmentHoldings = async (
  req: AuthenticatedRequest,
  res: Response,
) => {
  const userId = requireUserId(req);
  const { holdings, summary } = await getInvestmentHoldings(userId);

  return res.status(200).json(
    new ApiResponse(
      200,
      {
        holdings: holdings.map((holding) => ({
          asset: serializeAsset(holding.asset),
          quantity: holding.quantity.toNumber(),
          avgCost: num(holding.avgCost),
          costBasis: holding.costBasis.toNumber(),
          realizedPnl: holding.realizedPnl.toNumber(),
          currentPrice: num(holding.currentPrice),
          currentValue: num(holding.currentValue),
          unrealizedPnl: num(holding.unrealizedPnl),
          unrealizedPnlPct: num(holding.unrealizedPnlPct),
        })),
        summary: {
          costBasis: summary.costBasis.toNumber(),
          currentValue: summary.currentValue.toNumber(),
          unrealizedPnl: summary.unrealizedPnl.toNumber(),
          realizedPnl: summary.realizedPnl.toNumber(),
          allHoldingsPriced: summary.allHoldingsPriced,
        },
      },
      "Investment holdings fetched successfully",
    ),
  );
};

const updateInvestmentPrice = async (
  req: AuthenticatedRequest,
  res: Response,
) => {
  const userId = requireUserId(req);
  const id = requireId(req.params.id, "Investment id");
  const price = parseDecimal(req.body.price, "Price", PRICE_RULES);

  const asset = await setInvestmentAssetPrice(userId, id, price);

  return res
    .status(200)
    .json(
      new ApiResponse(
        200,
        serializeAsset(asset),
        "Investment price updated successfully",
      ),
    );
};

const archiveInvestment = async (req: AuthenticatedRequest, res: Response) => {
  const userId = requireUserId(req);
  const id = requireId(req.params.id, "Investment id");

  const existing = await prisma.investmentAsset.findFirst({
    where: { id, userId, isArchived: false },
  });
  if (!existing) {
    throw new ApiError(404, "Investment not found");
  }

  const asset = await prisma.investmentAsset.update({
    where: { id },
    data: { isArchived: true, archivedAt: new Date() },
  });

  return res
    .status(200)
    .json(
      new ApiResponse(
        200,
        serializeAsset(asset),
        "Investment archived successfully",
      ),
    );
};

const restoreInvestment = async (req: AuthenticatedRequest, res: Response) => {
  const userId = requireUserId(req);
  const id = requireId(req.params.id, "Investment id");

  const existing = await prisma.investmentAsset.findFirst({
    where: { id, userId, isArchived: true },
  });
  if (!existing) {
    throw new ApiError(404, "Archived investment not found");
  }

  const asset = await prisma.investmentAsset.update({
    where: { id },
    data: { isArchived: false, archivedAt: null },
  });

  return res
    .status(200)
    .json(
      new ApiResponse(
        200,
        serializeAsset(asset),
        "Investment restored successfully",
      ),
    );
};

const fetchInvestmentTrades = async (
  req: AuthenticatedRequest,
  res: Response,
) => {
  const userId = requireUserId(req);
  const id = requireId(req.params.id, "Investment id");

  const asset = await prisma.investmentAsset.findFirst({
    where: { id, userId },
    select: { id: true },
  });
  if (!asset) {
    throw new ApiError(404, "Investment not found");
  }

  const rows = await prisma.investmentTransaction.findMany({
    where: { userId, assetId: id },
    orderBy: [{ date: "desc" }, { createdAt: "desc" }],
  });

  return res
    .status(200)
    .json(
      new ApiResponse(
        200,
        rows.map(serializeTransaction),
        "Investment transactions fetched successfully",
      ),
    );
};

const createInvestmentTrade = async (
  req: AuthenticatedRequest,
  res: Response,
) => {
  const userId = requireUserId(req);
  const assetId = requireId(req.params.id, "Investment id");
  const body = req.body;

  const type = parseEnum(body.type, TRANSACTION_TYPES, "Type");
  const quantity = parseDecimal(body.quantity, "Quantity", QUANTITY_RULES);
  const price = parseDecimal(body.price, "Price", PRICE_RULES);
  const date = parseDate(body.date, "Date");
  const note = optionalString(body.note, "Note", 150);

  const transaction = await createInvestmentTransaction(userId, {
    assetId,
    type,
    quantity,
    price,
    date,
    note,
  });

  return res
    .status(201)
    .json(
      new ApiResponse(
        201,
        serializeTransaction(transaction),
        "Investment transaction created successfully",
      ),
    );
};

const deleteInvestmentTrade = async (
  req: AuthenticatedRequest,
  res: Response,
) => {
  const userId = requireUserId(req);
  const id = requireId(req.params.id, "Transaction id");

  await deleteInvestmentTransaction(userId, id);

  return res
    .status(200)
    .json(
      new ApiResponse(200, null, "Investment transaction deleted successfully"),
    );
};

export {
  createInvestment,
  fetchInvestments,
  fetchInvestmentHoldings,
  updateInvestmentPrice,
  archiveInvestment,
  restoreInvestment,
  fetchInvestmentTrades,
  createInvestmentTrade,
  deleteInvestmentTrade,
};
