import { z } from "zod";

export const verificationTimeMs = 120_000;
const storageKey = "skillcheck.premium.checkout";
const checkout = z.object({ ownerId: z.string().min(1), deadline: z.number().int().positive() });
export type PendingCheckout = z.infer<typeof checkout>;

function readCheckout(): PendingCheckout | null {
  try {
    const saved = sessionStorage.getItem(storageKey);
    if (!saved) return null;
    const parsed = checkout.safeParse(JSON.parse(saved));
    if (!parsed.success || parsed.data.deadline > Date.now() + verificationTimeMs) return null;
    return parsed.data;
  } catch {
    return null;
  }
}

export function restoreCheckout(ownerId: string): PendingCheckout | null {
  const saved = readCheckout();
  return saved?.ownerId === ownerId ? saved : null;
}

export function rememberCheckout(checkout: PendingCheckout) {
  sessionStorage.setItem(storageKey, JSON.stringify(checkout));
}

export function forgetCheckout(checkout?: PendingCheckout) {
  const saved = checkout && readCheckout();
  if (checkout && (saved?.ownerId !== checkout.ownerId || saved.deadline !== checkout.deadline)) return;
  try {
    sessionStorage.removeItem(storageKey);
  } catch {
    // Verification still ends in memory if storage is unavailable.
  }
}

export function forgetCheckoutForOtherOwner(ownerId: string) {
  const saved = readCheckout();
  if (saved && saved.ownerId !== ownerId) forgetCheckout(saved);
}
