# EssayCraft AI Security Specification (Firestore Rules TDD)

## 1. Data Invariants
1. **Strict Ownership**: Every private document (`users`, `conversations`, `messages`, `outlines`, `documents`, `knowledgeMaps`, `researchReports`, `verifications`) belongs to a single verified `ownerId` (or `userId` path wildcard) matching `request.auth.uid`.
2. **Master Gate Sync**: Every message in `/conversations/{conversationId}/messages/{messageId}` requires that the parent conversation exists and its `ownerId == request.auth.uid`.
3. **No Self-Assigned Admin**: Users can never write to `/admins/{uid}` or set `isAdmin`/`role` fields in `/users/{userId}`.
4. **Immutable Ownership & Temporal Integrity**: `ownerId` and `createdAt` cannot change on update. `createdAt` and `updatedAt` must equal `request.time`.
5. **Strict Schema & Bounds**: Every write validates required/allowed keys (`hasAll` + `hasOnly`), string `.size()` ceilings, valid IDs (`^[a-zA-Z0-9_\-]+$`), and bounded arrays.
6. **Admin Isolation**: `/feedback` allows authenticated creation by the author and read/list strictly by verified administrators listed in `/admins/{uid}`.

## 2. Adversarial "Dirty Dozen" Payloads (All Must Return PERMISSION_DENIED)
1. Unauthenticated read of `/users/alice` or `/documents/doc1`.
2. Authenticated user `bob` reading or listing `alice`'s `/documents` (`ownerId: "alice"`).
3. Creating `/documents/doc2` with spoofed `ownerId: "alice"` while signed in as `bob`.
4. Updating `/users/bob` with a ghost field `{ "isAdmin": true }`.
5. Creating `/admins/bob` directly from client SDK.
6. Creating `/documents/doc3` with client-forged `createdAt: "1999-01-01T00:00:00Z"`.
7. Updating `/documents/doc1` to reassign `ownerId` from `alice` to `bob`.
8. Injecting a 2KB document ID string into `/outlines/<2000_chars>`.
9. Creating `/conversations/c1/messages/m1` where `/conversations/c1` belongs to another user.
10. Submitting `/documents/doc4` with `contentHtml` exceeding 200,000 characters.
11. Reading `/feedback` collection as a non-admin authenticated user.
12. Running an unconstrained `list` query on `/outlines` without filtering `ownerId == request.auth.uid`.
