import { useState } from "react";
import {
  BookOpen,
  ShieldCheck,
  UserPlus,
  ArrowLeft,
  Eye,
  EyeOff
} from "lucide-react";

import {
  signInWithEmailAndPassword,
  signInWithCustomToken,
  sendPasswordResetEmail
} from "firebase/auth";

import { auth } from "../lib/firebase";
import { studentLogin, submitRegistration } from "../lib/api";
import { Page } from "../components/Shell";
import { GRADES } from "../types";

type Mode = "home" | "student" | "admin" | "signup" | "forgot";

export default function Welcome() {
  const [mode, setMode] = useState<Mode>("home");
  const [studentId, setStudentId] = useState("");
  const [pin, setPin] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [form, setForm] = useState<Record<string, string>>({});

  const update = (key: string, value: string) => {
    setForm(previous => ({ ...previous, [key]: value }));
  };

  async function run(fn: () => Promise<unknown>) {
    setBusy(true);
    setMsg("");

    try {
      await fn();
    } catch (error: unknown) {
      console.error("Academy authentication error:", error);

      const firebaseError = error as {
        code?: string;
        message?: string;
      };

      setMsg(
        firebaseError.code
          ? `Authentication error: ${firebaseError.code}`
          : firebaseError.message || "Something went wrong. Please try again."
      );
    } finally {
      setBusy(false);
    }
  }

  const back = () => {
    setMsg("");
    setMode("home");
  };

  return (
    <Page>
      <section className="welcome-wrap">

        <div className="hero-orbs">
          <span />
          <span />
          <span />
        </div>

        <div className="hero-copy">
          <div className="lion">🦁</div>
          <p className="kicker">YOUR ADVENTURE STARTS HERE</p>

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
                onClick={() => setMode("signup")}
              >
                <UserPlus /> STUDENT SIGN UP
              </button>

              <p className="tiny muted">
                A safe, joyful place to learn every day.
              </p>
            </>
          )}

          {mode !== "home" && (
            <>
              <button className="btn ghost" onClick={back}>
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
                          throw new Error("Firebase is not configured.");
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
                          throw new Error("Firebase is not configured.");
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
                          throw new Error("Firebase is not configured.");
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
                            key === "address" || key === "schoolAddress"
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
                          <option key={grade.id} value={grade.id}>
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

                        const result = await submitRegistration(form);

                        setMsg(
                          `Application submitted. Reference: ${result.reference}. Approval is required before access is granted.`
                        );

                        setForm({});
                      })
                    }
                  >
                    {busy ? "Submitting…" : "SUBMIT REGISTRATION"}
                  </button>
                </>
              )}

              {msg && (
                <div className="notice" role="status">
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
