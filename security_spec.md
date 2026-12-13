# Security Specification — XH Fashion

## Data Invariants
1. **Catalog Integrity**: Only verified administrators (`isAdmin()`) may create, update, or delete documents in `products`, `categories`, or `settings`. Public visitors may read catalog and storefront settings.
2. **Order Creation & PII Isolation**: Any shopper may submit a new order (`create`) with valid Bangladeshi mobile format (`^01[3-9][0-9]{8}$`), non-empty item list, and `status == 'Pending'`, but only verified administrators may `get`, `list`, `update`, or `delete` orders (preventing PII exposure of phone numbers, addresses, and emails).
3. **DBBL Payment Verification**: When `paymentMethod == 'DBBL'`, `transactionId` is mandatory (3–120 chars).
4. **Immutable Audit Timestamps**: `createdAt` and `updatedAt` must match `request.time` on creation, `createdAt` is immutable on update, and `updatedAt` must equal `request.time` on update.
5. **Strict Schema Enforcement**: Every collection enforces exact required and allowed key sets (`keys().hasAll` + `keys().hasOnly`), explicit type checks, and string/list size bounds to prevent shadow-field injection and resource exhaustion.
6. **Storage Hardening**: Only verified administrators may upload or delete images in Firebase Storage, capped at 5 MB and restricted to `image/*` MIME types.

## Dirty Dozen Adversarial Payloads
1. **Shadow Field Injection on Order Create**: `{ ..., "isPaid": true }` -> Rejected by `hasOnly`.
2. **Forged Initial Order Status**: `{ ..., "status": "Delivered" }` -> Rejected by `status == 'Pending'`.
3. **Invalid BD Phone Format**: `{ ..., "phone": "02123456789" }` -> Rejected by regex `^01[3-9][0-9]{8}$`.
4. **DBBL Missing Transaction ID**: `{ ..., "paymentMethod": "DBBL", "transactionId": "" }` -> Rejected.
5. **Unauthenticated Product Create**: Non-admin creating `/products/p1` -> Rejected by `isAdmin()`.
6. **Spoofed Unverified Admin Email**: `token.email == 'tstonnew@gmail.com'` with `email_verified == false` -> Rejected.
7. **Unauthenticated Order List Scrape**: Guest querying `/orders` -> Rejected by `allow list: if isAdmin()`.
8. **Oversized String Exhaustion**: Product `description` > 4000 chars or `id` > 128 chars -> Rejected.
9. **Unbounded Array Exhaustion**: Product `images` list with 25 elements -> Rejected (`size() <= 10`).
10. **Immutable `createdAt` Tampering**: Updating product with modified `createdAt` -> Rejected.
11. **Non-Admin Settings Manipulation**: Guest modifying `settings/store` `deliveryCharge: 0` -> Rejected.
12. **Self-Assigned Admin Escalation**: Regular user creating `/admins/{uid}` -> Rejected.
