# Magic Learning Academy — Approved Student Account Recovery Patch

## Purpose
This patch repairs the legacy approved-registration workflow where the registration request is marked `approved` but its Student ID is blank and/or its student record/profile linkage was never completed. It also adds identity-verified PIN reset.

## Files changed
- `src/pages/Admin.tsx`
- `functions/src/index.ts`

No Firestore rules, Firebase Authentication accounts, existing student records, or registration requests are deleted. The new callable functions use Firebase Admin SDK and require an authenticated `admin` or `superAdmin`.

## What changes
1. Approved registration cards gain **Verify & Recover Student Account / Reset PIN**.
2. The administrator must enter the last four digits of the guardian mobile number already recorded on the registration request.
3. The backend checks that value against Firestore. It does not trust the browser's assertion.
4. If a student record is already linked to the request, it reuses and repairs that record. If no matching student record exists, it creates one and links it to `users/{uid}`.
5. A new six-digit PIN is generated. Only a bcrypt hash is stored.
6. The registration request is updated with its student document ID, UID and Student ID.
7. An audit log records the administrator and recovery action.
8. The Student Directory's existing Reset PIN action now also requires guardian-mobile last-four verification.

## Deployment order
1. Back up/export Firestore data before deployment.
2. Replace the two files in the repository, preserving their exact paths.
3. Commit to `main` and allow the GitHub Actions website build/deployment to finish.
4. From the repository root, install/build Functions if needed:
   - `cd functions`
   - `npm ci` (or `npm install` if there is no lock file)
   - `npm run build`
5. From the repository root, deploy only Functions:
   - `firebase deploy --only functions`
   Ensure Firebase CLI is authenticated to the `magic-learning-academy` project. Check the selected project before deploying.
6. Open the deployed site, sign in as Super Administrator, open Registrations, filter **Approved**, and use the new recovery button on the already-approved student.
7. Ask the parent/guardian to confirm the last four digits of the mobile number registered on the application. Enter those four digits in the prompt.
8. After successful verification, copy the one-time credentials and share them privately with the verified parent. The previous PIN becomes invalid.

## Important limitations and safeguards
- The four-digit check is a practical school-record verification step, not strong identity proof by itself. The school administrator must independently verify the parent's identity before using it.
- Do not use this recovery action if the registered parent mobile number is outdated or disputed. Verify/update the school record through an approved process first.
- The new PIN is returned once and cannot be retrieved later; repeat the verified reset process if it is lost.
- Existing student accounts are reused when a matching `registrationRequestId` or `registrationReference` is found. Ambiguous multiple matches stop safely without writing.
- The patch does not send SMS or WhatsApp automatically. The existing credential panel prepares a message for the administrator to review and send.
- The separate `setInitialStudentPin` function is not modified by this patch.
- No production build or deployment has been performed by this package preparation. GitHub Actions and `functions/npm run build` must pass before live use.

## Rollback
Restore the two original files from the repository history and redeploy the previous Functions build. This patch does not run a database migration.
