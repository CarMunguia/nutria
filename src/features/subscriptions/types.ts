export type SubscriptionPlan = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  price_monthly: number | string | null;
  price_yearly: number | string | null;
  currency: string | null;
};

export type BillingInterval = "monthly" | "yearly";

export function planPrice(
  plan: SubscriptionPlan,
  interval: BillingInterval
): number | null {
  const rawPrice =
    interval === "yearly" ? plan.price_yearly : plan.price_monthly;
  if (rawPrice === null) return null;
  const price = Number(rawPrice);
  return Number.isFinite(price) ? price : null;
}

export function formatPlanPrice(
  amount: number,
  currency: string | null
): string {
  return new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: currency && /^[A-Z]{3}$/.test(currency) ? currency : "MXN",
    maximumFractionDigits: 2,
  }).format(amount);
}
