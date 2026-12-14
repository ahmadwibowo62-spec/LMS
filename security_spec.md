# Security Specification & Payload-First TDD (`LMS SMKN 1 Sidayu`)

## 1. Data Invariants
1. **Verified Identity Gate**: Every database read/write requires `request.auth != null && request.auth.token.email_verified == true`.
2. **No Self-Assigned Admin/Teacher Escalation**: Users creating their own `/userProfiles/{userId}` document (who are not already verified admins) may only register with `role == 'Siswa'`, and cannot alter `role` on subsequent updates.
3. **PII Isolation**: Email addresses and NISN/NIP numbers live in `/userPrivate/{userId}` and are strictly readable/writable only by the owning user (`request.auth.uid == userId`) or a verified Admin.
4. **Master Gate & Scalability**: Class enrollments (`/classes/{classId}/enrollments/{studentUid}`) and post replies (`/posts/{postId}/replies/{replyId}`) use subcollections verified with `exists()` on the parent document instead of unbounded arrays, supporting 1,000+ concurrent students without document-size exhaustion.
5. **Private Student Grades & Journals**: `/grades/{gradeId}`, `/pklJournals/{entryId}`, and `/reflectionJournals/{entryId}` enforce `studentUid == request.auth.uid` on both `get` and `list` for students, while verified teachers/principals/admins have read supervision access and cannot forge `studentUid` ownership.
6. **Immutable Ownership & Server Timestamps**: `createdAt`, `authorId`, `teacherId`, and `studentUid` cannot change after creation, and `createdAt`/`updatedAt` must match `request.time`.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Unauthenticated Read**: Read `/classes` or `/grades` with `request.auth == null`.
2. **Unverified Email Write**: Write `/pklJournals/{id}` with `email_verified: false`.
3. **Self-Assigned Admin Role**: Create `/userProfiles/{uid}` with `role: "Admin"` from non-admin UID.
4. **Role Escalation Update**: Update `/userProfiles/{uid}` changing `role` from `"Siswa"` to `"Guru"`.
5. **PII Cross-User Read**: Read `/userPrivate/{otherUid}` as a non-admin student.
6. **Admin Spoofing Without Verified Email**: Claim `email: "ahmadwibowo62@guru.sma.belajar.id"` with `email_verified: false`.
7. **Shadow Ghost Field Injection**: Create `/pklJournals/{id}` including an unallowed key `isAdminApproved: true`.
8. **ID Poisoning**: Write `/materials/{150-char-invalid-id}` or ID containing `/` / invalid symbols.
9. **Identity Spoofing on Journal**: Create `/reflectionJournals/{id}` with `studentUid: "otherStudentUid"`.
10. **Student Tampering Verification Status**: Update `/pklJournals/{id}` as student changing `status` to `"Terverifikasi Pembimbing"`.
11. **Student Creating Teacher Material/Announcement**: Create `/materials/{id}` or `/posts/{id}` (`postKind: "announcement"`) while role is `"Siswa"`.
12. **Blanket List Scraping on Grades/Journals**: Run unfiltered `list` on `/grades` or `/pklJournals` as a student without `where('studentUid', '==', uid)`.
