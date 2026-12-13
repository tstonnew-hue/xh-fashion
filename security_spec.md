# Security Specification — XH Fashion

## Data Invariants
1. **Catalog & Site Builder Integrity**: Only verified administrators (`isAdmin()` or atomic `hasValidPinBatch()`) may create, update, or delete documents in `products`, `categories`, or `settings`.
2. **Passcode Gate Isolation**: `/adminGate/secret` is never readable or listable (`allow get, list: if false;`), and `/adminVault/{verifier}` is readable only when the requester supplies the exact SHA-256 `verifier` matching `/adminGate/secret`.
3. **Zero-Plaintext Order PII**: Customer names, phone numbers, addresses, emails, and DBBL transaction IDs are encrypted client-side (`encryptedForAdmin` via RSA-OAEP+AES-GCM, `encryptedForCustomer` via PBKDF2+AES-GCM) before hitting `/orders/{orderId}`.
4. **Customer Account Isolation**: Customer profiles in `/customers/{customerKey}` are encrypted with the customer's password via PBKDF2+AES-GCM, cannot be listed (`allow list: if false;`), and cannot be overwritten (`allow update, delete: if false;`).
5. **Immutable Audit Timestamps**: `createdAt` and `updatedAt` must match `request.time` on creation, `createdAt` is immutable on update, and `updatedAt` must equal `request.time` on update.
6. **Strict Schema Enforcement**: Every collection enforces exact required and allowed key sets (`keys().hasAll` + `keys().hasOnly`), explicit type checks, and string/list size bounds.

## Dirty Dozen Adversarial Payloads
1. **Shadow Field Injection on Order Create**: `{ ..., "isPaid": true }` -> Rejected by `hasOnly`.
2. **Forged Initial Order Status**: `{ ..., "status": "Delivered" }` -> Rejected by `status == 'Pending'`.
3. **Invalid Phone Hash Format**: `{ ..., "phoneHash": "123" }` -> Rejected by regex `^[0-9a-f]{64}$`.
4. **Reading `/adminGate/secret` Directly**: Guest `getDoc` on `/adminGate/secret` -> Rejected (`allow get: if false`).
5. **Unauthenticated Product Create Without Pin Batch**: Non-admin creating `/products/p1` -> Rejected by `isAdmin() || hasValidPinBatch()`.
6. **Wrong Passcode Proof on `/adminProofs/current`**: Creating `/adminProofs/current` with wrong SHA-256 `verifier` -> Rejected.
7. **Listing Customer Accounts**: Guest querying `/customers` -> Rejected (`allow list: if false`).
8. **Oversized String Exhaustion**: Product `description` > 4000 chars or `id` > 128 chars -> Rejected.
9. **Unbounded Array Exhaustion**: Product `images` list with 25 elements -> Rejected (`size() <= 10`).
10. **Immutable `createdAt` Tampering**: Updating product or order with modified `createdAt` -> Rejected.
11. **Non-Admin Settings Manipulation**: Guest modifying `settings/store` `deliveryCharge: 0` -> Rejected.
12. **Self-Assigned Admin Escalation**: Regular user creating `/admins/{uid}` -> Rejected.
