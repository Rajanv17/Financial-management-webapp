-- CreateEnum
CREATE TYPE "InvestmentAssetType" AS ENUM ('stock', 'etf', 'mutual_fund', 'crypto', 'other');

-- CreateEnum
CREATE TYPE "InvestmentTransactionType" AS ENUM ('buy', 'sell');

-- CreateTable
CREATE TABLE "investment_assets" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "symbol" VARCHAR(20),
    "asset_type" "InvestmentAssetType" NOT NULL,
    "current_price" DECIMAL(14,4),
    "price_updated_at" TIMESTAMPTZ(3),
    "is_archived" BOOLEAN NOT NULL DEFAULT false,
    "archived_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "investment_assets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "investment_transactions" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "asset_id" UUID NOT NULL,
    "type" "InvestmentTransactionType" NOT NULL,
    "quantity" DECIMAL(18,6) NOT NULL,
    "price" DECIMAL(14,4) NOT NULL,
    "date" TIMESTAMPTZ(3) NOT NULL,
    "note" VARCHAR(150),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "investment_transactions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "investment_assets_user_id_idx" ON "investment_assets"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "investment_assets_user_id_name_key" ON "investment_assets"("user_id", "name");

-- CreateIndex
CREATE INDEX "investment_transactions_user_id_asset_id_date_idx" ON "investment_transactions"("user_id", "asset_id", "date");

-- AddForeignKey
ALTER TABLE "investment_assets" ADD CONSTRAINT "investment_assets_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "investment_transactions" ADD CONSTRAINT "investment_transactions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "investment_transactions" ADD CONSTRAINT "investment_transactions_asset_id_fkey" FOREIGN KEY ("asset_id") REFERENCES "investment_assets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "investment_transactions"
  ADD CONSTRAINT "investment_transactions_quantity_positive" CHECK ("quantity" > 0),
  ADD CONSTRAINT "investment_transactions_price_non_negative" CHECK ("price" >= 0);
