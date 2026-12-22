import { NativePurchases, PURCHASE_TYPE, type Product, type Transaction } from "@capgo/native-purchases";
import { supabase } from "@/integrations/supabase/client";
import { storeKind } from "@/lib/platform";

/**
 * Google Play subscriptions (Android app only).
 *
 * Order matters: buy without acknowledging, send the token to the server, the server checks it
 * with the Google Play Developer API, credits the account and acknowledges the purchase itself.
 * Google refunds a purchase that nobody acknowledges within 3 days.
 */

export type Tier = "basic" | "pro" | "elite";

export const PLAY_PRODUCTS: Record<Tier, string> = {
  basic: "pride_basic",
  pro: "pride_pro",
  elite: "pride_elite",
};

/** Base plan id of every subscription in Play Console. */
export const PLAY_BASE_PLAN = "monthly";

const VERIFY_URL = "https://n8n.aibyteconsult.com/webhook/pride-play";
const PACKAGE_NAME = "com.aibyteconsult.pride";

export const billingAvailable = storeKind === "play";

export interface SupporterStatus {
  tier: Tier;
  product_id: string;
  state: string;
  auto_renewing: boolean;
  expires_at: string;
}

export interface VerifyResult {
  ok: boolean;
  tier?: Tier;
  state?: string;
  expires_at?: string;
  credited?: number;
  error?: string;
}

/** Store prices (localised by Google) for the three subscriptions, keyed by product id. */
export async function loadPlayProducts(): Promise<Record<string, Product>> {
  if (!billingAvailable) return {};
  const { isBillingSupported } = await NativePurchases.isBillingSupported();
  if (!isBillingSupported) return {};
  const { products } = await NativePurchases.getProducts({
    productIdentifiers: Object.values(PLAY_PRODUCTS),
    productType: PURCHASE_TYPE.SUBS,
  });
  const out: Record<string, Product> = {};
  for (const p of products) {
    // one entry per base plan / offer: keep the plain monthly base plan
    const id = p.planIdentifier || p.identifier;
    if (!out[id] || !p.offerId) out[id] = p;
  }
  return out;
}

async function verify(purchaseToken: string, productId: string): Promise<VerifyResult> {
  const res = await fetch(VERIFY_URL, {
    method: "POST",
    headers: { "Content-Type": "text/plain" },
    body: JSON.stringify({ token: purchaseToken, productId }),
  });
  let data: VerifyResult;
  try {
    data = (await res.json()) as VerifyResult;
  } catch {
    data = { ok: false, error: `http_${res.status}` };
  }
  return data;
}

function tokenOf(t: Transaction): string | undefined {
  return t.purchaseToken || t.transactionId || undefined;
}

// While the Google Play sheet is open its own purchase is confirmed by buySubscription()
let buying = false;

/** Buy a subscription for the signed-in user and have the server confirm it. */
export async function buySubscription(tier: Tier, userId: string): Promise<VerifyResult> {
  const productId = PLAY_PRODUCTS[tier];
  buying = true;
  try {
    const t = await NativePurchases.purchaseProduct({
      productIdentifier: productId,
      planIdentifier: PLAY_BASE_PLAN,
      productType: PURCHASE_TYPE.SUBS,
      // Google keeps this with the purchase: the server credits exactly this account
      appAccountToken: userId,
      autoAcknowledgePurchases: false,
    });
    const token = tokenOf(t);
    if (!token) return { ok: false, error: "no_token" };
    // Google already took the payment: a lost connection here is "pending", not "failed"
    return await verify(token, productId).catch((e): VerifyResult => ({ ok: false, error: String(e) }));
  } finally {
    buying = false;
  }
}

/** Fired on window when a purchase was confirmed outside the support page. */
export const SUPPORTER_CHANGED = "pride:supporter-changed";

let confirming = false;

/**
 * Confirm purchases the server has not heard of: Android may close the app behind the Google Play
 * sheet, or the phone may be offline. Runs on start, on return to the app and when back online.
 */
export async function confirmOpenPurchases(): Promise<void> {
  if (!billingAvailable || buying || confirming) return;
  confirming = true;
  try {
    const { purchases } = await NativePurchases.getPurchases({ productType: PURCHASE_TYPE.SUBS });
    // "1" is PURCHASED; a pending payment has nothing to confirm yet
    const open = purchases.filter((p) => p.isAcknowledged === false && p.purchaseState === "1");
    for (const p of open) {
      const token = tokenOf(p);
      if (token && (await verify(token, p.productIdentifier)).ok) window.dispatchEvent(new Event(SUPPORTER_CHANGED));
    }
  } catch (e) {
    // the next start or return to the app tries again
    console.error("Purchase check failed:", e);
  } finally {
    confirming = false;
  }
}

/** Send every subscription Google Play knows on this device to the server again (restore / retry). */
export async function syncPlayPurchases(): Promise<VerifyResult[]> {
  if (!billingAvailable) return [];
  const { purchases } = await NativePurchases.getPurchases({ productType: PURCHASE_TYPE.SUBS });
  const results: VerifyResult[] = [];
  for (const p of purchases) {
    const token = tokenOf(p);
    if (!token) continue;
    try {
      results.push(await verify(token, p.productIdentifier));
    } catch (e) {
      results.push({ ok: false, error: String(e) });
    }
  }
  return results;
}

/** Current Google Play supporter tier of the signed-in user, or null. */
export async function getSupporterStatus(): Promise<SupporterStatus | null> {
  const { data, error } = await (supabase.rpc as unknown as (
    fn: string,
  ) => Promise<{ data: SupporterStatus | null; error: unknown }>)("my_play_supporter");
  if (error) return null;
  return data ?? null;
}

/** Google Play's own page where the user cancels or changes the subscription. */
export function manageSubscriptionUrl(productId?: string): string {
  const q = new URLSearchParams({ package: PACKAGE_NAME });
  if (productId) q.set("sku", productId);
  return `https://play.google.com/store/account/subscriptions?${q.toString()}`;
}
