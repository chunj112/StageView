import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { HttpError } from "../../middleware/errors.js";

const result = z.enum([
  "SUCCEEDED",
  "FAILED",
  "PROCESSING",
  "TIMED_OUT",
  "CANCELLED",
]);
const externalId = z.string().regex(/^[A-Za-z0-9_-]{12,100}$/);
export const notificationInput = z
  .object({
    deliveryId: externalId,
    paymentId: z.guid(),
    orderId: z.guid(),
    transactionRef: externalId,
    amount: z.number().int().min(0).max(9999999999999),
    currency: z.string().regex(/^[A-Z]{3}$/),
    result,
  })
  .strict();
export type Notification = z.infer<typeof notificationInput>;
export const mockScenario = z.enum([
  ...result.options,
  "WRONG_AMOUNT",
  "WRONG_ORDER",
  "DUPLICATE",
  "PROVIDER_TIMEOUT",
]);
export type MockScenario = z.infer<typeof mockScenario>;
export interface PaymentRequest {
  id: string;
  orderId: string;
  amount: number;
}
export interface PaymentSnapshot extends PaymentRequest {
  status: string;
  transactionRef?: string;
}
export interface PaymentProvider {
  create(request: PaymentRequest): Promise<PaymentSnapshot>;
  getStatus(request: PaymentSnapshot): Promise<string>;
  verifyWebhook(body: unknown, signature?: string): Promise<Notification>;
  cancel?(request: PaymentSnapshot): Promise<string>;
}

export function verifyHexSignature(
  expected: string,
  supplied: string | undefined,
) {
  if (
    !supplied ||
    !/^[a-f0-9]{64}$/i.test(supplied) ||
    !timingSafeEqual(Buffer.from(expected, "hex"), Buffer.from(supplied, "hex"))
  )
    throw new HttpError(400, "INVALID_SIGNATURE");
}

export class MockPaymentProvider implements PaymentProvider {
  constructor(private readonly key: string) {}
  async create(request: PaymentRequest) {
    return { ...request, status: "PENDING" };
  }
  async getStatus(request: PaymentSnapshot) {
    return request.status;
  }
  sign(notification: Notification) {
    return createHmac("sha256", this.key)
      .update("mock-payment:v1:")
      .update(JSON.stringify(notificationInput.parse(notification)))
      .digest("hex");
  }
  async verifyWebhook(body: unknown, signature?: string) {
    const notification = notificationInput.parse(body);
    verifyHexSignature(this.sign(notification), signature);
    return notification;
  }
  async cancel(request: PaymentSnapshot) {
    return request.status === "SUCCEEDED" ? request.status : "CANCELLED";
  }
}
