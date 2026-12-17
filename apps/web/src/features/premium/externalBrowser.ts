import { runningNativePlatform } from "../auth/NativeOAuthPlatform";

const checkoutOrigin = "https://checkout.stripe.com";
const testSessionPath = /^\/(?:c\/)?pay\/cs_test_[A-Za-z0-9_]+$/;

export class InvalidCheckoutUrl extends Error {
  constructor() {
    super("Invalid Stripe test Checkout URL.");
    this.name = "InvalidCheckoutUrl";
  }
}

export function stripeTestCheckoutUrl(value: string): string {
  if (!/^https:\/\/checkout\.stripe\.com(?::443)?\//i.test(value)) throw new InvalidCheckoutUrl();
  const url = new URL(value);
  if (url.origin !== checkoutOrigin || url.username || url.password || !testSessionPath.test(url.pathname)) {
    throw new InvalidCheckoutUrl();
  }
  return url.href;
}

export interface ExternalBrowser {
  openCheckout(url: string): Promise<void>;
}

export const externalBrowser: ExternalBrowser = {
  async openCheckout(value) {
    const url = stripeTestCheckoutUrl(value);
    switch (runningNativePlatform()) {
      case "android": {
        const { Browser } = await import("@capacitor/browser");
        await Browser.open({ url });
        return;
      }
      case "windows": {
        const { openUrl } = await import("@tauri-apps/plugin-opener");
        await openUrl(url);
        return;
      }
      case null:
        window.location.assign(url);
        return;
      case "unsupported":
        throw new Error("External Checkout is unavailable on this platform.");
    }
  },
};
