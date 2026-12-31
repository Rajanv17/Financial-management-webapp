import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  archiveInvestment,
  createInvestment,
  createInvestmentTrade,
  deleteInvestmentTrade,
  fetchInvestmentHoldings,
  fetchInvestments,
  fetchInvestmentTrades,
  restoreInvestment,
  updateInvestmentPrice,
} from "./api";
import type {
  InvestmentPricePayload,
  InvestmentTradeWritePayload,
} from "./types";

export const investmentKeys = {
  all: ["investments"] as const,
  holdings: () => [...investmentKeys.all, "holdings"] as const,
  list: (archived: boolean) =>
    [...investmentKeys.all, "list", { archived }] as const,
  trades: (id: string) => [...investmentKeys.all, "trades", id] as const,
};

export const useInvestmentHoldings = () =>
  useQuery({
    queryKey: investmentKeys.holdings(),
    queryFn: fetchInvestmentHoldings,
  });

export const useInvestments = (archived = false) =>
  useQuery({
    queryKey: investmentKeys.list(archived),
    queryFn: () => fetchInvestments(archived),
  });

export const useInvestmentTrades = (id: string | null) =>
  useQuery({
    queryKey: investmentKeys.trades(id ?? ""),
    queryFn: () => fetchInvestmentTrades(id as string),
    enabled: id !== null,
  });

function useInvestmentMutation<TVars, TData>(
  fn: (vars: TVars) => Promise<TData>,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: investmentKeys.all }),
  });
}

export const useCreateInvestment = () =>
  useInvestmentMutation(createInvestment);

export const useUpdateInvestmentPrice = () =>
  useInvestmentMutation(
    ({ id, input }: { id: string; input: InvestmentPricePayload }) =>
      updateInvestmentPrice(id, input),
  );

export const useArchiveInvestment = () =>
  useInvestmentMutation(archiveInvestment);

export const useRestoreInvestment = () =>
  useInvestmentMutation(restoreInvestment);

export const useCreateInvestmentTrade = () =>
  useInvestmentMutation(
    ({ id, input }: { id: string; input: InvestmentTradeWritePayload }) =>
      createInvestmentTrade(id, input),
  );

export const useDeleteInvestmentTrade = () =>
  useInvestmentMutation(deleteInvestmentTrade);
