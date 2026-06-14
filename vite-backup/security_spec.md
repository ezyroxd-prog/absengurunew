# Security Specification for AbsenGuru

## 1. Data Invariants

- **User Profiles (`users/{userId}`)**:
  - The document ID (`userId`) must match the authenticated `request.auth.uid`.
  - The profile must have exactly the required fields upon creation: `uid`, `full_name`, `email`, `role`, and `is_active`.
  - Roles must be strictly bounded to either `admin` or `guru`.
  - Non-admins can only write their own profile and are forbidden from elevating their role to `admin` or activating/deactivating themselves/others unless they are authorized roles.
  - Profile emails must correspond to the user's authentic email.

- **Attendance Records (`attendance/{attendanceId}`)**:
  - The document ID must strictly match the pattern `att_{uid}_{dateStr}` to prevent ID poisoning and shadow records.
  - The `status` field must be an authorized enum: `tepat_waktu`, `terlambat`, `tidak_hadir`, `izin`, or `sakit`.
  - Standard users can only create/update their own attendance logs (`uid == request.auth.uid`).
  - Standard users can only perform check-in / check-out with valid location coordinates and verified status. They cannot modify `modified_by_admin` or change timestamps in the past arbitrarily.
  - Admins can create or modify any attendance logs to perform manual corrections.

- **Monthly Summaries (`rekap_bulanan/{rekapId}`)**:
  - Document ID must match `${uid}_${yearStr}_${monthStr}`.
  - Users can read their own monthly summaries. Admins can read and write all summaries.

---

## 2. The "Dirty Dozen" Malicious Payloads

The following 12 payloads represent attacks against our rules:

1. **Self-Elevated Admin Profile Creation**
   - Attempt by standard authenticated user to register their user profile with `"role": "admin"`.
2. **Deactivation of Admin by Standard User**
   - Attempt by a standard teacher to update another user's profile to `"is_active": false`.
3. **Ghost Field in Profile Registration**
   - Profile creation package containing an un-vetted `"superUser": true` field to test key-strictness.
4. **Spoofed Identity Profile Save**
   - Authenticated user `user_A` trying to create or update profile document `users/user_B`.
5. **ID-Poisoned Attendance Log**
   - Attempt to write attendance record with document ID `super_long_junk_identifier_designed_for_denial_of_wallet_exhaustion` or arbitrary symbols.
6. **Self-Correction of Late Status**
   - Standard teacher of user ID `guru123` trying to update their own attendance log's `status` to `tepat_waktu` when it was registered as `terlambat`.
7. **Tampering Admin Modified Flags**
   - User attempting to bypass checking requirements by saving attendance with `modified_by_admin: true` and a fake admin note.
8. **Orphaned Attendance Log (Unauthorized User Reference)**
   - Creating an attendance log with `uid: "guru_ghost"` who does not exist.
9. **Unverified Email Profile Creation**
   - Attempting to register profile or record logs when `email_verified` is `false`.
10. **Arbitrary Past Check-In Timestamp Injection**
    - Submitting check-ins with client-side fabricated `created_at` matching last week to cheat on streak/absences.
11. **Cross-User Attendance Write**
    - User `guru_A` trying to write / overwrite check-in logs for `guru_B`.
12. **Unauthorized Metadata Update in Monthly Summary**
    - Standard teacher attempting to overwrite `rekap_bulanan` collection directly to fake total presence count.

---

## 3. The Test Runner Spec

We enforce that all security rules successfully deny these malicious payloads. An automated test environment will evaluate these exact payloads, verifying `PERMISSION_DENIED`.
