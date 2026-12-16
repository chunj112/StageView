import { createHash } from "node:crypto";
import { HttpError } from "../../middleware/errors.js";
import {
  notificationInput,
  type PaymentProvider,
  type PaymentRequest,
  type PaymentSnapshot,
} from "./provider.js";

// Inject the official @payos/node client at a future, explicitly authorized entry point.
interface PayOSClient {
  paymentRequests: {
    create(input: {
      orderCode: number;
      amount: number;
      description: string;
      returnUrl: string;
      cancelUrl: string;
    }): Promise<{ paymentLinkId: string; checkoutUrl: string; status: string }>;
    get(id: string): Promise<{ status: string }>;
    cancel(id: string): Promise<{ status: string }>;
  };
  webhooks: {
    verify(
      body: unknown,
    ): Promise<{
      orderCode: number;
      amount: number;
      reference: string;
      currency: string;
      code: string;
      paymentLinkId: string;
    }>;
  };
}
interface Mapping {
  codeFor(request: PaymentRequest): Promise<number>;
  remember(
    request: PaymentRequest,
    orderCode: number,
    linkId: string,
  ): Promise<void>;
  find(local: PaymentRequest): Promise<string>;
  resolve(orderCode: number, linkId: string): Promise<PaymentRequest>;
}
export class PayOSPaymentProvider implements PaymentProvider {
  constructor(
    private readonly client: PayOSClient,
    private readonly mapping: Mapping,
    private readonly returnUrl: string,
    private readonly cancelUrl: string,
  ) {}
  async create(request: PaymentRequest) {
    const orderCode = await this.mapping.codeFor(request);
    const link = await this.client.paymentRequests.create({
      orderCode,
      amount: request.amount,
      description: "StageView " + orderCode,
      returnUrl: this.returnUrl,
      cancelUrl: this.cancelUrl,
    });
    await this.mapping.remember(request, orderCode, link.paymentLinkId);
    return {
      ...request,
      status: this.normalize(link.status),
      providerLinkId: link.paymentLinkId,
      checkoutUrl: link.checkoutUrl,
    };
  }
  async getStatus(request: PaymentSnapshot) {
    return this.normalize(
      (await this.client.paymentRequests.get(await this.mapping.find(request)))
        .status,
    );
  }
  async cancel(request: PaymentSnapshot) {
    return this.normalize(
      (
        await this.client.paymentRequests.cancel(
          await this.mapping.find(request),
        )
      ).status,
    );
  }
  async verifyWebhook(body: unknown) {
    let verified: Awaited<ReturnType<PayOSClient["webhooks"]["verify"]>>;
    try {
      verified = await this.client.webhooks.verify(body);
    } catch {
      throw new HttpError(400, "INVALID_SIGNATURE");
    }
    const local = await this.mapping.resolve(
      verified.orderCode,
      verified.paymentLinkId,
    );
    const digest = (value: string) =>
      createHash("sha256").update(value).digest("hex");
    return notificationInput.parse({
      deliveryId: digest(
        verified.paymentLinkId + ":" + verified.reference + ":" + verified.code,
      ),
      paymentId: local.id,
      orderId: local.orderId,
      transactionRef: digest(verified.reference),
      amount: verified.amount,
      currency: verified.currency,
      result: verified.code === "00" ? "SUCCEEDED" : "FAILED",
    });
  }
  private normalize(status: string) {
    if (status === "PAID") return "SUCCEEDED";
    if (status === "EXPIRED") return "TIMED_OUT";
    if (status === "CANCELED" || status === "CANCELLED") return "CANCELLED";
    if (status === "PROCESSING") return "PROCESSING";
    if (status === "FAILED") return "FAILED";
    return "PENDING";
  }
}
