import { beforeEach, describe, expect, it, vi } from "vitest";
import { externalBrowser, InvalidCheckoutUrl, stripeTestCheckoutUrl } from "./externalBrowser";
import { runningNativePlatform } from "../auth/NativeOAuthPlatform";

const { open, openUrl } = vi.hoisted(() => ({ open: vi.fn(), openUrl: vi.fn() }));
vi.mock("@capacitor/browser", () => ({ Browser: { open } }));
vi.mock("@tauri-apps/plugin-opener", () => ({ openUrl }));
vi.mock("../auth/NativeOAuthPlatform", () => ({ runningNativePlatform: vi.fn() }));

const hosted = "https://checkout.stripe.com/c/pay/cs_test_example#fixture";
const sessionId = "cs_test_example";

describe("Stripe test Checkout destination", () => {
  it("retains the fragment of a Stripe-hosted test URL", () => {
    expect(stripeTestCheckoutUrl(hosted, sessionId)).toBe(hosted);
    expect(stripeTestCheckoutUrl("https://checkout.stripe.com:443/pay/cs_test_example", sessionId)).toBe("https://checkout.stripe.com/pay/cs_test_example");
    expect(stripeTestCheckoutUrl("https://checkout.stripe.com/g/pay/cs_test_example", sessionId)).toBe("https://checkout.stripe.com/g/pay/cs_test_example");
  });

  it.each([
    "http://checkout.stripe.com/c/pay/cs_test_example",
    "//checkout.stripe.com/c/pay/cs_test_example",
    "https://checkout.stripe.com.evil.example/c/pay/cs_test_example",
    "https://evil.example/?url=https://checkout.stripe.com/c/pay/cs_test_example",
    "https://checkout.stripe.com@evil.example/c/pay/cs_test_example",
    "https://user:pass@checkout.stripe.com/c/pay/cs_test_example",
    "https://@checkout.stripe.com/c/pay/cs_test_example",
    "https://checkout.stripe.com:444/c/pay/cs_test_example",
    "https://checkout.stripe.com/c/pay/cs_live_example",
    "https://checkout.stripe.com/g/pay/cs_test_other",
    "https://checkout.stripe.com/c/pay/cs_test_example/../another-page",
    "https://checkout.stripe.com/other",
    "javascript:alert(1)",
  ])("rejects %s", (value) => {
    expect(() => stripeTestCheckoutUrl(value, sessionId)).toThrow(InvalidCheckoutUrl);
  });
});

describe("ExternalBrowser", () => {
  const locationAssign = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    open.mockResolvedValue(undefined);
    openUrl.mockResolvedValue(undefined);
    vi.stubGlobal("window", { location: { assign: locationAssign } });
  });

  it.each([null, "android", "windows"] as const)("opens a valid destination on %s", async (platform) => {
    vi.mocked(runningNativePlatform).mockReturnValue(platform);
    await externalBrowser.openCheckout(hosted, sessionId);
    expect(locationAssign.mock.calls).toEqual(platform === null ? [[hosted]] : []);
    expect(open.mock.calls).toEqual(platform === "android" ? [[{ url: hosted }]] : []);
    expect(openUrl.mock.calls).toEqual(platform === "windows" ? [[hosted]] : []);
  });

  it.each([null, "android", "windows"] as const)("refuses an invalid destination before opening anything on %s", async (platform) => {
    vi.mocked(runningNativePlatform).mockReturnValue(platform);
    await expect(externalBrowser.openCheckout("https://checkout.stripe.com.evil.example/c/pay/cs_test_example", sessionId)).rejects.toThrow(InvalidCheckoutUrl);
    expect(locationAssign).not.toHaveBeenCalled();
    expect(open).not.toHaveBeenCalled();
    expect(openUrl).not.toHaveBeenCalled();
  });

  it.each(["android", "windows"] as const)("propagates a native opener failure on %s", async (platform) => {
    vi.mocked(runningNativePlatform).mockReturnValue(platform);
    const failure = new Error("Browser unavailable");
    (platform === "android" ? open : openUrl).mockRejectedValueOnce(failure);
    await expect(externalBrowser.openCheckout(hosted, sessionId)).rejects.toBe(failure);
  });

  it("does not fall back to web navigation on an unsupported native platform", async () => {
    vi.mocked(runningNativePlatform).mockReturnValue("unsupported");
    await expect(externalBrowser.openCheckout(hosted, sessionId)).rejects.toThrow("unavailable");
    expect(locationAssign).not.toHaveBeenCalled();
  });
});
