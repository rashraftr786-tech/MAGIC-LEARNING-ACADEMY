import { Navigate, Route, Routes } from "react-router-dom";
import type { ReactNode } from "react";
import { useAuth } from "./state/AuthContext";
import { firebaseConfigured } from "./lib/firebase";
import Welcome from "./pages/Welcome";
import Student from "./pages/Student";
import Admin from "./pages/Admin";
import { Page } from "./components/Shell";

function Guard({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <Page>
        <div className="loading-orb">🦁</div>
        <h2 className="center">Opening the academy…</h2>
      </Page>
    );
  }

  return user ? children : <Navigate to="/" replace />;
}

export default function App() {
  const { user } = useAuth();

  return (
    <>
      {!firebaseConfigured && (
        <div className="config-banner">
          Preview mode: Firebase is not configured. Add your Firebase web app
          values to <code>.env</code> to enable real accounts and data.
        </div>
      )}

      <Routes>
        <Route
          path="/"
          element={
            user ? (
              <Navigate to={user.role === "student" ? "/learn" : "/admin"} />
            ) : (
              <Welcome />
            )
          }
        />
        <Route
          path="/learn"
          element={
            <Guard>
              <Student />
            </Guard>
          }
        />
        <Route
          path="/admin"
          element={
            <Guard>
              <Admin />
            </Guard>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}
