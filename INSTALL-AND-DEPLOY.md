# Magic Learning Academy — Student Registration & Management (Phase 1)

This patch is based on the latest `MAGIC-LEARNING-ACADEMY-main (6).zip` source archive supplied in this conversation. It changes the administrator student-management screen and adds protected Firebase callable functions. It does not change Firebase Authentication configuration, Firestore security rules, existing users, or existing student records.

## Files to replace

1. `src/pages/Admin.tsx`
2. `src/styles.css` — replace the existing file with the supplied complete updated file (the new Student Management CSS is appended at the end).
3. `functions/src/index.ts`

Do not replace `src/lib/firebase.ts`, `src/state/AuthContext.tsx`, `src/pages/Welcome.tsx`, `firestore.rules`, or `firebase.json` for this phase.

## What the new workflow does

- Loads student records and registration requests from Firestore.
- Adds student search, grade/status filters, profile details and CSV export.
- Allows an administrator to approve or reject pending applications.
- Approval creates a `students/{studentDocId}` record and matching `users/{studentUid}` profile in one Firestore transaction.
- Creates a stable Student ID and a random six-digit initial PIN.
- Stores only a bcrypt PIN hash in the student record. The plaintext PIN is returned once to the approving administrator and is held only in the current page state.
- Adds manual WhatsApp and SMS handoff. It opens the messaging app with a prepared message; the administrator/parent must press Send. No paid messaging API is used.
- Allows an administrator to activate/deactivate a student and reset the PIN. Deactivation updates both the student record and `users/{uid}` profile.
- Writes audit log entries for approvals, rejections, activation changes and PIN resets.

## Deployment sequence

### A. Frontend

1. In the correct GitHub repository `rashraftr786-tech/MAGIC-LEARNING-ACADEMY`, branch `main`, replace the two frontend files above.
2. Commit the changes. The existing `Deploy Magic Learning Academy` GitHub Actions workflow should build and publish the website.
3. Wait for a green successful deployment before testing.

### B. Cloud Functions (required for approval, rejection, activation and PIN reset)

These new callable functions must be deployed to the existing Firebase project. A GitHub Pages frontend deployment alone does not deploy Cloud Functions.

From the repository root in a terminal with Firebase CLI access, run:

```bash
cd functions
npm install
npm run build
cd ..
firebase deploy --only functions --project magic-learning-academy
```

If Firebase CLI asks which account to use, sign in with the Google account that has deploy permission for the existing `magic-learning-academy` project. Do not create a new Firebase project.

### C. App Check prerequisite for student sign-in

The existing `studentLogin` callable in this source has `enforceAppCheck: true`. The diagnostic previously reported that the web App Check provider was not initialized. Before expecting student PIN login to work, configure the reCAPTCHA Enterprise site key for the existing web app and add it as the GitHub repository secret `VITE_RECAPTCHA_ENTERPRISE_SITE_KEY`, or follow a deliberate App Check configuration change. Do not disable App Check casually. The new administrator management callables use Firebase Authentication plus server-side administrator-role checks.

## Data model created on approval

`students/{randomDocumentId}` includes `authUid`, `studentId`, `displayName`, `gradeId`, `guardianName`, `contact`, `address`, `schoolName`, `schoolAddress`, `registrationRequestId`, `registrationReference`, `registrationStatus`, `active`, `pinHash`, timestamps and approver metadata.

`users/{authUid}` includes `uid`, `role: "student"`, `displayName`, `studentId`, `gradeId`, `active: true`, guardian/contact metadata and timestamps. This is the profile that the existing AuthContext and student login flow expect.

The registration request is updated with `status: "approved"`, `studentDocId`, `studentUid`, and `studentId`.

## Important operational notes

- Do not manually create a second Firebase Auth account for a student. Student login uses the existing custom-token flow.
- The PIN is displayed once after approval/reset. Copy it or open WhatsApp/SMS before closing the credentials panel. If lost, use Reset PIN.
- WhatsApp/SMS are manual handoffs, not automatic delivery. No message is sent until the user presses Send in the messaging app.
- The student directory currently loads up to 500 records and registration requests up to 300. Pagination can be added as the academy grows.
- The source archive did not include installed dependencies, so a complete local production build could not be certified in this environment. GitHub Actions and the Functions TypeScript build must be used as the authoritative build checks. If either build fails, stop and inspect the exact log before deploying further.
