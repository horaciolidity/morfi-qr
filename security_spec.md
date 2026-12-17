# Security Specification (`security_spec.md`)

## 1. Data Invariants
1. **PII Isolation**: Subscriber contact emails (`ownerEmail`), owner names (`ownerName`), and financial balances (`balanceArs`, `paidTotalArs`) live exclusively in `/subscriptions/{merchantId}` and `/subscriptions/{merchantId}/payments/{paymentId}`. Public QR diners only read `/menus/{menuId}` and `/menus/{menuId}/items/{itemId}`, which contain zero PII.
2. **Billing & Activation Authority**: Only the verified SuperAdmin (`horaciowalterortiz@gmail.com` with `email_verified == true` or `/admins/{uid}`) may modify `isEnabled`, `enabledMonths`, `balanceArs`, `paidTotalArs`, or `notes` after creation, or credit payments (`status: 'acreditado'`).
3. **Owner Isolation**: A merchant owner (`request.auth.uid == ownerId`) may only edit their own menu profile, categories, and menu items, and may never alter `ownerId`, `slug`, `menuId`, or `createdAt`.
4. **Master Gate for Subcollections**: Creating, updating, or deleting `/menus/{menuId}/items/{itemId}` requires verifying via `get(/databases/$(database)/documents/menus/$(menuId))` that the parent menu exists and belongs to `request.auth.uid` (or `isAdmin()`).
5. **Server Timestamps & Bounded Payloads**: All `createdAt` and `updatedAt` fields must equal `request.time`. All strings and arrays have strict `.size()` bounds.

## 2. The "Dirty Dozen" Attack Payloads (Expected: `PERMISSION_DENIED`)
1. **Ghost Field Injection on Menu Create**: Adding `isSuperAdmin: true` to `/menus/test-bar`. Rejected by `keys().hasOnly(...)`.
2. **Self-Activation Bypass**: Merchant owner updating `isEnabled: true` or `enabledMonths: ['2026-12', '2027-01']` on `/menus/test-bar`. Rejected by `affectedKeys().hasOnly(...)` excluding billing fields for non-admins.
3. **Balance Tampering**: Merchant owner updating `balanceArs: 999999` on `/subscriptions/test-bar`. Rejected by Tiered Update rules.
4. **Cross-Tenant Menu Hijack**: User B attempting to create an item under `/menus/user-a-bar/items/item1`. Rejected by Master Gate `get()` on parent menu.
5. **Unauthenticated PII Read**: Anonymous user calling `get` or `list` on `/subscriptions/test-bar`. Rejected by `isAdmin() || isOwner`.
6. **Non-Admin Subscription Scraping**: User B listing `/subscriptions` without `where('ownerId', '==', uid)`. Rejected by `allow list: if isAdmin() || (isSignedIn() && resource.data.ownerId == request.auth.uid)`.
7. **Email Spoofing**: Token with `email: 'horaciowalterortiz@gmail.com'` and `email_verified: false`. Rejected by `request.auth.token.email_verified == true`.
8. **ID Poisoning**: Document ID exceeding 128 chars or containing invalid symbols (`/menus/../../admins`). Rejected by `isValidSlug()` / `isValidId()`.
9. **Denial of Wallet String**: Sending a 500KB base64 string in `imageUrl` or `description`. Rejected by `.size() <= 500` / `.size() <= 280`.
10. **Unbounded Array**: Sending 500 entries in `categories` or `enabledMonths`. Rejected by `.size() <= 20` and `.size() <= 24`.
11. **Backdated Timestamp**: Sending `createdAt: Timestamp(2020-01-01)` instead of `serverTimestamp()`. Rejected by `incoming().createdAt == request.time`.
12. **Self-Accredited Payment**: Merchant creating a `/payments/{id}` document with `status: 'acreditado'`. Rejected because non-admins may only create `status: 'pendiente'`.
