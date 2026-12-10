import { createContext, useContext, useEffect, useState } from "react";
import { onAuthStateChanged, signOut, type User as FirebaseUser } from "firebase/auth";
import { doc, getDocFromServer } from "firebase/firestore";
import type { AcademyUser, Role } from "../types";
import { auth, db, firebaseConfigured } from "../lib/firebase";

type AuthValue = {
  user: AcademyUser | null;
  firebaseUser: FirebaseUser | null;
  loading: boolean;
  profileError: string;
  logout: () => Promise<void>;
};

const Ctx = createContext<AuthValue>({
  user: null,
  firebaseUser: null,
  loading: false,
  profileError: "",
  logout: async () => {},
});

const VALID_ROLES: Role[] = ["student", "teacher", "admin", "superAdmin"];

function describeProfileError(error: unknown): string {
  const firebaseError = error as { code?: string; message?: string };
  const code = firebaseError?.code || "unknown";
  if (code.includes("permission-denied")) {
    return "Your account is signed in, but Firestore denied access to your own users/{uid} profile. Check the deployed Firestore rules.";
  }
  if (code.includes("unavailable") || code.includes("network")) {
    return "Your account is signed in, but Firestore could not be reached. Check the connection and try again.";
  }
  return `Your account is signed in, but its Firestore profile could not be read (${code}): ${firebaseError?.message || "No further details were supplied."}`;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AcademyUser | null>(null);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [profileError, setProfileError] = useState("");
  const [loading, setLoading] = useState(firebaseConfigured);

  useEffect(() => {
    const firebaseAuth = auth;
    const firestore = db;
    if (!firebaseAuth || !firestore) {
      setLoading(false);
      return;
    }

    let active = true;
    let profileRequest = 0;

    const unsubscribe = onAuthStateChanged(firebaseAuth, async (currentUser) => {
      const requestId = ++profileRequest;
      if (!active) return;

      setFirebaseUser(currentUser);
      setUser(null);
      setProfileError("");

      if (!currentUser) {
        setLoading(false);
        return;
      }

      setLoading(true);
      try {
        // Always read from the server: a stale local cache must not decide
        // whether an administrator profile exists.
        const snapshot = await getDocFromServer(
          doc(firestore, "users", currentUser.uid)
        );
        if (!active || requestId !== profileRequest) return;

        if (!snapshot.exists()) {
          setProfileError(
            `Firebase Authentication succeeded for ${currentUser.email || currentUser.uid}, but Firestore returned no document at users/${currentUser.uid}. The profile must exist at this exact path in the (default) database.`
          );
          return;
        }

        const data = snapshot.data();
        const role = typeof data.role === "string" ? data.role.trim() : "";
        if (!VALID_ROLES.includes(role as Role)) {
          setProfileError(
            `The profile users/${currentUser.uid} exists, but its role is missing or invalid (${role || "empty"}). Expected one of: ${VALID_ROLES.join(", ")}.`
          );
          return;
        }
        if (data.active === false) {
          setProfileError(
            `The profile users/${currentUser.uid} exists, but active is false. Ask the Super Administrator to activate this account.`
          );
          return;
        }

        setUser({
          ...data,
          uid: currentUser.uid,
          role: role as Role,
          displayName:
            typeof data.displayName === "string" && data.displayName.trim()
              ? data.displayName
              : currentUser.displayName || currentUser.email || "Academy User",
        } as AcademyUser);
      } catch (error) {
        console.error("Unable to load the signed-in user profile:", error);
        if (active && requestId === profileRequest) {
          setProfileError(describeProfileError(error));
        }
      } finally {
        if (active && requestId === profileRequest) setLoading(false);
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const logout = async () => {
    const firebaseAuth = auth;
    if (firebaseAuth) await signOut(firebaseAuth);
    setUser(null);
    setFirebaseUser(null);
    setProfileError("");
  };

  return (
    <Ctx.Provider value={{ user, firebaseUser, loading, profileError, logout }}>
      {children}
    </Ctx.Provider>
  );
}

export const useAuth = () => useContext(Ctx);
