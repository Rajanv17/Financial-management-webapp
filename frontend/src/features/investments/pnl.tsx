import { Money } from "@/components/shared";

export function Pnl({ amount }: { amount: number }) {
  if (amount === 0) return <Money amount={0} />;
  return amount > 0 ? (
    <Money amount={amount} type="income" />
  ) : (
    <Money amount={Math.abs(amount)} type="expense" />
  );
}
