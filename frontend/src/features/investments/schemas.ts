import { z } from "zod";

export const assetTypeSchema = z.enum([
  "stock",
  "etf",
  "mutual_fund",
  "crypto",
  "other",
]);

const PRICE_PATTERN = /^\d{1,10}(\.\d{1,4})?$/;
const PRICE_MESSAGE = "Enter a valid price (max 4 decimals)";

export const investmentFormSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100),
  symbol: z.string().trim().max(20, "Symbol must be at most 20 characters"),
  assetType: assetTypeSchema,
  currentPrice: z
    .string()
    .trim()
    .refine((v) => v === "" || PRICE_PATTERN.test(v), PRICE_MESSAGE),
});

export const priceFormSchema = z.object({
  price: z.string().trim().regex(PRICE_PATTERN, PRICE_MESSAGE),
});
