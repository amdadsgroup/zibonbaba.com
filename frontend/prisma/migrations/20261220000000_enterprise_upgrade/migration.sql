-- =============================================================================
-- ZIBONBABA.COM — ENTERPRISE UPGRADE MIGRATION (20261220000000)
-- Strictly additive: does not drop or modify any existing tables or records.
-- =============================================================================

-- 1. Persistent Platform Settings
CREATE TABLE IF NOT EXISTS "PlatformSetting" (
  "id"          TEXT NOT NULL,
  "key"         TEXT NOT NULL,
  "value"       TEXT NOT NULL,
  "group"       TEXT NOT NULL DEFAULT 'GENERAL',
  "description" TEXT,
  "updatedById" TEXT,
  "createdAt"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"   TIMESTAMP(3) NOT NULL,
  CONSTRAINT "PlatformSetting_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "PlatformSetting_key_key" ON "PlatformSetting"("key");
CREATE INDEX IF NOT EXISTS "PlatformSetting_group_idx" ON "PlatformSetting"("group");

-- 2. Hierarchy Positions (Globally consistent position-based commission)
CREATE TABLE IF NOT EXISTS "HierarchyPosition" (
  "id"                      TEXT NOT NULL,
  "code"                    TEXT NOT NULL,
  "name"                    TEXT NOT NULL,
  "levelOrder"              INTEGER NOT NULL,
  "globalCommissionRate"    DECIMAL(8,4) NOT NULL DEFAULT 0.0000,
  "isEligibleForCommission" BOOLEAN NOT NULL DEFAULT true,
  "isActive"                BOOLEAN NOT NULL DEFAULT true,
  "description"             TEXT,
  "scheduledRate"           DECIMAL(8,4),
  "scheduledEffectiveAt"    TIMESTAMP(3),
  "createdAt"               TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"               TIMESTAMP(3) NOT NULL,
  CONSTRAINT "HierarchyPosition_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "HierarchyPosition_code_key" ON "HierarchyPosition"("code");
CREATE INDEX IF NOT EXISTS "HierarchyPosition_levelOrder_idx" ON "HierarchyPosition"("levelOrder");
CREATE INDEX IF NOT EXISTS "HierarchyPosition_isActive_idx" ON "HierarchyPosition"("isActive");

-- 3. Hierarchy Commission History
CREATE TABLE IF NOT EXISTS "HierarchyCommissionHistory" (
  "id"           TEXT NOT NULL,
  "positionId"   TEXT NOT NULL,
  "previousRate" DECIMAL(8,4) NOT NULL,
  "newRate"      DECIMAL(8,4) NOT NULL,
  "effectiveAt"  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "reason"       TEXT,
  "changedById"  TEXT,
  "createdAt"    TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "HierarchyCommissionHistory_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "HierarchyCommissionHistory_positionId_fkey" FOREIGN KEY ("positionId") REFERENCES "HierarchyPosition"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "HierarchyCommissionHistory_positionId_idx" ON "HierarchyCommissionHistory"("positionId");
CREATE INDEX IF NOT EXISTS "HierarchyCommissionHistory_effectiveAt_idx" ON "HierarchyCommissionHistory"("effectiveAt");

-- 4. Hierarchy Members
CREATE TABLE IF NOT EXISTS "HierarchyMember" (
  "id"         TEXT NOT NULL,
  "memberCode" TEXT NOT NULL,
  "userId"     TEXT NOT NULL,
  "positionId" TEXT NOT NULL,
  "parentId"   TEXT,
  "status"     TEXT NOT NULL DEFAULT 'ACTIVE',
  "joinedAt"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt"  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"  TIMESTAMP(3) NOT NULL,
  CONSTRAINT "HierarchyMember_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "HierarchyMember_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "HierarchyMember_positionId_fkey" FOREIGN KEY ("positionId") REFERENCES "HierarchyPosition"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "HierarchyMember_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "HierarchyMember"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "HierarchyMember_memberCode_key" ON "HierarchyMember"("memberCode");
CREATE UNIQUE INDEX IF NOT EXISTS "HierarchyMember_userId_key" ON "HierarchyMember"("userId");
CREATE INDEX IF NOT EXISTS "HierarchyMember_positionId_idx" ON "HierarchyMember"("positionId");
CREATE INDEX IF NOT EXISTS "HierarchyMember_parentId_idx" ON "HierarchyMember"("parentId");
CREATE INDEX IF NOT EXISTS "HierarchyMember_status_idx" ON "HierarchyMember"("status");

-- 5. Hierarchy Transfer Audit Logs
CREATE TABLE IF NOT EXISTS "HierarchyTransferLog" (
  "id"                 TEXT NOT NULL,
  "memberId"           TEXT NOT NULL,
  "previousParentId"   TEXT,
  "newParentId"        TEXT,
  "previousPositionId" TEXT,
  "newPositionId"      TEXT,
  "reason"             TEXT NOT NULL,
  "authorizedById"     TEXT NOT NULL,
  "createdAt"          TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "HierarchyTransferLog_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "HierarchyTransferLog_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "HierarchyMember"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "HierarchyTransferLog_memberId_idx" ON "HierarchyTransferLog"("memberId");
CREATE INDEX IF NOT EXISTS "HierarchyTransferLog_createdAt_idx" ON "HierarchyTransferLog"("createdAt");

-- 6. Commission Calculation Policy (Super Admin controlled; liveSettlementEnabled defaults to FALSE)
CREATE TABLE IF NOT EXISTS "CommissionPolicy" (
  "id"                    TEXT NOT NULL,
  "policyKey"             TEXT NOT NULL DEFAULT 'DEFAULT',
  "calculationBasis"      TEXT NOT NULL DEFAULT 'ITEM_SUBTOTAL',
  "calculationOrder"      TEXT NOT NULL DEFAULT 'VENDOR_THEN_HIERARCHY',
  "hierarchyDeductedFrom" TEXT NOT NULL DEFAULT 'PLATFORM_MARGIN',
  "referralCodeRequired"  BOOLEAN NOT NULL DEFAULT false,
  "maxUplineLevels"       INTEGER NOT NULL DEFAULT 10,
  "liveSettlementEnabled" BOOLEAN NOT NULL DEFAULT false,
  "approvedById"          TEXT,
  "approvedAt"            TIMESTAMP(3),
  "notes"                 TEXT,
  "updatedAt"             TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CommissionPolicy_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "CommissionPolicy_policyKey_key" ON "CommissionPolicy"("policyKey");

-- 7. Hierarchy Commission Records
CREATE TABLE IF NOT EXISTS "HierarchyCommissionRecord" (
  "id"                TEXT NOT NULL,
  "idempotencyKey"    TEXT NOT NULL,
  "orderId"           TEXT NOT NULL,
  "orderItemId"       TEXT,
  "memberId"          TEXT NOT NULL,
  "positionId"        TEXT NOT NULL,
  "levelDistance"     INTEGER NOT NULL DEFAULT 1,
  "calculationBasis"  TEXT NOT NULL,
  "baseAmount"        DECIMAL(14,2) NOT NULL,
  "appliedRate"       DECIMAL(8,4) NOT NULL,
  "commissionAmount"  DECIMAL(14,2) NOT NULL,
  "currency"          TEXT NOT NULL DEFAULT 'BDT',
  "status"            TEXT NOT NULL DEFAULT 'PENDING',
  "reversalOfId"      TEXT,
  "reversalReason"    TEXT,
  "settlementBatchId" TEXT,
  "createdAt"         TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"         TIMESTAMP(3) NOT NULL,
  CONSTRAINT "HierarchyCommissionRecord_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "HierarchyCommissionRecord_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "HierarchyCommissionRecord_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "HierarchyMember"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "HierarchyCommissionRecord_positionId_fkey" FOREIGN KEY ("positionId") REFERENCES "HierarchyPosition"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "HierarchyCommissionRecord_idempotencyKey_key" ON "HierarchyCommissionRecord"("idempotencyKey");
CREATE INDEX IF NOT EXISTS "HierarchyCommissionRecord_orderId_idx" ON "HierarchyCommissionRecord"("orderId");
CREATE INDEX IF NOT EXISTS "HierarchyCommissionRecord_memberId_idx" ON "HierarchyCommissionRecord"("memberId");
CREATE INDEX IF NOT EXISTS "HierarchyCommissionRecord_positionId_idx" ON "HierarchyCommissionRecord"("positionId");
CREATE INDEX IF NOT EXISTS "HierarchyCommissionRecord_status_idx" ON "HierarchyCommissionRecord"("status");

-- 8. Vendor Commission History (Independent per-vendor rate audit)
CREATE TABLE IF NOT EXISTS "VendorCommissionHistory" (
  "id"           TEXT NOT NULL,
  "storeId"      TEXT NOT NULL,
  "previousRate" DECIMAL(8,4) NOT NULL,
  "newRate"      DECIMAL(8,4) NOT NULL,
  "effectiveAt"  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "reason"       TEXT,
  "changedById"  TEXT,
  "createdAt"    TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "VendorCommissionHistory_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "VendorCommissionHistory_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "Store"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "VendorCommissionHistory_storeId_idx" ON "VendorCommissionHistory"("storeId");
CREATE INDEX IF NOT EXISTS "VendorCommissionHistory_effectiveAt_idx" ON "VendorCommissionHistory"("effectiveAt");

-- 9. Referral Attribution (Order-level immutable attribution)
CREATE TABLE IF NOT EXISTS "ReferralAttribution" (
  "id"             TEXT NOT NULL,
  "orderId"        TEXT NOT NULL,
  "referralCode"   TEXT NOT NULL,
  "referrerUserId" TEXT NOT NULL,
  "referredUserId" TEXT,
  "source"         TEXT NOT NULL DEFAULT 'REGISTRATION_LINK',
  "isFlaggedFraud" BOOLEAN NOT NULL DEFAULT false,
  "fraudReason"    TEXT,
  "createdAt"      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ReferralAttribution_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ReferralAttribution_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "ReferralAttribution_orderId_key" ON "ReferralAttribution"("orderId");
CREATE INDEX IF NOT EXISTS "ReferralAttribution_referrerUserId_idx" ON "ReferralAttribution"("referrerUserId");
CREATE INDEX IF NOT EXISTS "ReferralAttribution_referralCode_idx" ON "ReferralAttribution"("referralCode");

-- 10. 8-Category Immutable Financial Ledger
CREATE TABLE IF NOT EXISTS "FinancialLedgerEntry" (
  "id"                TEXT NOT NULL,
  "transactionId"     TEXT NOT NULL,
  "idempotencyKey"    TEXT NOT NULL,
  "ledgerCategory"    TEXT NOT NULL,
  "orderId"           TEXT,
  "orderItemId"       TEXT,
  "userId"            TEXT,
  "storeId"           TEXT,
  "entryType"         TEXT NOT NULL,
  "calculationBasis"  TEXT,
  "appliedRate"       DECIMAL(8,4),
  "fixedAmount"       DECIMAL(14,2),
  "amount"            DECIMAL(14,2) NOT NULL,
  "currency"          TEXT NOT NULL DEFAULT 'BDT',
  "status"            TEXT NOT NULL DEFAULT 'PENDING',
  "reversalOfId"      TEXT,
  "adjustmentReason"  TEXT,
  "settlementBatchId" TEXT,
  "createdById"       TEXT,
  "settledAt"         TIMESTAMP(3),
  "createdAt"         TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "FinancialLedgerEntry_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "FinancialLedgerEntry_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "FinancialLedgerEntry_transactionId_key" ON "FinancialLedgerEntry"("transactionId");
CREATE UNIQUE INDEX IF NOT EXISTS "FinancialLedgerEntry_idempotencyKey_key" ON "FinancialLedgerEntry"("idempotencyKey");
CREATE INDEX IF NOT EXISTS "FinancialLedgerEntry_ledgerCategory_idx" ON "FinancialLedgerEntry"("ledgerCategory");
CREATE INDEX IF NOT EXISTS "FinancialLedgerEntry_orderId_idx" ON "FinancialLedgerEntry"("orderId");
CREATE INDEX IF NOT EXISTS "FinancialLedgerEntry_userId_idx" ON "FinancialLedgerEntry"("userId");
CREATE INDEX IF NOT EXISTS "FinancialLedgerEntry_storeId_idx" ON "FinancialLedgerEntry"("storeId");
CREATE INDEX IF NOT EXISTS "FinancialLedgerEntry_status_idx" ON "FinancialLedgerEntry"("status");
CREATE INDEX IF NOT EXISTS "FinancialLedgerEntry_createdAt_idx" ON "FinancialLedgerEntry"("createdAt");

-- 11. Settlement Batches
CREATE TABLE IF NOT EXISTS "SettlementBatch" (
  "id"           TEXT NOT NULL,
  "batchCode"    TEXT NOT NULL,
  "category"     TEXT NOT NULL,
  "totalAmount"  DECIMAL(14,2) NOT NULL,
  "entryCount"   INTEGER NOT NULL DEFAULT 0,
  "currency"     TEXT NOT NULL DEFAULT 'BDT',
  "status"       TEXT NOT NULL DEFAULT 'DRAFT',
  "notes"        TEXT,
  "createdById"  TEXT NOT NULL,
  "approvedById" TEXT,
  "approvedAt"   TIMESTAMP(3),
  "paidAt"       TIMESTAMP(3),
  "createdAt"    TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"    TIMESTAMP(3) NOT NULL,
  CONSTRAINT "SettlementBatch_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "SettlementBatch_batchCode_key" ON "SettlementBatch"("batchCode");
CREATE INDEX IF NOT EXISTS "SettlementBatch_category_idx" ON "SettlementBatch"("category");
CREATE INDEX IF NOT EXISTS "SettlementBatch_status_idx" ON "SettlementBatch"("status");

-- 12. Pathao-Style Delivery Areas
CREATE TABLE IF NOT EXISTS "DeliveryArea" (
  "id"             TEXT NOT NULL,
  "name"           TEXT NOT NULL,
  "code"           TEXT NOT NULL,
  "division"       TEXT NOT NULL,
  "district"       TEXT NOT NULL,
  "upazila"        TEXT,
  "zone"           TEXT,
  "deliveryCharge" DECIMAL(10,2) NOT NULL DEFAULT 60.00,
  "codChargeRate"  DECIMAL(8,4) NOT NULL DEFAULT 1.0000,
  "areaManagerId"  TEXT,
  "isActive"       BOOLEAN NOT NULL DEFAULT true,
  "createdAt"      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"      TIMESTAMP(3) NOT NULL,
  CONSTRAINT "DeliveryArea_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "DeliveryArea_areaManagerId_fkey" FOREIGN KEY ("areaManagerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "DeliveryArea_code_key" ON "DeliveryArea"("code");
CREATE INDEX IF NOT EXISTS "DeliveryArea_division_district_idx" ON "DeliveryArea"("division", "district");
CREATE INDEX IF NOT EXISTS "DeliveryArea_isActive_idx" ON "DeliveryArea"("isActive");

-- 13. Delivery Compensation Policies
CREATE TABLE IF NOT EXISTS "DeliveryCompensationPolicy" (
  "id"               TEXT NOT NULL,
  "name"             TEXT NOT NULL,
  "targetRole"       TEXT NOT NULL,
  "compensationType" TEXT NOT NULL DEFAULT 'PER_DELIVERY',
  "fixedAmount"      DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  "percentageRate"   DECIMAL(8,4) NOT NULL DEFAULT 0.0000,
  "areaId"           TEXT,
  "isActive"         BOOLEAN NOT NULL DEFAULT false,
  "notes"            TEXT,
  "updatedById"      TEXT,
  "createdAt"        TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"        TIMESTAMP(3) NOT NULL,
  CONSTRAINT "DeliveryCompensationPolicy_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "DeliveryCompensationPolicy_name_key" ON "DeliveryCompensationPolicy"("name");
CREATE INDEX IF NOT EXISTS "DeliveryCompensationPolicy_targetRole_idx" ON "DeliveryCompensationPolicy"("targetRole");
CREATE INDEX IF NOT EXISTS "DeliveryCompensationPolicy_isActive_idx" ON "DeliveryCompensationPolicy"("isActive");

-- 14. Multi-Vendor Pickup Tasks
CREATE TABLE IF NOT EXISTS "DeliveryPickupTask" (
  "id"               TEXT NOT NULL,
  "orderId"          TEXT NOT NULL,
  "storeId"          TEXT NOT NULL,
  "deliveryManId"    TEXT,
  "pickupAddress"    TEXT,
  "status"           TEXT NOT NULL DEFAULT 'PENDING',
  "verificationCode" TEXT,
  "notes"            TEXT,
  "pickedUpAt"       TIMESTAMP(3),
  "failedReason"     TEXT,
  "createdAt"        TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"        TIMESTAMP(3) NOT NULL,
  CONSTRAINT "DeliveryPickupTask_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "DeliveryPickupTask_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "DeliveryPickupTask_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "Store"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "DeliveryPickupTask_orderId_storeId_key" ON "DeliveryPickupTask"("orderId", "storeId");
CREATE INDEX IF NOT EXISTS "DeliveryPickupTask_storeId_idx" ON "DeliveryPickupTask"("storeId");
CREATE INDEX IF NOT EXISTS "DeliveryPickupTask_deliveryManId_idx" ON "DeliveryPickupTask"("deliveryManId");
CREATE INDEX IF NOT EXISTS "DeliveryPickupTask_status_idx" ON "DeliveryPickupTask"("status");

-- 15. COD Reconciliation
CREATE TABLE IF NOT EXISTS "CodReconciliation" (
  "id"              TEXT NOT NULL,
  "orderId"         TEXT NOT NULL,
  "deliveryManId"   TEXT NOT NULL,
  "expectedAmount"  DECIMAL(14,2) NOT NULL,
  "collectedAmount" DECIMAL(14,2) NOT NULL,
  "status"          TEXT NOT NULL DEFAULT 'PENDING',
  "receivedById"    TEXT,
  "reconciledAt"    TIMESTAMP(3),
  "notes"           TEXT,
  "createdAt"       TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"       TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CodReconciliation_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "CodReconciliation_deliveryManId_idx" ON "CodReconciliation"("deliveryManId");
CREATE INDEX IF NOT EXISTS "CodReconciliation_status_idx" ON "CodReconciliation"("status");

-- 16. Identity Documents (Encrypted NID / ID Card storage; OCR != official verification)
CREATE TABLE IF NOT EXISTS "IdentityDocument" (
  "id"                 TEXT NOT NULL,
  "userId"             TEXT NOT NULL,
  "documentType"       TEXT NOT NULL DEFAULT 'NID',
  "storageKey"         TEXT NOT NULL,
  "encryptedNumber"    TEXT,
  "maskedNumber"       TEXT,
  "consentGiven"       BOOLEAN NOT NULL DEFAULT false,
  "consentTimestamp"   TIMESTAMP(3),
  "verificationStatus" TEXT NOT NULL DEFAULT 'UNVERIFIED_OCR',
  "retentionExpiresAt" TIMESTAMP(3),
  "reviewedById"       TEXT,
  "reviewedAt"         TIMESTAMP(3),
  "reviewNote"         TEXT,
  "createdAt"          TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"          TIMESTAMP(3) NOT NULL,
  CONSTRAINT "IdentityDocument_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "IdentityDocument_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "IdentityDocument_userId_idx" ON "IdentityDocument"("userId");
CREATE INDEX IF NOT EXISTS "IdentityDocument_verificationStatus_idx" ON "IdentityDocument"("verificationStatus");

-- 17. OCR Extraction Records
CREATE TABLE IF NOT EXISTS "OcrExtractionRecord" (
  "id"                 TEXT NOT NULL,
  "userId"             TEXT NOT NULL,
  "identityDocumentId" TEXT NOT NULL,
  "provider"           TEXT NOT NULL DEFAULT 'MANUAL_REVIEW_ASSIST',
  "extractedFullName"  TEXT,
  "extractedDob"       TEXT,
  "extractedAddress"   TEXT,
  "maskedIdNumber"     TEXT,
  "confidenceScore"    DECIMAL(5,2),
  "userReviewed"       BOOLEAN NOT NULL DEFAULT false,
  "userConfirmed"      BOOLEAN NOT NULL DEFAULT false,
  "confirmedAt"        TIMESTAMP(3),
  "createdAt"          TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "OcrExtractionRecord_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "OcrExtractionRecord_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "OcrExtractionRecord_identityDocumentId_fkey" FOREIGN KEY ("identityDocumentId") REFERENCES "IdentityDocument"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "OcrExtractionRecord_userId_idx" ON "OcrExtractionRecord"("userId");
CREATE INDEX IF NOT EXISTS "OcrExtractionRecord_identityDocumentId_idx" ON "OcrExtractionRecord"("identityDocumentId");

-- 18. Identity Access Audit Logs
CREATE TABLE IF NOT EXISTS "IdentityAccessLog" (
  "id"                 TEXT NOT NULL,
  "identityDocumentId" TEXT NOT NULL,
  "accessorId"         TEXT NOT NULL,
  "action"             TEXT NOT NULL,
  "ipAddress"          TEXT,
  "userAgent"          TEXT,
  "reason"             TEXT,
  "createdAt"          TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "IdentityAccessLog_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "IdentityAccessLog_identityDocumentId_fkey" FOREIGN KEY ("identityDocumentId") REFERENCES "IdentityDocument"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "IdentityAccessLog_accessorId_fkey" FOREIGN KEY ("accessorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "IdentityAccessLog_identityDocumentId_idx" ON "IdentityAccessLog"("identityDocumentId");
CREATE INDEX IF NOT EXISTS "IdentityAccessLog_accessorId_idx" ON "IdentityAccessLog"("accessorId");
CREATE INDEX IF NOT EXISTS "IdentityAccessLog_createdAt_idx" ON "IdentityAccessLog"("createdAt");
