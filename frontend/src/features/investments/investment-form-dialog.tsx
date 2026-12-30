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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useIsMobile } from "@/hooks/use-mobile";
import { toWritePayload } from "./api";
import { useCreateInvestment } from "./hooks";
import { investmentFormSchema } from "./schemas";
import {
  INVESTMENT_ASSET_TYPE_LABELS,
  type InvestmentAssetType,
  type InvestmentFormValues,
} from "./types";

const emptyValues = (): InvestmentFormValues => ({
  name: "",
  symbol: "",
  assetType: "stock",
  currentPrice: "",
});

const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : "Something went wrong";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function InvestmentFormDialog({ open, onOpenChange }: Props) {
  const isMobile = useIsMobile();
  const [serverError, setServerError] = useState<string | null>(null);
  const create = useCreateInvestment();

  const form = useForm<InvestmentFormValues>({
    resolver: zodResolver(investmentFormSchema),
    defaultValues: emptyValues(),
  });
  const { errors } = form.formState;
  const assetType = useWatch({ control: form.control, name: "assetType" });

  const submit = form.handleSubmit(async (values) => {
    setServerError(null);
    try {
      await create.mutateAsync(toWritePayload(values));
      toast.success("Investment added");
      onOpenChange(false);
    } catch (error) {
      setServerError(errorMessage(error));
    }
  });

  const fieldError = (name: keyof InvestmentFormValues) =>
    errors[name] ? (
      <p id={`inv-${name}-error`} className="text-sm text-destructive">
        {errors[name]?.message}
      </p>
    ) : null;

  const describedBy = (name: keyof InvestmentFormValues) =>
    errors[name] ? `inv-${name}-error` : undefined;

  const fields = (
    <form
      id="investment-form"
      onSubmit={submit}
      className="space-y-4"
      noValidate
    >
      <div className="space-y-2">
        <Label htmlFor="inv-name">Name</Label>
        <Input
          id="inv-name"
          placeholder="e.g. Nifty 50 Index Fund"
          aria-invalid={!!errors.name}
          aria-describedby={describedBy("name")}
          {...form.register("name")}
        />
        {fieldError("name")}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="inv-type">Type</Label>
          <Select
            value={assetType}
            onValueChange={(value) =>
              form.setValue("assetType", value as InvestmentAssetType, {
                shouldValidate: true,
              })
            }
          >
            <SelectTrigger id="inv-type" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {(
                Object.keys(
                  INVESTMENT_ASSET_TYPE_LABELS,
                ) as InvestmentAssetType[]
              ).map((type) => (
                <SelectItem key={type} value={type}>
                  {INVESTMENT_ASSET_TYPE_LABELS[type]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="inv-symbol">Symbol (optional)</Label>
          <Input
            id="inv-symbol"
            placeholder="e.g. NIFTYBEES"
            aria-invalid={!!errors.symbol}
            aria-describedby={describedBy("symbol")}
            {...form.register("symbol")}
          />
          {fieldError("symbol")}
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="inv-price">Current price per unit (₹, optional)</Label>
        <Input
          id="inv-price"
          inputMode="decimal"
          aria-invalid={!!errors.currentPrice}
          aria-describedby={describedBy("currentPrice")}
          {...form.register("currentPrice")}
        />
        {fieldError("currentPrice")}
        <p className="text-xs text-muted-foreground">
          Used to work out current value and gain/loss. You can set or change it
          later.
        </p>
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
        disabled={create.isPending}
      >
        Cancel
      </Button>
      <Button type="submit" form="investment-form" disabled={create.isPending}>
        {create.isPending ? "Saving…" : "Add investment"}
      </Button>
    </>
  );

  if (isMobile) {
    return (
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent side="bottom" className="max-h-[90vh] overflow-y-auto">
          <SheetHeader>
            <SheetTitle>Add investment</SheetTitle>
          </SheetHeader>
          <div className="px-4 pb-2">{fields}</div>
          <SheetFooter className="flex-row justify-end">{actions}</SheetFooter>
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add investment</DialogTitle>
        </DialogHeader>
        {fields}
        <DialogFooter>{actions}</DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
