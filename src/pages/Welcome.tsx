import { useRef, useState } from "react";
import {
  BookOpen,
  ShieldCheck,
  UserPlus,
  ArrowLeft,
  Eye,
  EyeOff,
  Activity,
  Download,
  RefreshCw,
  CheckCircle,
  AlertTriangle,
  XCircle
} from "lucide-react";

import {
  signInWithEmailAndPassword,
  signInWithCustomToken,
  sendPasswordResetEmail
} from "firebase/auth";

import {
  doc,
  getDocFromServer
} from "firebase/firestore";

import {
  app,
  auth,
  db,
  firebaseConfigured,
  firebaseProjectId,
  actualFirebaseAppName,
  actualFirebaseProjectId,
  actualFirebaseAppId,
  actualFirestoreProjectId,
  actualFirestoreAppName,
  firebaseInitializationError,
  missingFirebaseConfig,
  appCheckConfigured,
  appCheck
} from "../lib/firebase";

import {
  studentLogin,
  submitRegistration
} from "../lib/api";

import { Page } from "../components/Shell";
import { GRADES } from "../types";
import { useAuth } from "../state/AuthContext";

type Mode =
  | "home"
  | "student"
  | "admin"
  | "signup"
  | "forgot"
  | "diagnostics"
  | "registration-success";

type TestStatus =
  | "PASS"
  | "FAIL"
  | "WARNING"
  | "NOT TESTED";

type DiagnosticResult = {
  name: string;
  status: TestStatus;
  details: string;
};

const EXPECTED_PROJECT_ID = "magic-learning-academy";

function explainAuthError(code: string): string {
  const explanations: Record<string, string> = {
    "auth/invalid-credential":
      "Firebase rejected the supplied login credentials. Check the email and password. Firebase may use this same error for several credential problems, so it cannot always identify the exact cause.",

    "auth/user-not-found":
      "No matching Firebase Authentication account was found.",

    "auth/wrong-password":
      "The password was rejected. Check the password and try again.",

    "auth/invalid-email":
      "The email address format is invalid.",

    "auth/user-disabled":
      "This Firebase Authentication account has been disabled.",

    "auth/too-many-requests":
      "Too many attempts were made. Wait before trying again.",

    "auth/network-request-failed":
      "The browser could not complete the request. Check your internet connection.",

    "auth/unauthorized-domain":
      "This website domain is not authorized in Firebase Authentication settings.",

    "auth/operation-not-allowed":
      "Email/password authentication may not be enabled in Firebase Authentication.",

    "auth/api-key-not-valid":
      "The Firebase API key is invalid or does not belong to the configured project.",

    "auth/app-not-authorized":
      "The application is not authorized to use this Firebase project."
  };

  return explanations[code] ||
    "No specific explanation is available for this error. Check the error code and Firebase configuration.";
}

function StatusIcon({ status }: { status: TestStatus }) {
  if (status === "PASS") return <CheckCircle size={19} />;
  if (status === "WARNING") return <AlertTriangle size={19} />;
  if (status === "FAIL") return <XCircle size={19} />;

  return <Activity size={19} />;
}

