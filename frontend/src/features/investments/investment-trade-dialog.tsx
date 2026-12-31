import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useIsMobile } from "@/hooks/use-mobile";
import { toTradePayload } from "./api";
import { useCreateInvestmentTrade } from "./hooks";
import { tradeFormSchema } from "./schemas";
import type {
  InvestmentAsset,
  InvestmentTradeFormValues,
  InvestmentTradeType,
} from "./types";

const todayInputValue = () => {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
};

const emptyValues = (asset: InvestmentAsset): InvestmentTradeFormValues => ({
  type: "buy",
  quantity: "",
  price: asset.currentPrice === null ? "" : String(asset.currentPrice),
  date: todayInputValue(),
  note: "",
});

const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : "Something went wrong";

type Props = {
  asset: InvestmentAsset;
  onOpenChange: (open: boolean) => void;
};

// Render with key={asset.id} so the form resets for each asset.
export function InvestmentTradeDialog({ asset, onOpenChange }: Props) {
  const isMobile = useIsMobile();
  const [serverError, setServerError] = useState<string | null>(null);
  const createTrade = useCreateInvestmentTrade();

  const form = useForm<InvestmentTradeFormValues>({
    resolver: zodResolver(tradeFormSchema),
    defaultValues: emptyValues(asset),
  });
  const { errors } = form.formState;
  const type = useWatch({ control: form.control, name: "type" });

  const submit = form.handleSubmit(async (values) => {
    setServerError(null);
    try {
      await createTrade.mutateAsync({
        id: asset.id,
        input: toTradePayload(values),
      });
      toast.success(
        `${values.type === "buy" ? "Buy" : "Sell"} recorded for ${asset.name}`,
      );
      onOpenChange(false);
    } catch (error) {
      setServerError(errorMessage(error));
    }
  });

  const fieldError = (name: keyof InvestmentTradeFormValues) =>
    errors[name] ? (
      <p id={`trade-${name}-error`} className="text-sm text-destructive">
        {errors[name]?.message}
      </p>
    ) : null;

  const describedBy = (name: keyof InvestmentTradeFormValues) =>
    errors[name] ? `trade-${name}-error` : undefined;

  const fields = (
    <form id="trade-form" onSubmit={submit} className="space-y-4" noValidate>
      <ToggleGroup
        type="single"
        value={type}
        onValueChange={(value) => {
          if (!value || value === type) return;
          form.setValue("type", value as InvestmentTradeType);
        }}
        className="w-full"
        aria-label="Buy or sell"
      >
        <ToggleGroupItem value="buy" className="flex-1">
          Buy
        </ToggleGroupItem>
        <ToggleGroupItem value="sell" className="flex-1">
          Sell
        </ToggleGroupItem>
      </ToggleGroup>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="trade-quantity">Quantity</Label>
          <Input
            id="trade-quantity"
            inputMode="decimal"
            autoFocus
            aria-invalid={!!errors.quantity}
            aria-describedby={describedBy("quantity")}
            {...form.register("quantity")}
          />
          {fieldError("quantity")}
        </div>
        <div className="space-y-2">
          <Label htmlFor="trade-price">Price per unit (₹)</Label>
          <Input
            id="trade-price"
            inputMode="decimal"
            aria-invalid={!!errors.price}
            aria-describedby={describedBy("price")}
            {...form.register("price")}
          />
          {fieldError("price")}
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="trade-date">Date</Label>
        <Input
          id="trade-date"
          type="date"
          max={todayInputValue()}
          aria-invalid={!!errors.date}
          aria-describedby={describedBy("date")}
          {...form.register("date")}
        />
        {fieldError("date")}
      </div>

      <div className="space-y-2">
        <Label htmlFor="trade-note">Note (optional)</Label>
        <Textarea
          id="trade-note"
          rows={2}
          aria-invalid={!!errors.note}
          aria-describedby={describedBy("note")}
          {...form.register("note")}
        />
        {fieldError("note")}
      </div>

      {serverError ? (
        <p role="alert" className="text-sm text-destructive">
          {serverError}
        </p>
      ) : null}
    </form>
  );

  const actions = (
    <>
      <Button
        type="button"
        variant="outline"
        onClick={() => onOpenChange(false)}
        disabled={createTrade.isPending}
      >
        Cancel
      </Button>
      <Button type="submit" form="trade-form" disabled={createTrade.isPending}>
        {createTrade.isPending
          ? "Saving…"
          : type === "buy"
            ? "Record buy"
            : "Record sell"}
      </Button>
    </>
  );

  const title = `${type === "buy" ? "Buy" : "Sell"}: ${asset.name}`;

  if (isMobile) {
    return (
      <Sheet open onOpenChange={onOpenChange}>
        <SheetContent side="bottom" className="max-h-[90vh] overflow-y-auto">
          <SheetHeader>
            <SheetTitle>{title}</SheetTitle>
          </SheetHeader>
          <div className="px-4 pb-2">{fields}</div>
          <SheetFooter className="flex-row justify-end">{actions}</SheetFooter>
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        {fields}
        <DialogFooter>{actions}</DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
