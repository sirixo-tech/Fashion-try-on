import { describe, expect, it, vi } from "vitest";

import { PaymentGatewayTestsService } from "./payment-gateway-tests.service.js";

describe("PaymentGatewayTestsService", () => {
  it("does not automatically reconcile expired payment tests", async () => {
    const findMany = vi.fn().mockResolvedValue([]);
    const service = new PaymentGatewayTestsService(
      { platformPaymentTest: { findMany } } as never,
      {} as never,
    );

    await service.reconcileDue();

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          expiresAt: { gt: expect.any(Date) },
        }),
      }),
    );
  });
});