export default function Welcome() {
  const { profileError, firebaseUser, loading: authLoading } = useAuth();

  const [mode, setMode] = useState<Mode>("home");

  const [studentId, setStudentId] = useState("");
  const [pin, setPin] = useState("");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);

  const [msg, setMsg] = useState("");
  const [form, setForm] = useState<Record<string, string>>({});

  // Registration success information
  const [registrationReference, setRegistrationReference] = useState("");
  const registrationLock = useRef(false);

  const [lastAuthError, setLastAuthError] = useState("");
  const [diagnostics, setDiagnostics] = useState<DiagnosticResult[]>([]);
  const [testing, setTesting] = useState(false);
  const [diagnosticTime, setDiagnosticTime] = useState("");

  const update = (key: string, value: string) => {
    setForm(previous => ({
      ...previous,
      [key]: value
    }));
  };

  async function run(fn: () => Promise<unknown>) {
    setBusy(true);
    setMsg("");

    try {
      await fn();
    } catch (error: unknown) {
      console.error("Academy operation error:", error);

      const firebaseError = error as {
        code?: string;
        message?: string;
      };

      const code = firebaseError.code || "unknown";

      if (code.startsWith("auth/")) {
        setLastAuthError(code);
      }

      setMsg(
        firebaseError.code
          ? `Error: ${firebaseError.code} — ${
              code.startsWith("auth/")
                ? explainAuthError(code)
                : firebaseError.message || "Please try again."
            }`
          : firebaseError.message || "Something went wrong. Please try again."
      );
    } finally {
      setBusy(false);
    }
  }

  async function runDiagnostics() {
    setTesting(true);
    setDiagnostics([]);

    const results: DiagnosticResult[] = [];

    const add = (
      name: string,
      status: TestStatus,
      details: string
    ) => {
      results.push({
        name,
        status,
        details
      });

      setDiagnostics([...results]);
    };

    // 1. Firebase configuration

    if (firebaseConfigured) {
      add(
        "Firebase configuration",
        "PASS",
        "Required Firebase configuration values are present."
      );
    } else {
      add(
        "Firebase configuration",
        "FAIL",
        `Missing configuration values: ${missingFirebaseConfig.join(", ")}. Check GitHub repository secrets and the deployment workflow.`
      );
    }

    // 2. Expected Firebase project

    if (firebaseInitializationError) {
      add(
        "Firebase app configuration consistency",
        "FAIL",
        `${firebaseInitializationError} Existing app project: ${actualFirebaseProjectId || "unknown"}; build project: ${firebaseProjectId || "empty"}. No Firebase services were initialized from the mismatched app.`
      );
    } else if (actualFirebaseProjectId === EXPECTED_PROJECT_ID) {
      add(
        "Firebase project ID",
        "PASS",
        `The initialized Firebase app (name: ${actualFirebaseAppName || "unknown"}) uses project ${actualFirebaseProjectId}. App ID: ${actualFirebaseAppId || "not available"}.`
      );
    } else {
      add(
        "Firebase project ID",
        "FAIL",
        `Expected initialized app project ${EXPECTED_PROJECT_ID}, but the actual initialized app reports ${actualFirebaseProjectId || "not initialized"}. Build configuration reports ${firebaseProjectId || "empty"}.`
      );
    }

    // 3. Authentication initialization

    if (auth) {
      add(
        "Authentication initialization",
        "PASS",
        "Firebase Authentication has been initialized in this application."
      );
    } else {
      add(
        "Authentication initialization",
        "FAIL",
        "Authentication is unavailable because Firebase has not initialized correctly."
      );
    }

    // 4. Internet connection

    if (navigator.onLine) {
      add(
        "Browser network status",
        "PASS",
        "The browser reports that an internet connection is available. This does not guarantee that Firebase services are reachable."
      );
    } else {
      add(
        "Browser network status",
        "FAIL",
        "The browser reports that the device is offline. Check Wi-Fi or mobile data."
      );
    }

    // 5. App Check

    if (appCheckConfigured && appCheck) {
      add(
        "App Check client configuration",
        "PASS",
        "An App Check provider has been configured in the application. This does not verify server-side enforcement or token acceptance."
      );
    } else {
      add(
        "App Check client configuration",
        "WARNING",
        "The App Check provider is not initialized. Check the reCAPTCHA Enterprise site key if this application uses App Check. This alone does not prove that email/password login is failing."
      );
    }

    // 6. Latest authentication error

    if (lastAuthError) {
      add(
        "Latest authentication attempt",
        "FAIL",
        `${lastAuthError}: ${explainAuthError(lastAuthError)}`
      );
    } else {
      add(
        "Latest authentication attempt",
        "NOT TESTED",
        "No authentication error has been recorded during this page session. Try signing in to capture an actual error."
      );
    }

    // 7. Identify the exact signed-in account

    const currentUser = auth?.currentUser ?? null;

    if (currentUser) {
      add(
        "Current signed-in account",
        "PASS",
        `Email: ${currentUser.email || "Email not available"} | UID: ${currentUser.uid}. The profile check below uses this exact UID at users/${currentUser.uid}.`
      );
    } else {
      add(
        "Current signed-in account",
        "NOT TESTED",
        "There is no authenticated user in this browser session. Sign in first, then return to System Diagnostics. The tester will not assume which account you intended to use."
      );
    }

    // 8. Verify Firestore database target

    if (
      db &&
      actualFirestoreProjectId === EXPECTED_PROJECT_ID &&
      actualFirestoreAppName === actualFirebaseAppName
    ) {
      add(
        "Firestore database target",
        "PASS",
        `Actual Firestore instance is attached to Firebase app "${actualFirestoreAppName}" in project "${actualFirestoreProjectId}". Database: (default). The profile check uses a server-only read.`
      );
    } else {
      add(
        "Firestore database target",
        "FAIL",
        `Actual Firestore app/project mismatch or unavailable. Firestore app: ${actualFirestoreAppName || "none"}; Firestore project: ${actualFirestoreProjectId || "none"}; Auth app: ${actualFirebaseAppName || "none"}; initialized project: ${actualFirebaseProjectId || "none"}.`
      );
    }

    // 9. Check Firestore profile using server-only read

    if (currentUser && db) {
      try {
        const profilePath = `users/${currentUser.uid}`;

        const snapshot = await getDocFromServer(
          doc(db, "users", currentUser.uid)
        );

        if (!snapshot.exists()) {
          add(
            "Firestore user profile",
            "FAIL",
            `The Firestore server confirmed that the document does not exist at ${profilePath}. This result came directly from the server, not the local cache. Verify the project, database and document ID.`
          );
        } else {
          const profile = snapshot.data();

          const role =
            typeof profile.role === "string"
              ? profile.role.trim()
              : "";

          const validRoles = [
            "admin",
            "superAdmin",
            "teacher",
            "student"
          ];

          if (!role) {
            add(
              "Firestore user profile",
              "WARNING",
              `The document exists at ${profilePath}, but its role field is missing or empty. Add the correct role to this profile.`
            );
          } else if (!validRoles.includes(role)) {
            const lowerRole = role.toLowerCase();

            if (lowerRole === "admin") {
              add(
                "Firestore user profile",
                "WARNING",
                `The document exists, but its role is "${role}". Your Firestore rules expect the exact lowercase value "admin". Change "Admin" to "admin" in this document.`
              );
            } else if (lowerRole === "superadmin") {
              add(
                "Firestore user profile",
                "WARNING",
                `The document exists, but its role is "${role}". Your Firestore rules expect the exact value "superAdmin" for this role.`
              );
            } else {
              add(
                "Firestore user profile",
                "WARNING",
                `The document exists, but role "${role}" is not recognized. Expected: admin, superAdmin, teacher or student.`
              );
            }
          } else if (profile.active === false) {
            add(
              "Firestore user profile",
              "WARNING",
              `The document exists and role is "${role}", but active is false. Activate this profile if the account should be enabled.`
            );
          } else {
            add(
              "Firestore user profile",
              "PASS",
              `Server confirmed profile at ${profilePath}. Role: "${role}". Active: ${profile.active === true ? "true" : "not set"}. The document ID matches the signed-in UID.`
            );
          }
        }
      } catch (error: unknown) {
        const firestoreError = error as {
          code?: string;
          message?: string;
        };

        const code = firestoreError.code || "unknown";

        if (code.includes("permission-denied")) {
          add(
            "Firestore user profile",
            "FAIL",
            `Firestore Rules denied the server read for users/${currentUser.uid} (permission-denied). The tester cannot determine whether the document exists. Check that the signed-in user can read their own users/{uid} document. Do not create another profile because of this error.`
          );
        } else if (
          code.includes("unavailable") ||
          code.includes("network")
        ) {
          add(
            "Firestore user profile",
            "WARNING",
            `Firestore could not be reached (${code}). Check the connection and try again. This does not prove that the profile is missing.`
          );
        } else {
          add(
            "Firestore user profile",
            "WARNING",
            `The server profile read failed with ${code}: ${firestoreError.message || "No further error message was provided."} The document's existence has not been established.`
          );
        }
      }
    } else {
      add(
        "Firestore user profile",
        "NOT TESTED",
        currentUser
          ? "Firestore is not initialized, so the profile cannot be checked."
          : "No signed-in account is available. Sign in first; then run this test again."
      );
    }

    // 10. Independently compare the same document through Firestore REST.

    if (currentUser && app && firebaseProjectId) {
      try {
        const idToken = await currentUser.getIdToken();

        const documentName = `projects/${firebaseProjectId}/databases/(default)/documents/users/${currentUser.uid}`;

        const endpoint = `https://firestore.googleapis.com/v1/${documentName}`;

        const response = await fetch(endpoint, {
          method: "GET",
          headers: {
            Authorization: `Bearer ${idToken}`,
            Accept: "application/json"
          },
          cache: "no-store"
        });

        if (response.status === 200) {
          const body = await response.json() as {
            name?: string;
            fields?: Record<string, unknown>;
          };

          add(
            "Firestore REST profile comparison",
            "PASS",
            `Firestore REST API returned HTTP 200 for the same authenticated UID. Resource: ${body.name || documentName}. This indicates the document is visible through REST. Compare this with the SDK result above. No profile fields or authentication token are included in this report.`
          );
        } else if (response.status === 404) {
          add(
            "Firestore REST profile comparison",
            "FAIL",
            `Firestore REST API returned HTTP 404 for the same project, (default) database and UID. This independently reports that the requested document was not found. This does not create or modify data.`
          );
        } else if (response.status === 403) {
          const errorBody = await response.json().catch(() => null) as {
            error?: {
              status?: string;
              message?: string;
            };
          } | null;

          add(
            "Firestore REST profile comparison",
            "WARNING",
            `Firestore REST API returned HTTP 403 (${errorBody?.error?.status || "PERMISSION_DENIED"}). The REST request was denied; this response does not establish whether the document exists. ${errorBody?.error?.message || ""}`
          );
        } else {
          const errorBody = await response.json().catch(() => null) as {
            error?: {
              status?: string;
              message?: string;
            };
          } | null;

          add(
            "Firestore REST profile comparison",
            "WARNING",
            `Firestore REST API returned HTTP ${response.status} (${errorBody?.error?.status || "unknown"}). ${errorBody?.error?.message || "The document existence could not be established by REST."}`
          );
        }
      } catch (error: unknown) {
        const restError = error as {
          name?: string;
          message?: string;
        };

        add(
          "Firestore REST profile comparison",
          "WARNING",
          `The independent REST request could not be completed (${restError.name || "error"}). ${restError.message || "Network or browser policy prevented the request."} The SDK result remains separate; no data was modified.`
        );
      }
    } else {
      add(
        "Firestore REST profile comparison",
        "NOT TESTED",
        "A signed-in Firebase user, initialized Firebase app and project ID are required for the independent REST comparison."
      );
    }

    // 11. Explain what this test cannot establish

    add(
      "Firebase service verification",
      "NOT TESTED",
      "This tester does not perform a fake login or modify Firebase data. A successful configuration check does not prove that Firebase Authentication will accept a particular account's credentials."
    );

    setDiagnosticTime(new Date().toLocaleString());
    setTesting(false);
  }

  function downloadReport() {
    const report = [
      "MAGIC LEARNING ACADEMY",
      "SYSTEM DIAGNOSTIC REPORT",
      "----------------------------------------",
      `Date: ${diagnosticTime || new Date().toLocaleString()}`,
      `Project: ${firebaseProjectId || "Not configured"}`,
      `Browser online: ${navigator.onLine ? "Yes" : "No"}`,
      "",
      ...diagnostics.map(
        item =>
          `[${item.status}] ${item.name}\n${item.details}\n`
      ),
      "",
      "SECURITY NOTE:",
      "This report may contain the currently signed-in account email and UID to help compare the exact Firebase profile path. It never contains passwords, API keys or student records."
    ].join("\n");

    const blob = new Blob([report], {
      type: "text/plain;charset=utf-8"
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "Magic-Academy-Diagnostic-Report.txt";
    link.click();

    URL.revokeObjectURL(url);
  }

  const back = () => {
    setMsg("");
    setMode("home");
  };

  return (
    <Page>
      <section className="welcome-wrap">

        {profileError && (
          <div
            className="notice error"
            role="alert"
            style={{ maxWidth: 680, margin: "0 auto 18px" }}
          >
            <strong>
              Account authenticated, but profile verification failed.
            </strong>

            <p>{profileError}</p>

            {firebaseUser?.uid && (
              <p>
                <strong>Authenticated UID:</strong>{" "}
                <code>{firebaseUser.uid}</code>
              </p>
            )}

            <p>
              Do not create another Firebase account or change security
              rules based only on this message. Open System Diagnostics
              and compare this exact UID with the Firestore document ID.
            </p>
          </div>
        )}

        {authLoading && (
          <div
            className="notice"
            role="status"
            style={{ maxWidth: 680, margin: "0 auto 18px" }}
          >
            Checking your authenticated account and academy profile…
          </div>
        )}

        <div className="hero-orbs">
          <span />
          <span />
          <span />
        </div>

        <div className="hero-copy">
          <div className="lion">🦁</div>

          <p className="kicker">
            YOUR ADVENTURE STARTS HERE
          </p>

          <h1>
            MAGIC <span>LEARNING</span>
            <br />
            ACADEMY
          </h1>

          <p className="tagline">
            Explore • Learn • Play • Achieve
          </p>

          <div className="grade-ribbon">
            NURSERY TO CLASS 8
          </div>
        </div>

        <div className="auth-card glass">

          {/* HOME */}

          {mode === "home" && (
            <>
              <h2>Welcome, Explorer!</h2>

              <p className="muted">
                Choose your way into the learning world.
              </p>

              <button
                className="btn primary full"
                onClick={() => setMode("student")}
              >
                <BookOpen /> STUDENT LOGIN
              </button>

              <button
                className="btn secondary full"
                onClick={() => setMode("admin")}
              >
                <ShieldCheck /> ADMIN LOGIN
              </button>

              <button
                className="btn warm full"
                onClick={() => {
                  setMsg("");
                  setRegistrationReference("");
                  setMode("signup");
                }}
              >
                <UserPlus /> STUDENT SIGN UP
              </button>

              <button
                className="btn ghost full"
                onClick={() => {
                  setMsg("");
                  setMode("diagnostics");
                  runDiagnostics();
                }}
              >
                <Activity size={19} /> SYSTEM DIAGNOSTICS
              </button>

              <p className="tiny muted">
                A safe, joyful place to learn every day.
              </p>
            </>
          )}

          {/* REGISTRATION SUCCESS SCREEN */}

          {mode === "registration-success" && (
            <div
              className="registration-success"
              role="status"
              aria-live="polite"
              style={{
                textAlign: "center",
                padding: "12px 4px"
              }}
            >
              <CheckCircle
                size={54}
                style={{
                  margin: "0 auto 12px",
                  display: "block"
                }}
              />

              <h2>Registration Submitted!</h2>

              <p className="muted">
                Your application has been received successfully.
              </p>

              <p>
                Your application is now pending administrator approval.
                Student login will be available only after approval.
              </p>

              <div
                className="notice"
                style={{
                  margin: "20px 0",
                  padding: 16,
                  overflowWrap: "anywhere"
                }}
              >
                <strong>Your Application Reference</strong>

                <p
                  style={{
                    fontSize: "1.15rem",
                    fontWeight: 900,
                    marginBottom: 0,
                    marginTop: 9,
                    letterSpacing: ".5px"
                  }}
                >
                  {registrationReference}
                </p>
              </div>

              <p className="tiny muted">
                Please keep this reference number safe. You may need it
                when enquiring about your application.
              </p>

              <button
                className="btn primary full"
                onClick={() => {
                  setMsg("");
                  setForm({});
                  setRegistrationReference("");
                  setMode("home");
                }}
              >
                RETURN TO WELCOME
              </button>
            </div>
          )}

          {/* SYSTEM DIAGNOSTICS */}

          {mode === "diagnostics" && (
            <>
              <button
                className="btn ghost"
                onClick={back}
              >
                <ArrowLeft size={18} /> BACK
              </button>

              <h2>
                <Activity
                  size={23}
                  style={{
                    verticalAlign: "middle",
                    marginRight: 7
                  }}
                />
                Academy System Tester
              </h2>

              <p className="muted">
                Check the application's configuration and identify
                possible causes of login problems.
              </p>

              <div
                style={{
                  padding: 13,
                  borderRadius: 13,
                  background: "#eee9ff",
                  marginBottom: 15,
                  fontSize: ".85rem"
                }}
              >
                <strong>Project:</strong>{" "}
                {firebaseProjectId || "Not configured"}

                <br />

                <strong>Database:</strong> (default)

                <br />

                <strong>Last test:</strong>{" "}
                {diagnosticTime || "Running tests…"}
              </div>

              {testing && (
                <p className="muted">
                  <RefreshCw
                    size={17}
                    style={{
                      verticalAlign: "middle",
                      marginRight: 7
                    }}
                  />
                  Running system checks…
                </p>
              )}

              {diagnostics.map((item, index) => (
                <div
                  key={`${item.name}-${index}`}
                  style={{
                    padding: 13,
                    margin: "10px 0",
                    borderRadius: 13,

                    background:
                      item.status === "PASS"
                        ? "#e7f8ef"
                        : item.status === "FAIL"
                          ? "#fff0ed"
                          : item.status === "WARNING"
                            ? "#fff6df"
                            : "#f0edfa",

                    color:
                      item.status === "PASS"
                        ? "#176447"
                        : item.status === "FAIL"
                          ? "#a13c2f"
                          : item.status === "WARNING"
                            ? "#805b16"
                            : "#62547e"
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      fontWeight: 900,
                      fontSize: ".9rem"
                    }}
                  >
                    <StatusIcon status={item.status} />

                    <span style={{ flex: 1 }}>
                      {item.name}
                    </span>

                    <small>{item.status}</small>
                  </div>

                  <p
                    style={{
                      margin: "8px 0 0",
                      fontSize: ".83rem",
                      lineHeight: 1.5
                    }}
                  >
                    {item.details}
                  </p>
                </div>
              ))}

              <button
                className="btn primary full"
                disabled={testing}
                onClick={runDiagnostics}
              >
                <RefreshCw size={18} />

                {testing
                  ? "TESTING…"
                  : "RUN TESTS AGAIN"}
              </button>

              <button
                className="btn secondary full"
                disabled={testing || diagnostics.length === 0}
                onClick={downloadReport}
              >
                <Download size={18} />
                DOWNLOAD DIAGNOSTIC REPORT
              </button>

              <p className="tiny muted">
                Note: A configuration test cannot confirm whether a
                particular password is correct. Firebase may also
                return a general invalid-credential error for several
                different credential problems.
              </p>
            </>
          )}

          {/* LOGIN, SIGNUP AND RECOVERY */}

          {mode !== "home" &&
            mode !== "diagnostics" &&
            mode !== "registration-success" && (
              <>
                <button
                  className="btn ghost"
                  onClick={back}
                >
                  <ArrowLeft size={18} /> BACK
                </button>

                {/* STUDENT LOGIN */}

                {mode === "student" && (
                  <>
                    <h2>Student Login</h2>

                    <label>
                      Student ID

                      <input
                        value={studentId}
                        onChange={e => setStudentId(e.target.value)}
                        autoComplete="username"
                        placeholder="Enter your Student ID"
                      />
                    </label>

                    <label>
                      Student PIN

                      <div className="input-wrap">
                        <input
                          value={pin}
                          onChange={e => setPin(e.target.value)}
                          type={show ? "text" : "password"}
                          inputMode="numeric"
                          autoComplete="current-password"
                          placeholder="Enter your PIN"
                        />

                        <button
                          className="eye"
                          onClick={() => setShow(!show)}
                          type="button"
                        >
                          {show ? <EyeOff /> : <Eye />}
                        </button>
                      </div>
                    </label>

                    <button
                      disabled={busy || !studentId || !pin}
                      className="btn primary full"
                      onClick={() =>
                        run(async () => {
                          const token = await studentLogin(
                            studentId.trim(),
                            pin
                          );

                          if (!auth) {
                            throw new Error(
                              "Firebase is not configured."
                            );
                          }

                          await signInWithCustomToken(auth, token);
                        })
                      }
                    >
                      {busy ? "Signing in…" : "SIGN IN"}
                    </button>

                    <button
                      className="text-btn"
                      onClick={() => setMode("forgot")}
                    >
                      Forgot PIN?
                    </button>
                  </>
                )}

                {/* ADMIN LOGIN */}

                {mode === "admin" && (
                  <>
                    <h2>Administrator Login</h2>

                    <label>
                      Email address

                      <input
                        type="email"
                        value={email}
                        onChange={e => setEmail(e.target.value)}
                        autoComplete="username"
                        placeholder="Admin email"
                      />
                    </label>

                    <label>
                      Password

                      <input
                        type="password"
                        value={password}
                        onChange={e => setPassword(e.target.value)}
                        autoComplete="current-password"
                        placeholder="Password"
                      />
                    </label>

                    <button
                      disabled={busy || !email.trim() || !password}
                      className="btn primary full"
                      onClick={() =>
                        run(async () => {
                          if (!auth) {
                            throw new Error(
                              "Firebase is not configured."
                            );
                          }

                          await signInWithEmailAndPassword(
                            auth,
                            email.trim().toLowerCase(),
                            password
                          );
                        })
                      }
                    >
                      {busy ? "Signing in…" : "SIGN IN"}
                    </button>

                    <button
                      className="text-btn"
                      onClick={() => setMode("forgot")}
                    >
                      Forgot Password?
                    </button>
                  </>
                )}

                {/* PASSWORD RECOVERY */}

                {mode === "forgot" && (
                  <>
                    <h2>Account Recovery</h2>

                    <p className="muted">
                      For administrator password recovery, enter the email
                      registered with Firebase. Student PIN recovery must
                      be completed by the school administrator after
                      identity verification.
                    </p>

                    <label>
                      Administrator email

                      <input
                        type="email"
                        value={email}
                        onChange={e => setEmail(e.target.value)}
                        placeholder="Enter administrator email"
                      />
                    </label>

                    <button
                      disabled={busy || !email.trim()}
                      className="btn primary full"
                      onClick={() =>
                        run(async () => {
                          if (!auth) {
                            throw new Error(
                              "Firebase is not configured."
                            );
                          }

                          await sendPasswordResetEmail(
                            auth,
                            email.trim().toLowerCase()
                          );

                          setMsg(
                            "Password recovery email sent, if the account exists."
                          );
                        })
                      }
                    >
                      SEND RESET EMAIL
                    </button>
                  </>
                )}

                {/* STUDENT REGISTRATION */}

                {mode === "signup" && (
                  <>
                    <h2>Student Registration</h2>

                    <p className="muted">
                      An administrator must approve your application
                      before login is enabled.
                    </p>

                    <div className="form-grid">
                      {[
                        "fullName",
                        "guardianName",
                        "mobile",
                        "address",
                        "schoolName",
                        "schoolAddress"
                      ].map(key => (
                        <label key={key}>
                          {
                            ({
                              fullName: "Student full name",
                              guardianName: "Parent / guardian name",
                              mobile: "Parent mobile number",
                              address: "Residential address",
                              schoolName: "School name",
                              schoolAddress: "School address"
                            } as Record<string, string>)[key]
                          }

                          <input
                            type="text"
                            value={form[key] || ""}
                            onChange={e =>
                              update(key, e.target.value)
                            }
                            required
                            maxLength={
                              key === "address" ||
                              key === "schoolAddress"
                                ? 300
                                : key === "mobile"
                                  ? 20
                                  : 120
                            }
                          />
                        </label>
                      ))}

                      <label>
                        Requested class

                        <select
                          value={form.gradeId || ""}
                          onChange={e =>
                            update("gradeId", e.target.value)
                          }
                        >
                          <option value="">Select class</option>

                          {GRADES.map(grade => (
                            <option
                              key={grade.id}
                              value={grade.id}
                            >
                              {grade.label}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>

                    <button
                      disabled={busy}
                      className="btn warm full"
                      onClick={() =>
                        run(async () => {
                          // Prevent duplicate registration submissions.
                          if (registrationLock.current) {
                            return;
                          }

                          registrationLock.current = true;

                          try {
                            const required = [
                              "fullName",
                              "guardianName",
                              "mobile",
                              "gradeId",
                              "address",
                              "schoolName",
                              "schoolAddress"
                            ];

                            if (
                              required.some(
                                key => !form[key]?.trim()
                              )
                            ) {
                              throw new Error(
                                "Please complete all seven required fields."
                              );
                            }

                            if (
                              !/^\+?[0-9\s()-]{7,20}$/.test(
                                form.mobile.trim()
                              )
                            ) {
                              throw new Error(
                                "Please enter a valid parent mobile number."
                              );
                            }

                            const result =
                              await submitRegistration(form);

                            // Save the actual reference returned by Firestore API.
                            setRegistrationReference(result.reference);

                            // Clear the submitted form.
                            setForm({});
                            setMsg("");

                            // Show the separate success screen.
                            setMode("registration-success");
                          } finally {
                            registrationLock.current = false;
                          }
                        })
                      }
                    >
                      {busy ? "Submitting…" : "SUBMIT REGISTRATION"}
                    </button>
                  </>
                )}

                {/* ERROR AND RECOVERY MESSAGES */}

                {msg && (
                  <div
                    className="notice error"
                    role="alert"
                  >
                    {msg}
                  </div>
                )}
              </>
            )}
        </div>
      </section>
    </Page>
  );
}
