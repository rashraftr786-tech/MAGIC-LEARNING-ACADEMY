# Firestore schema notes

All timestamps are server-generated where possible. IDs are stable document IDs; avoid putting sensitive identifiers in document paths.

- `users/{uid}`: role, displayName, active, optional contactEmail/photoUrl. Role changes are trusted-admin only.
- `students/{studentDocId}`: authUid, studentId, displayName, gradeId, guardianName, contact, photo metadata, active, registrationStatus, pinHash. Never expose pinHash in user-facing projections.
- `registrationRequests/{requestId}`: public registration submission with exactly `fullName`, `guardianName`, `mobile`, `gradeId`, `address`, `schoolName`, `schoolAddress`, `status` (`pending`), `reference`, and `createdAt`. Client creation is validated by Firestore Rules; reads and review updates are admin-only.
- `grades/{gradeId}`: label, enabled, order.
- `subjects/{subjectId}`: name, icon, accent, enabled.
- `gradeSubjects/{mappingId}`: gradeId, subjectId, subjectName, enabled.
- `chapters/{chapterId}`: gradeId, subjectId, title, order, published.
- `lessons/{lessonId}`: gradeId, subjectId, chapterId, title, content blocks, published, order, activityId.
- `activities/{activityId}`: title, published, attemptLimit, gradeId, subjectId. Questions are subdocuments.
- `privateAnswerKeys/{activityId}`: question document ID to expected answer. Client access denied.
- `quizAttempts/{attemptId}`: studentUid, gradeId, activityId, score, total, percent, points, createdAt.
- `studentAssignments/{id}`: studentUid, lessonId, eligible.
- `studentProgress/{id}`: studentUid, lessonId, completed, completedAt.
- `studentPoints/{uid}`: uid, points, updatedAt.
- `leaderboard/{period_studentUid}`: displayName, gradeId, points, period.
- `announcements/{id}`: title, body, audience, publishedAt, active.
- `applicationSettings/{id}`: controlled settings.
- `auditLogs/{id}`: actorUid, action, targetId, metadata, createdAt.

Security rules are intentionally deny-by-default. Review and test rules against every query before production. Firestore rules do not filter query results; query constraints must satisfy the rules.
