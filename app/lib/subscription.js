const STATUS = {
  trialing: "trialing",
  active: "active",
  past_due: "past_due",
  unpaid: "past_due",
  incomplete: "past_due",
  canceled: "canceled",
  incomplete_expired: "canceled",
  paused: "canceled",
};

/** The user fields that mirror a Stripe subscription. */
export const subscriptionFields = (subscription) => {
  const status = STATUS[subscription.status] ?? "none";
  const endsAt = subscription.ended_at ?? subscription.current_period_end;
  return {
    subscriptionStatus: status,
    subscriptionId: subscription.id,
    priceId: subscription.items?.data?.[0]?.price?.id ?? null,
    subscriptionEndDate: endsAt ? new Date(endsAt * 1000) : null,
    hasSubscription: status === "active" || status === "trialing",
  };
};

/** An old subscription ending must not switch off the one that replaced it. */
export const isOutdated = (user, fields) =>
  Boolean(user.subscriptionId) &&
  user.subscriptionId !== fields.subscriptionId &&
  user.hasSubscription === true &&
  !fields.hasSubscription;
