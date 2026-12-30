export const formatQuantity = (value: number) =>
  value.toLocaleString("en-IN", { maximumFractionDigits: 6 });

export const formatTimestampDate = (iso: string) =>
  new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(iso));
