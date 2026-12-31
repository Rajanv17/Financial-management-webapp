import { useState } from "react";
import { useForm } from "react-hook-form";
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
import { useIsMobile } from "@/hooks/use-mobile";
import { useUpdateInvestmentPrice } from "./hooks";
import { priceFormSchema } from "./schemas";
import type { InvestmentAsset, InvestmentPriceFormValues } from "./types";

const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : "Something went wrong";

type Props = {
  asset: InvestmentAsset;
  onOpenChange: (open: boolean) => void;
};

// Render with key={asset.id} so the form resets for each asset.
export function InvestmentPriceDialog({ asset, onOpenChange }: Props) {
  const isMobile = useIsMobile();
  const [serverError, setServerError] = useState<string | null>(null);
  const update = useUpdateInvestmentPrice();

  const form = useForm<InvestmentPriceFormValues>({
    resolver: zodResolver(priceFormSchema),
    defaultValues: {
      price: asset.currentPrice === null ? "" : String(asset.currentPrice),
    },
  });
  const { errors } = form.formState;

  const submit = form.handleSubmit(async (values) => {
    setServerError(null);
    try {
      await update.mutateAsync({
        id: asset.id,
        input: { price: values.price },
      });
      toast.success(`${asset.name} price updated`);
      onOpenChange(false);
    } catch (error) {
      setServerError(errorMessage(error));
    }
  });

  const fields = (
    <form
      id="investment-price-form"
      onSubmit={submit}
      className="space-y-4"
      noValidate
    >
      <div className="space-y-2">
        <Label htmlFor="price-value">Current price per unit (₹)</Label>
        <Input
          id="price-value"
          inputMode="decimal"
          autoFocus
          aria-invalid={!!errors.price}
          aria-describedby={errors.price ? "price-value-error" : undefined}
          {...form.register("price")}
        />
        {errors.price ? (
          <p id="price-value-error" className="text-sm text-destructive">
            {errors.price.message}
          </p>
        ) : (
          <p className="text-xs text-muted-foreground">
            Used to work out current value and gain/loss. It is not a live
            market price.
          </p>
        )}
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
        disabled={update.isPending}
      >
        Cancel
      </Button>
      <Button
        type="submit"
        form="investment-price-form"
        disabled={update.isPending}
      >
        {update.isPending ? "Saving…" : "Save price"}
      </Button>
    </>
  );

  const title = `Set price: ${asset.name}`;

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
