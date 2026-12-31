import type { z } from "zod";
import type {
  investmentFormSchema,
  priceFormSchema,
  tradeFormSchema,
} from "./schemas";

export type InvestmentFormValues = z.infer<typeof investmentFormSchema>;
export type InvestmentPriceFormValues = z.infer<typeof priceFormSchema>;
export type InvestmentTradeFormValues = z.infer<typeof tradeFormSchema>;

export type InvestmentAssetType =
  | "stock"
  | "etf"
  | "mutual_fund"
  | "crypto"
  | "other";

export type InvestmentTradeType = "buy" | "sell";

export type InvestmentAsset = {
  id: string;
  name: string;
  symbol: string | null;
  assetType: InvestmentAssetType;
  currentPrice: number | null;
  priceUpdatedAt: string | null;
  isArchived: boolean;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type InvestmentHolding = {
  asset: InvestmentAsset;
  quantity: number;
  avgCost: number | null;
  costBasis: number;
  realizedPnl: number;
  currentPrice: number | null;
  currentValue: number | null;
  unrealizedPnl: number | null;
  unrealizedPnlPct: number | null;
};

export type InvestmentSummary = {
  costBasis: number;
  currentValue: number;
  unrealizedPnl: number;
  realizedPnl: number;
  allHoldingsPriced: boolean;
};

export type InvestmentHoldings = {
  holdings: InvestmentHolding[];
  summary: InvestmentSummary;
};

export type InvestmentTrade = {
  id: string;
  assetId: string;
  type: InvestmentTradeType;
  quantity: number;
  price: number;
  date: string;
  note: string | null;
  createdAt: string;
  updatedAt: string;
};

export type InvestmentWritePayload = {
  name: string;
  symbol?: string;
  assetType: InvestmentAssetType;
  currentPrice?: string;
};

export type InvestmentPricePayload = {
  price: string;
};

export type InvestmentTradeWritePayload = {
  type: InvestmentTradeType;
  quantity: string;
  price: string;
  date: string;
  note?: string;
};

export const INVESTMENT_ASSET_TYPE_LABELS: Record<InvestmentAssetType, string> =
  {
    stock: "Stock",
    etf: "ETF",
    mutual_fund: "Mutual fund",
    crypto: "Crypto",
    other: "Other",
  };

export const INVESTMENT_TRADE_TYPE_LABELS: Record<InvestmentTradeType, string> =
  {
    buy: "Buy",
    sell: "Sell",
  };
