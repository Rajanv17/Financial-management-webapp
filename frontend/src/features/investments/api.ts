import { api } from "@/lib/api";
import type {
  InvestmentAsset,
  InvestmentFormValues,
  InvestmentHoldings,
  InvestmentPricePayload,
  InvestmentTrade,
  InvestmentTradeFormValues,
  InvestmentTradeWritePayload,
  InvestmentWritePayload,
} from "./types";

const BASE = "/investments";

export const toWritePayload = (
  v: InvestmentFormValues,
): InvestmentWritePayload => ({
  name: v.name,
  symbol: v.symbol || undefined,
  assetType: v.assetType,
  currentPrice: v.currentPrice || undefined,
});

export const toTradePayload = (
  v: InvestmentTradeFormValues,
): InvestmentTradeWritePayload => ({
  type: v.type,
  quantity: v.quantity,
  price: v.price,
  date: v.date,
  note: v.note || undefined,
});

export const fetchInvestmentHoldings = () =>
  api<InvestmentHoldings>(`${BASE}/holdings`);

export const fetchInvestments = (archived = false) =>
  api<InvestmentAsset[]>(`${BASE}?archived=${archived}`);

export const createInvestment = (input: InvestmentWritePayload) =>
  api<InvestmentAsset>(BASE, { method: "POST", body: JSON.stringify(input) });

export const updateInvestmentPrice = (
  id: string,
  input: InvestmentPricePayload,
) =>
  api<InvestmentAsset>(`${BASE}/${id}/price`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });

export const archiveInvestment = (id: string) =>
  api<InvestmentAsset>(`${BASE}/${id}`, { method: "DELETE" });

export const restoreInvestment = (id: string) =>
  api<InvestmentAsset>(`${BASE}/${id}/restore`, { method: "PATCH" });

export const fetchInvestmentTrades = (id: string) =>
  api<InvestmentTrade[]>(`${BASE}/${id}/transactions`);

export const createInvestmentTrade = (
  id: string,
  input: InvestmentTradeWritePayload,
) =>
  api<InvestmentTrade>(`${BASE}/${id}/transactions`, {
    method: "POST",
    body: JSON.stringify(input),
  });

export const deleteInvestmentTrade = (id: string) =>
  api<null>(`${BASE}/transactions/${id}`, { method: "DELETE" });
