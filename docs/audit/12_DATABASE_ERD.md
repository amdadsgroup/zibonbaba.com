# 12 — Database Entity Relationship Diagram (ERD)

```mermaid
erDiagram
    User ||--o| Profile : has
    User ||--o{ Store : owns
    User ||--o{ Order : places
    User ||--o| HierarchyMember : enrolls
    User ||--o| ResellerProfile : has
    User ||--o| DeliveryProfile : has
    User ||--o{ IdentityDocument : submits
    User ||--o{ IdentityAccessLog : accesses

    Store ||--o{ Product : lists
    Store ||--o{ Order : fulfills
    Store ||--o{ VendorCommissionHistory : tracks
    Store ||--o{ DeliveryPickupTask : prepares

    Order ||--o{ OrderItem : contains
    Order ||--o{ Payment : receives
    Payment ||--o{ PaymentRefund : refunds
    Order ||--o| DeliveryAssignment : ships_via
    DeliveryAssignment ||--o{ DeliveryStatusHistory : logs
    Order ||--o{ DeliveryPickupTask : pickups
    Order ||--o| ReferralAttribution : attributes
    Order ||--o{ HierarchyCommissionRecord : generates
    Order ||--o{ FinancialLedgerEntry : records

    HierarchyPosition ||--o{ HierarchyMember : classifies
    HierarchyPosition ||--o{ HierarchyCommissionHistory : versions
    HierarchyMember ||--o{ HierarchyMember : upline_downline
    HierarchyMember ||--o{ HierarchyTransferLog : transfers
    HierarchyMember ||--o{ HierarchyCommissionRecord : earns

    IdentityDocument ||--o{ OcrExtractionRecord : extracts
    IdentityDocument ||--o{ IdentityAccessLog : audits
```

> **Note:** `HierarchyMember.parentId` is self-referential, supporting arbitrary hierarchy depth with cycle protection in `wouldCreateHierarchyCycle()`.
