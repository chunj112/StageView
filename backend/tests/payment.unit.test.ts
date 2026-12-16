import { randomUUID } from "node:crypto";
import { expect, it, vi } from "vitest";
import { environment } from "../src/config/environment.js";
import {
  MockPaymentProvider,
  type Notification,
} from "../src/modules/payments/provider.js";
import { PayOSPaymentProvider } from "../src/modules/payments/payos.js";

const local = { id: randomUUID(), orderId: randomUUID(), amount: 950000 };
const notice: Notification = {
  deliveryId: randomUUID(),
  paymentId: local.id,
  orderId: local.orderId,
  transactionRef: randomUUID(),
  amount: local.amount,
  currency: "VND",
  result: "SUCCEEDED",
};

it("accepts the signed normalized mock delivery and rejects a changed amount", async () => {
  const provider = new MockPaymentProvider(randomUUID());
  const signature = provider.sign(notice);
  await expect(provider.verifyWebhook(notice, signature)).resolves.toEqual(
    notice,
  );
  await expect(
    provider.verifyWebhook({ ...notice, amount: 1 }, signature),
  ).rejects.toMatchObject({ code: "INVALID_SIGNATURE" });
});

it("gates the mock to the test database and rejects mock and payOS modes in production", () => {
  const config = {
    STAGEVIEW_SQL_DATABASE: "STAGEVIEW_DB_PHASE07_TEST",
    NODE_ENV: "production",
    PAYMENT_PROVIDER: "mock",
    STAGEVIEW_MOCK_WEBHOOK_KEY: randomUUID(),
  };
  expect(() => environment(config)).toThrow();
  expect(() => environment({ ...config, PAYMENT_PROVIDER: "payos" })).toThrow();
  expect(() =>
    environment({
      ...config,
      STAGEVIEW_SQL_DATABASE: "STAGEVIEW_DB",
      NODE_ENV: "test",
    }),
  ).toThrow();
});

it("uses only the SDK-verified payOS fields in the isolated adapter", async () => {
  const providerSdk = {
    paymentRequests: {
      create: vi.fn(async () => ({
        paymentLinkId: "fake_link",
        checkoutUrl: "https://example.test/checkout",
        status: "PENDING",
      })),
      get: vi.fn(async () => ({ status: "PAID" })),
      cancel: vi.fn(async () => ({ status: "CANCELLED" })),
    },
    webhooks: {
      verify: vi.fn(async () => ({
        orderCode: 123,
        amount: local.amount,
        currency: "VND",
        code: "00",
        reference: "fake-reference",
        paymentLinkId: "fake_link",
      })),
    },
  };
  const resolve = vi.fn(async () => local);
  const remember = vi.fn(async () => {});
  const adapter = new PayOSPaymentProvider(
    providerSdk,
    {
      codeFor: async () => 123,
      find: async () => "fake_link",
      resolve,
      remember,
    },
    "https://example.test/return",
    "https://example.test/cancel",
  );
  const request = await adapter.create(local);
  expect(request.providerLinkId).toBe("fake_link");
  expect(remember).toHaveBeenCalledWith(local, 123, "fake_link");
  expect(await adapter.getStatus(request)).toBe("SUCCEEDED");
  expect(await adapter.cancel(request)).toBe("CANCELLED");
  const signed = await adapter.verifyWebhook({ amount: 1 });
  expect(signed.amount).toBe(local.amount);
  expect(signed.orderId).toBe(local.orderId);
  expect(resolve).toHaveBeenCalledWith(123, "fake_link");
  providerSdk.webhooks.verify.mockRejectedValueOnce(
    new Error("Test signature mismatch"),
  );
  await expect(adapter.verifyWebhook({})).rejects.toMatchObject({
    code: "INVALID_SIGNATURE",
  });
});
