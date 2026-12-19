-- =============================================================================
-- ZIBONBABA.COM — PROMPT 03 FINANCIAL FOUNDATION MIGRATION (20261220010000)
-- Strictly additive & idempotent. Zero DROP TABLE or DELETE statements.
-- =============================================================================

-- 1. Live schema drift alignment: Review (already exists in live Supabase)
CREATE TABLE IF NOT EXISTS "Review" (
  "id"         TEXT NOT NULL,
  "userId"     TEXT,
  "productId"  TEXT,
  "name"       TEXT NOT NULL,
  "role"       TEXT NOT NULL DEFAULT 'Verified Buyer',
  "rating"     INTEGER NOT NULL DEFAULT 5,
  "comment"    TEXT NOT NULL,
  "isApproved" BOOLEAN NOT NULL DEFAULT true,
  "isFeatured" BOOLEAN NOT NULL DEFAULT true,
  "avatar"     TEXT,
  "createdAt"  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Review_pkey" PRIMARY KEY ("id")
);

-- 2. Dedicated Payment table (server-verified, idempotent, decimal-safe)
CREATE TABLE IF NOT EXISTS "Payment" (
  "id"                   TEXT NOT NULL,
  "idempotencyKey"       TEXT NOT NULL,
  "orderId"              TEXT NOT NULL,
  "userId"               TEXT,
  "method"               TEXT NOT NULL,
  "provider"             TEXT NOT NULL,
  "gatewayTransactionId" TEXT,
  "amount"               DECIMAL(14,2) NOT NULL,
  "currency"             TEXT NOT NULL DEFAULT 'BDT',
  "status"               TEXT NOT NULL DEFAULT 'PENDING',
  "verifiedServerSide"   BOOLEAN NOT NULL DEFAULT false,
  "gatewayResponse"      TEXT,
  "verifiedAt"           TIMESTAMP(3),
  "createdAt"            TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"            TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Payment_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "Payment_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "Payment_idempotencyKey_key" ON "Payment"("idempotencyKey");
CREATE UNIQUE INDEX IF NOT EXISTS "Payment_gatewayTransactionId_key" ON "Payment"("gatewayTransactionId");
CREATE INDEX IF NOT EXISTS "Payment_orderId_idx" ON "Payment"("orderId");
CREATE INDEX IF NOT EXISTS "Payment_status_idx" ON "Payment"("status");
CREATE INDEX IF NOT EXISTS "Payment_method_idx" ON "Payment"("method");

-- 3. PaymentRefund table (partial & full refund tracking)
CREATE TABLE IF NOT EXISTS "PaymentRefund" (
  "id"               TEXT NOT NULL,
  "idempotencyKey"   TEXT NOT NULL,
  "paymentId"        TEXT NOT NULL,
  "orderId"          TEXT NOT NULL,
  "orderItemId"      TEXT,
  "refundType"       TEXT NOT NULL DEFAULT 'FULL',
  "amount"           DECIMAL(14,2) NOT NULL,
  "currency"         TEXT NOT NULL DEFAULT 'BDT',
  "reason"           TEXT NOT NULL,
  "status"           TEXT NOT NULL DEFAULT 'PENDING',
  "gatewayRefundRef" TEXT,
  "requestedById"    TEXT,
  "approvedById"     TEXT,
  "processedAt"      TIMESTAMP(3),
  "createdAt"        TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"        TIMESTAMP(3) NOT NULL,
  CONSTRAINT "PaymentRefund_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "PaymentRefund_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "Payment"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "PaymentRefund_idempotencyKey_key" ON "PaymentRefund"("idempotencyKey");
CREATE INDEX IF NOT EXISTS "PaymentRefund_paymentId_idx" ON "PaymentRefund"("paymentId");
CREATE INDEX IF NOT EXISTS "PaymentRefund_orderId_idx" ON "PaymentRefund"("orderId");
CREATE INDEX IF NOT EXISTS "PaymentRefund_status_idx" ON "PaymentRefund"("status");

-- 4. DeliveryStatusHistory table (immutable courier transition timeline)
CREATE TABLE IF NOT EXISTS "DeliveryStatusHistory" (
  "id"                   TEXT NOT NULL,
  "deliveryAssignmentId" TEXT NOT NULL,
  "previousStatus"       TEXT NOT NULL,
  "newStatus"            TEXT NOT NULL,
  "changedById"          TEXT,
  "changedByRole"        TEXT,
  "reason"               TEXT,
  "latitude"             DOUBLE PRECISION,
  "longitude"            DOUBLE PRECISION,
  "createdAt"            TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "DeliveryStatusHistory_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "DeliveryStatusHistory_deliveryAssignmentId_fkey" FOREIGN KEY ("deliveryAssignmentId") REFERENCES "DeliveryAssignment"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "DeliveryStatusHistory_deliveryAssignmentId_idx" ON "DeliveryStatusHistory"("deliveryAssignmentId");
CREATE INDEX IF NOT EXISTS "DeliveryStatusHistory_createdAt_idx" ON "DeliveryStatusHistory"("createdAt");
