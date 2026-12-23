# Security Specification — O Porão Hamburgueria

## 1. Data Invariants

1. **Menu Catalog (`products`, `addons`, `neighborhoods`, `settings`)**: Readable by customers; creation, updates, and deletion strictly restricted to verified admins (`request.auth.token.email_verified == true` and either primary owner email or `/admins/{uid}` document).
2. **Customer Orders (`orders`)**: Contain customer PII (name, phone, address). Anyone may create a valid order with `status == 'recebido'` and server-verified timestamps (`request.time`), **never** reading, listing, modifying, or deleting orders unless `isAdmin()`.
3. **Reviews (`reviews`)**: Public `list`/`get` strictly restricted to `resource.data.approved == true` (unless `isAdmin()`). New customer reviews are forced to `approved == false` until moderated by admin.
4. **Validation Blueprints**: Every write passes a dedicated `isValid[Entity]()` helper enforcing strict key allowlists (`hasAll` + `hasOnly`), data types, `.size()` bounds on every string/list, and `isValidId()` on path variables.
5. **Default Deny**: First rule inside `match /databases/{database}/documents` denies all reads/writes globally.

## 2. Dirty Dozen Adversarial Payloads

1. Unauthenticated `get`/`list` on `/orders` → `PERMISSION_DENIED`.
2. Creating order with `status: 'concluido'` (bypassing kitchen queue) → `PERMISSION_DENIED`.
3. Creating order with forged `createdAt` client timestamp → `PERMISSION_DENIED`.
4. Creating order with ghost field `{ isPaid: true }` → `PERMISSION_DENIED`.
5. Creating order with `items` array > 30 elements → `PERMISSION_DENIED`.
6. Non-admin updating `/products/{id}` price to `0.01` → `PERMISSION_DENIED`.
7. Spoofed email (`pensinmateus069@gmail.com`) with `email_verified: false` attempting admin write → `PERMISSION_DENIED`.
8. Non-admin creating `/neighborhoods/{id}` with fake delivery fee → `PERMISSION_DENIED`.
9. Non-admin editing `/settings/store` Pix key → `PERMISSION_DENIED`.
10. Customer submitting review with `approved: true` directly → `PERMISSION_DENIED`.
11. Unauthenticated `list` on unapproved reviews → `PERMISSION_DENIED`.
12. Document ID poisoning (`id` > 128 chars or special characters) → `PERMISSION_DENIED`.
