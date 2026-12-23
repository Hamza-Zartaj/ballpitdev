/**
 * Runs `handle` unless this Stripe event was already processed.
 * An event is recorded only after `handle` succeeds, so Stripe's retry of a failed one still runs.
 *
 * shortcut: two copies arriving at the same moment both run, which is harmless while handlers
 * only set state. Use a transaction if one ever adds or sends something.
 */
export async function handleOnce(db, eventId, handle) {
  const ref = db.collection("stripeEvents").doc(eventId);
  if ((await ref.get()).exists) return false;

  await handle();
  await ref.set({ processedAt: new Date() });
  return true;
}
