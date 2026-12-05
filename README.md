# 🦁 Magic Learning Academy
**Explore • Learn • Play • Achieve** — Nursery to Class 8

A single React + TypeScript + Vite PWA foundation with Firebase Authentication, Firestore, callable Cloud Functions, Cloudinary signed-upload support, a unified student learning flow and role-aware administration.

## Important delivery status
This package is a deployable application foundation, not a claim that a live academy backend has already been configured. No Firebase project credentials, Cloudinary account secrets, administrator accounts, curriculum records, or real student records were supplied. Therefore the app intentionally does not fabricate student accounts, subjects, lessons, progress, quiz results, or leaderboard entries. Configure the services and seed authorised data before real use.

The initial release implements the installable web app, separate student/admin/registration flows, Student ID + PIN custom-token login, pending registration creation, protected PIN hashing, grade-filtered subject/lesson reads, sequential one-screen lesson navigation, a real-data progress gauge, server-graded quiz callable, Cloudinary signature callable, role-gated admin shell, Firestore rules and indexes. The admin UI currently provides registration review and read-only student listing; advanced curriculum authoring, complete profile editor, reports/PDF, achievement catalogue and leaderboard administration are documented as follow-on work rather than fake working screens.

## Architecture
- **Frontend:** React 18, TypeScript, Vite, React Router, Framer Motion, Lucide, PWA service worker.
- **Identity:** Firebase Auth. Students authenticate with Student ID + PIN through a callable Cloud Function that checks a bcrypt hash and issues a Firebase custom token. Administrators use Firebase Email/Password.
- **Data:** Firestore is the only application database. Client writes to privileged records are denied; trusted writes occur in Cloud Functions or controlled admin workflows.
- **Media:** Cloudinary signed uploads. API secret remains in Functions secrets. The client receives a short-lived signature only after authentication.
- **Server:** Firebase Functions v2, Node 20, App Check enforced on sensitive callables.
- **Hosting:** Firebase Hosting with SPA rewrite; PWA install metadata included.

### Navigation flow
`Welcome → Student Login → Student Home → Subject → Lesson → Activity/Quiz → Results`
Each stage replaces the previous stage. Back navigation returns one step. Menu destinations are separate screens. No student-facing class selector exists; grade comes from the authenticated Firestore profile.

### Firestore collections
`users`, `students`, `registrationRequests`, `grades`, `subjects`, `gradeSubjects`, `chapters`, `lessons`, `activities/{activityId}/questions`, `privateAnswerKeys`, `quizAttempts`, `studentProgress`, `studentAssignments`, `studentPoints`, `leaderboard`, `announcements`, `applicationSettings`, `auditLogs`.

Student PIN hashes belong only in `students.pinHash`; never put PINs in public profile documents. Quiz answer keys are stored in `privateAnswerKeys/{activityId}` and are unreadable by clients. Cloud Functions grade quizzes.

## Setup (computer or cloud development environment)
1. Create a Firebase project for **development** and register a Web App.
2. Enable Authentication → Email/Password. Create your first administrator account in Firebase Auth, then create its matching `users/{uid}` Firestore document with `{ role: "superAdmin", displayName: "Academy Administrator", active: true }` using a trusted console/admin process. Never allow public sign-up to assign roles.
3. Create Firestore in production mode.
4. Install Node.js 20+, Firebase CLI, then run:
   ```bash
   npm install
   cp .env.example .env
   ```
5. Fill `.env` with the Firebase web-app config values.
6. Install and build Functions:
   ```bash
   cd functions
   npm install
   cd ..
   ```
7. Configure Cloudinary secrets:
   ```bash
   firebase functions:secrets:set CLOUDINARY_CLOUD_NAME
   firebase functions:secrets:set CLOUDINARY_API_KEY
   firebase functions:secrets:set CLOUDINARY_API_SECRET
   ```
8. Enable Firebase App Check for the web app and configure the supported provider before using callables with `enforceAppCheck`.
9. Select your Firebase project:
   ```bash
   firebase login
   firebase use --add
   ```
10. Deploy rules, indexes and functions:
   ```bash
   firebase deploy --only firestore:rules,firestore:indexes,functions
   ```
11. Build and deploy hosting:
   ```bash
   npm run build
   firebase deploy --only hosting
   ```

## Data onboarding
An administrator must create the following linked records using a trusted provisioning script or secured admin console:
- `users/{authUid}`: `role`, `displayName`, `active`.
- `students/{studentDocId}`: `authUid`, `studentId` (unique uppercase), `displayName`, `gradeId`, `active: true`, `registrationStatus: "approved"`, `pinHash` (bcrypt hash generated server-side).
- `gradeSubjects/{mappingId}`: `gradeId`, `subjectId`, `subjectName`, `enabled: true`.
- `lessons/{lessonId}`: `gradeId`, `subjectId`, `title`, `published: true`, `order`, `content` (array of content blocks).
- `activities/{activityId}`: `published: true`; questions as subdocuments with `prompt`, `options`, `order`.
- `privateAnswerKeys/{activityId}`: map of `questionDocumentId: "exact expected answer"`.

Do not use a public browser console to create administrator roles or plaintext PINs. The included Functions callable `setInitialStudentPin` is administrator-only and hashes the supplied PIN.

## Cloudinary upload integration
The `createCloudinarySignature` function returns a signature for the authenticated user's folder. Upload directly to Cloudinary's `/image/upload` endpoint using returned `cloudName`, `apiKey`, `timestamp`, `signature`, and `folder`; store only `public_id`, `secure_url`, dimensions, format and ownership metadata in Firestore. Add upload UI only after connecting a real Cloudinary account. Do not add secrets to `.env` or frontend variables.

## Android installation
After deployment, open the HTTPS Hosting URL in Chrome on Android → browser menu → **Install app** or **Add to Home screen**. The app is a PWA, not a signed APK. A Play Store APK/AAB would require a separate Android wrapper and signing/release process.

## Test report — execution honesty
No test suite or deployment could be executed in this packaging environment because Firebase credentials, project access and a Node/Firebase deployment environment were not supplied. The included `npm run build` and `npm test` commands are provided for execution after setup. Treat all live-backend, security-rule emulator, Android-install, Cloudinary and end-to-end tests as **NOT RUN**, not passed. Before production, run:
- `npm install && npm run build`
- `npm test`
- Firebase Emulator Suite tests for every rule and callable
- Real Android Chrome installation and narrow-screen walkthrough
- App Check enforcement and Cloudinary signed upload test
- Student/admin/teacher negative-permission tests

## Backup and recovery
- Enable scheduled Firestore exports to a restricted Google Cloud Storage bucket.
- Keep Cloud Functions and rules in Git.
- Maintain Cloudinary asset inventory (`public_id`, `secure_url`, owner, purpose).
- Keep dev and production Firebase projects separate.
- Before schema migrations, export Firestore and test restoration in development.
- Roll back Hosting by redeploying a known Git commit; roll back Functions with a tagged release.

## Known implementation boundaries
The requested full scope is larger than a single safe code-generation pass. This version is a coherent, deployable foundation, not yet the entire acceptance checklist. In particular, advanced teacher allocation, full administrator CRUD, profile-photo UI, PIN recovery identity verification, teacher dashboards, matching/fill-in/ordering/audio question renderers, PDF reporting, streaks, badge rules, weekly/monthly leaderboard aggregation, push notifications, full audit coverage and automated emulator tests still need implementation and validation. Do not use this for real children until those items and the security review are complete.
