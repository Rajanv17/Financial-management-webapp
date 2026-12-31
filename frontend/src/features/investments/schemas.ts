import { z } from "zod";

export const assetTypeSchema = z.enum([
  "stock",
  "etf",
  "mutual_fund",
  "crypto",
  "other",
]);

export const tradeTypeSchema = z.enum(["buy", "sell"]);

// Up to 10 integer digits and 4 decimals, matching the API (Decimal(14,4)).
const PRICE_PATTERN = /^\d{1,10}(\.\d{1,4})?$/;
const PRICE_MESSAGE = "Enter a valid price (max 4 decimals)";

// Up to 12 integer digits and 6 decimals, matching the API (Decimal(18,6)).
const QUANTITY_PATTERN = /^\d{1,12}(\.\d{1,6})?$/;
const QUANTITY_MESSAGE = "Enter a valid quantity (max 6 decimals)";

const dateOnly = /^\d{4}-\d{2}-\d{2}$/;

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

export const tradeFormSchema = z.object({
  type: tradeTypeSchema,
  quantity: z
    .string()
    .trim()
    .regex(QUANTITY_PATTERN, QUANTITY_MESSAGE)
    .refine((v) => Number(v) > 0, "Quantity must be greater than zero"),
  price: z.string().trim().regex(PRICE_PATTERN, PRICE_MESSAGE),
  date: z.string().regex(dateOnly, "Pick a date"),
  note: z.string().trim().max(150, "Note must be at most 150 characters"),
});
