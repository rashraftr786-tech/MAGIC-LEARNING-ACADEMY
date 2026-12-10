import { createContext, useContext, useEffect, useState } from "react";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import type { AcademyUser } from "../types";
import { auth, db, firebaseConfigured } from "../lib/firebase";

type AuthValue = {
  user: AcademyUser | null;
  loading: boolean;
  logout: () => Promise<void>;
};

const Ctx = createContext<AuthValue>({
  user: null,
  loading: false,
  logout: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AcademyUser | null>(null);
  const [loading, setLoading] = useState(firebaseConfigured);

  useEffect(() => {
    // Copy the nullable exports into local constants so TypeScript can
    // safely narrow them for use inside the asynchronous auth callback.
    const firebaseAuth = auth;
    const firestore = db;

    if (!firebaseAuth || !firestore) {
      setLoading(false);
      return;
    }

    return onAuthStateChanged(firebaseAuth, async (currentUser) => {
      if (!currentUser) {
        setUser(null);
        setLoading(false);
        return;
      }

      try {
        const userSnapshot = await getDoc(
          doc(firestore, "users", currentUser.uid)
        );

        if (userSnapshot.exists()) {
          setUser({
            uid: currentUser.uid,
            ...userSnapshot.data(),
          } as AcademyUser);
        } else {
          setUser(null);
        }
      } catch (error) {
        console.error("Unable to load the signed-in user profile:", error);
        setUser(null);
      } finally {
        setLoading(false);
      }
    });
  }, []);

  const logout = async () => {
    const firebaseAuth = auth;
    if (firebaseAuth) {
      await signOut(firebaseAuth);
    }
    setUser(null);
  };

  return (
    <Ctx.Provider value={{ user, loading, logout }}>
      {children}
    </Ctx.Provider>
  );
}

export const useAuth = () => useContext(Ctx);
