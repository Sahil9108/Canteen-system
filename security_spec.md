# OU Campus Canteen — Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. **Public Read / Zero-Login Ordering**: Students must browse `menuItems`, `tables`, and `publicSettings/main` without signing in, and create a `PENDING` / `UNPAID` order referencing an existing active table ID or `COUNTER`.
2. **PII & Order Queue Isolation**: `orders` collection `list` queries are strictly forbidden to unauthenticated users and regular students. Only verified staff or admins may list orders. Customers can only `get` their own order document when holding its unguessable ID.
3. **Private Settings Isolation**: `privateSettings/main` (containing `staffPin`) is never publicly readable or writable.
4. **Role-Based Access Control (RBAC)**:
   - **Admin**: Verified Google account matching the bootstrapped owner email (`sahilchoudhary81094@gmail.com`) OR having a document in `/admins/{uid}`. Can manage menu items, categories, tables, public/private settings, staff invites, and all order states.
   - **Staff**: Admin OR document in `/staff/{uid}` OR verified Google email present in `/staffInvites/{emailLower}`. Can list/read orders, transition order statuses (`PENDING` -> `PROCESSING` -> `COMPLETED`/`CANCELLED`), toggle `paymentStatus`, and toggle `menuItems.isAvailable`.
5. **Immutable & Server-Timestamped Fields**: `createdAt` must equal `request.time` on create and remain unchanged on update. `updatedAt` must equal `request.time` on create and update. `orders.subtotal`, `orders.total`, `orders.items`, and `orders.tableId` cannot be altered after creation.
6. **Terminal State Locking**: Once an order reaches `CANCELLED`, non-admin staff cannot update it. Once `COMPLETED`, non-admin staff may only toggle `paymentStatus` (not reopen or cancel).
7. **Strict Schema & Bounds**: Every write validates required + allowed keys (`hasAll` + `hasOnly`), string `.size()`, numeric ranges, bounded arrays (`items.size() <= 30`, `categories.size() <= 25`), and regex-validated document IDs.

## 2. The "Dirty Dozen" Attack Payloads
1. **Unauthenticated Order Queue Scrape (`LIST /orders`)**: Anonymous caller queries all orders to steal student names/order notes -> **REJECT** (`isStaffOrAdmin()` required on `list`).
2. **Pre-Paid Order Spoofing (`CREATE /orders`)**: Customer submits `{ status: "PENDING", paymentStatus: "PAID", ... }` -> **REJECT** (`paymentStatus == 'UNPAID'`).
3. **Pre-Completed Order Spoofing (`CREATE /orders`)**: Customer submits `{ status: "COMPLETED", paymentStatus: "UNPAID", ... }` -> **REJECT** (`status == 'PENDING'`).
4. **Shadow Field Injection (`CREATE /orders`)**: Customer adds `{ isAdmin: true }` ghost field -> **REJECT** (`hasOnly(...)`).
5. **Negative / Zero Total Attack (`CREATE /orders`)**: Customer submits `{ subtotal: -50, total: -50 }` -> **REJECT** (`total > 0 && total == subtotal`).
6. **Backdated Timestamp (`CREATE /orders`)**: Customer sets `createdAt` to yesterday -> **REJECT** (`createdAt == request.time`).
7. **Poisoned Document ID (`CREATE /orders/bad..id$`)**: Attacker uses invalid characters or >128 chars in path ID -> **REJECT** (`isValidId()`).
8. **Orphan Table Reference (`CREATE /orders`)**: Attacker sets `tableId: "FAKE-99"` not present in `/tables` -> **REJECT** (`tableId == 'COUNTER' || exists(/tables/...)`).
9. **Staff Privilege Escalation (`CREATE /admins/{self}` or `/staffInvites/{email}`)**: Non-admin authenticated user creates an admin or staff invite doc -> **REJECT** (`isAdmin()`).
10. **Staff Price Tampering (`UPDATE /menuItems/{id}`)**: Staff user changes `price: 1` instead of only toggling `isAvailable` -> **REJECT** (`affectedKeys().hasOnly(['isAvailable', 'updatedAt'])`).
11. **Unverified Email Spoofing (`LIST /orders`)**: User with `email: "sahilchoudhary81094@gmail.com"` but `email_verified: false` -> **REJECT** (`email_verified == true` required).
12. **Terminal State Resurrection (`UPDATE /orders/{cancelledId}`)**: Non-admin staff tries to move a `CANCELLED` order back to `PENDING` -> **REJECT** (`existing().status != 'CANCELLED'`).
