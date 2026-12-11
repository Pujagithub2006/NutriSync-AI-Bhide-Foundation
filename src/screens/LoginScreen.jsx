import { useState } from "react";
import { storage } from "../utils/storage";
import { auth } from "../firebase";
import { APP_VERSION, APP_RELEASE } from "../version";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
} from "firebase/auth";

export default function LoginScreen({ onLogin }) {
  const firebaseReady = !!auth;

  function handleDemoLogin() {
    const uid = `local-${Date.now().toString(36)}`;
    const user = { uid, email: "demo@local", name: "Demo User" };
    const cachedUser = storage.getUser();
    if (cachedUser?.uid && cachedUser.uid !== user.uid) {
      storage.clearUser();
    }
    storage.setUser(user);
    onLogin(user, true); // needs onboarding
  }

  const [mode, setMode] = useState("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit() {
    setError("");
    setLoading(true);

    if (!email || !password) {
      setError("Please fill all fields.");
      setLoading(false);
      return;
    }

    try {
      if (mode === "signup") {
        if (!name.trim()) {
          setError("Please enter your name.");
          setLoading(false);
          return;
        }
        const result = await createUserWithEmailAndPassword(
          auth,
          email.trim(),
          password,
        );
        if (result.user && name) {
          await updateProfile(result.user, { displayName: name.trim() });
        }
        const user = {
          uid: result.user.uid,
          email: result.user.email,
          name: name.trim() || result.user.displayName,
        };
        const cachedUser = storage.getUser();
        if (cachedUser?.uid && cachedUser.uid !== user.uid) {
          storage.clearUser();
        }
        storage.setUser(user);
        onLogin(user, true); // needs onboarding
      } else {
        const result = await signInWithEmailAndPassword(
          auth,
          email.trim(),
          password,
        );
        const user = {
          uid: result.user.uid,
          email: result.user.email,
          name: result.user.displayName,
        };
        const cachedUser = storage.getUser();
        if (cachedUser?.uid && cachedUser.uid !== user.uid) {
          storage.clearUser();
        }
        const profile = await storage.loadProfile(user.uid);
        storage.setUser(user);
        onLogin(user, !profile);
      }
    } catch (e) {
      const errorMessages = {
        "auth/invalid-email": "Invalid email address.",
        "auth/weak-password": "Password must be at least 6 characters.",
        "auth/email-already-in-use":
          "Email already registered. Please sign in.",
        "auth/invalid-credential": "Incorrect email or password.",
        "auth/user-not-found": "No account exists for this email.",
        "auth/wrong-password": "Incorrect email or password.",
        "auth/too-many-requests":
          "Too many attempts. Please wait and try again.",
        "auth/network-request-failed":
          "Could not reach Firebase. Check your internet connection.",
        "auth/operation-not-allowed":
          "Email/password sign-in is not enabled for this Firebase project.",
        "auth/unauthorized-domain":
          "This site is not authorized in Firebase Authentication settings.",
      };
      setError(errorMessages[e.code] || e.message || "Login failed");
    }
    setLoading(false);
  }

  return (
    <div
      style={{
        flex: 1,
        display: "flex",
        flexDirection: "column",
        padding: "60px 28px 28px",
      }}
    >
      {/* Logo */}
      <div style={{ marginBottom: 40, animation: "slideUp 0.5s ease both" }}>
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 8,
            background: "rgba(37,99,235,0.1)",
            border: "1px solid rgba(37,99,235,0.2)",
            borderRadius: 100,
            padding: "6px 14px",
            marginBottom: 20,
          }}
        >
          <span style={{ fontSize: 16 }}>🥗</span>
          <span
            style={{
              fontSize: 11,
              fontFamily: "var(--font-head)",
              fontWeight: 700,
              color: "var(--accent)",
              letterSpacing: "0.08em",
              textTransform: "uppercase",
            }}
          >
            NutriSync AI
          </span>
        </div>
        <div
          style={{
            fontSize: 30,
            fontFamily: "var(--font-head)",
            fontWeight: 800,
            lineHeight: 1.15,
            whiteSpace: "pre-line",
          }}
        >
          {mode === "login" ? "Welcome\nback 👋" : "Create your\naccount ✨"}
        </div>
        <div
          style={{
            fontSize: 13,
            color: "var(--text-muted)",
            marginTop: 8,
            fontWeight: 300,
          }}
        >
          {mode === "login"
            ? "Sign in to continue your journey."
            : "Your AI nutritionist awaits."}
        </div>
      </div>

      {/* Form */}
      <div style={{ flex: 1 }}>
        {mode === "signup" && (
          <div className="input-group">
            <label className="input-label">Full Name</label>
            <input
              className="input-field"
              placeholder="Alex Johnson"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
        )}
        <div className="input-group">
          <label className="input-label">Email</label>
          <input
            className="input-field"
            type="email"
            placeholder="you@email.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div className="input-group">
          <label className="input-label">Password</label>
          <input
            className="input-field"
            type="password"
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSubmit()}
          />
        </div>

        {error && (
          <div
            style={{
              background: "rgba(255,94,94,0.08)",
              border: "1px solid rgba(255,94,94,0.25)",
              borderRadius: 12,
              padding: "10px 14px",
              fontSize: 12,
              color: "var(--red)",
              marginBottom: 14,
            }}
          >
            ⚠️ {error}
          </div>
        )}

        <button
          className="btn-primary"
          onClick={handleSubmit}
          disabled={loading}
          style={{
            marginBottom: 12,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 10,
          }}
        >
          {loading ? (
            <>
              <div className="spinner" /> Please wait…
            </>
          ) : mode === "login" ? (
            "Sign In"
          ) : (
            "Create Account"
          )}
        </button>
        <button
          className="btn-outline"
          onClick={() => {
            setMode(mode === "login" ? "signup" : "login");
            setError("");
          }}
        >
          {mode === "login"
            ? "Don't have an account? Sign up"
            : "Already have an account? Sign in"}
        </button>

        {!firebaseReady && (
          <>
            <div style={{ display: "flex", alignItems: "center", gap: 10, margin: "16px 0" }}>
              <div style={{ flex: 1, height: 1, background: "var(--border)" }} />
              <span style={{ fontSize: 10, color: "var(--text-faint)", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em" }}>or</span>
              <div style={{ flex: 1, height: 1, background: "var(--border)" }} />
            </div>
            <button className="btn-outline" onClick={handleDemoLogin}>
              Continue in demo mode (local only)
            </button>
            <div style={{ fontSize: 11, color: "var(--text-faint)", textAlign: "center", marginTop: 8, lineHeight: 1.5 }}>
              No Firebase configured — your data stays in this browser.
              Add REACT_APP_FIREBASE_* vars to .env for cloud sync.
            </div>
          </>
        )}
      </div>

      <div
        style={{
          textAlign: "center",
          fontSize: 10,
          color: "var(--text-muted)",
          marginTop: 20,
        }}
      >
        {firebaseReady ? "Secured by Firebase Authentication" : "Local demo mode"}
        <div style={{ marginTop: 6, color: "var(--text-faint)" }}>
          v{APP_VERSION} · {APP_RELEASE}
        </div>
      </div>
    </div>
  );
}
