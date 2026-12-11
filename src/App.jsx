// ─── App.jsx ─────────────────────────────────────────────────
// Circadian Health & Lifestyle Intelligence Platform
import { useState, useEffect } from "react";
import "./index.css";

import { auth } from "./firebase";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { storage } from "./utils/storage";
import { useVitalsEnhanced } from "./services/vitalsEnhanced";
import { totalPending } from "./services/pendingSync";

import AppShell from "./components/AppShell";
import VoiceLogModal from "./components/VoiceLogModal";
import MealPhotoModal from "./components/MealPhotoModal";
import LoginScreen from "./screens/LoginScreen";
import OnboardingScreen from "./screens/OnboardingScreen";
import DashboardScreen from "./screens/DashboardScreen";
import ProfileScreen from "./screens/ProfileScreen";
import RhythmHubScreen from "./screens/RhythmHubScreen";
import PlanScreen from "./screens/PlanScreen";
import AssessmentsScreen from "./screens/AssessmentsScreen";
import InsightsScreen from "./screens/InsightsScreen";
import GoalsScreen from "./screens/GoalsScreen";
import ReportsScreen from "./screens/ReportsScreen";
import SettingsScreen from "./screens/SettingsScreen";
import AdminScreen from "./screens/AdminScreen";
import CheckInScreen from "./screens/CheckInScreen";
import AIScreen from "./screens/AIScreen";
import NutritionScreen from "./screens/NutritionScreen";

function Splash({ label = "Circadian Health" }) {
  return (
    <div className="app" style={{ alignItems: "center", justifyContent: "center" }}>
      <div style={{ textAlign: "center" }}>
        <div style={{ width: 64, height: 64, borderRadius: 18, background: "linear-gradient(135deg, var(--primary), var(--accent2))", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 16px", fontSize: 30 }}>🌙</div>
        <div style={{ fontFamily: "var(--font-head)", fontWeight: 800, fontSize: 22, color: "var(--primary-dark)" }}>{label}</div>
        <div style={{ marginTop: 16 }}><div className="spinner" style={{ margin: "0 auto" }} /></div>
      </div>
    </div>
  );
}

export default function App() {
  const [authState, setAuthState] = useState("loading");
  const [user, setUser] = useState(null);
  const [tab, setTab] = useState("home");
  const [modal, setModal] = useState(null); // 'voice' | 'photo' | null
  const [refreshToken, setRefreshToken] = useState(0);
  const [pendingCount, setPendingCount] = useState(0);
  const { vitals, loading, error } = useVitalsEnhanced();

  const uid = user?.uid;

  useEffect(() => {
    if (!auth) {
      // No Firebase config — allow local demo mode (data stays in browser).
      setAuthState("login");
      return undefined;
    }
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!firebaseUser) {
        setAuthState("login");
        return;
      }
      const cachedUser = storage.getUser();
      if (cachedUser?.uid && cachedUser.uid !== firebaseUser.uid) {
        storage.clearUser();
      }
      const u = {
        uid: firebaseUser.uid,
        email: firebaseUser.email,
        name: firebaseUser.displayName,
      };
      storage.setUser(u);
      setUser(u);
      const profile = await storage.loadProfile(firebaseUser.uid);
      setAuthState(profile ? "app" : "onboarding");
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!uid) {
      setPendingCount(0);
      return undefined;
    }
    const update = () => setPendingCount(totalPending(uid));
    update();
    const t = setInterval(update, 5000);
    return () => clearInterval(t);
  }, [uid]);

  function handleLogin(u, needsOnboarding) {
    setUser(u);
    setAuthState(needsOnboarding ? "onboarding" : "app");
  }

  async function handleLogout() {
    if (auth) {
      try { await signOut(auth); } catch {}
    }
    storage.clearUser();
    setUser(null);
    setAuthState("login");
  }

  function bumpRefresh() {
    setRefreshToken((t) => t + 1);
  }

  if (authState === "loading") return <Splash />;

  if (authState === "firebase-config-error") {
    return (
      <div className="app" style={{ alignItems: "center", justifyContent: "center", padding: 28 }}>
        <div className="card" style={{ maxWidth: 460, textAlign: "center" }}>
          <div style={{ fontSize: 34, marginBottom: 10 }}>🔧</div>
          <div style={{ fontFamily: "var(--font-head)", fontWeight: 700, fontSize: 17, marginBottom: 8 }}>Firebase not configured</div>
          <div style={{ fontSize: 13, color: "var(--text-muted)", lineHeight: 1.6 }}>
            Add <code>REACT_APP_FIREBASE_API_KEY</code> and <code>REACT_APP_FIREBASE_PROJECT_ID</code> to the root <code>.env</code> file, then restart.
            The app can also run with local-only storage if you remove the auth gate.
          </div>
        </div>
      </div>
    );
  }

  if (authState === "login") {
    return (
      <div className="app">
        <div style={{ flex: 1, overflowY: "auto", display: "flex", justifyContent: "center" }}>
          <div style={{ width: "100%", maxWidth: 480 }}>
            <LoginScreen onLogin={handleLogin} />
          </div>
        </div>
      </div>
    );
  }

  if (authState === "onboarding") {
    return (
      <div className="app">
        <div style={{ flex: 1, overflowY: "auto", display: "flex", justifyContent: "center" }}>
          <div style={{ width: "100%", maxWidth: 640 }}>
            <OnboardingScreen user={user} onDone={() => setAuthState("app")} />
          </div>
        </div>
      </div>
    );
  }

  // ── Main app ─────────────────────────────────────────────
  return (
    <>
      <AppShell tab={tab} onNavigate={setTab} user={user}>
        {pendingCount > 0 && (
          <div style={{ padding: "8px 16px", background: "rgba(255,179,71,0.08)", borderBottom: "1px solid rgba(255,179,71,0.25)", fontSize: 12, color: "var(--orange)", fontWeight: 600 }}>
            Some changes are saved on this device and will sync when you're back online.
          </div>
        )}
        {error && (
          <div style={{ padding: "8px 16px", background: "rgba(220,38,38,0.07)", borderBottom: "1px solid rgba(220,38,38,0.2)", fontSize: 12, color: "var(--red)", fontWeight: 600 }}>
            {error}
          </div>
        )}
        {tab === "home" && (
          <DashboardScreen
            uid={uid}
            user={user}
            refreshToken={refreshToken}
            onNavigate={setTab}
            onOpenVoice={() => setModal("voice")}
            onOpenPhoto={() => setModal("photo")}
          />
        )}
        {tab === "profile" && <ProfileScreen onLogout={handleLogout} />}
        {tab === "rhythm" && (
          <RhythmHubScreen
            uid={uid}
            refreshToken={refreshToken}
            onOpenVoice={() => setModal("voice")}
            onOpenPhoto={() => setModal("photo")}
          />
        )}
        {tab === "plan" && <PlanScreen uid={uid} refreshToken={refreshToken} onNavigate={setTab} />}
        {/* Deep-link tabs (reachable from cards/buttons inside Plan) */}
        {tab === "track" && (
          <RhythmHubScreen
            uid={uid}
            refreshToken={refreshToken}
            onOpenVoice={() => setModal("voice")}
            onOpenPhoto={() => setModal("photo")}
          />
        )}
        {tab === "assessments" && <AssessmentsScreen uid={uid} />}
        {tab === "insights" && <InsightsScreen uid={uid} refreshToken={refreshToken} onNavigate={setTab} />}
        {tab === "goals" && <GoalsScreen uid={uid} refreshToken={refreshToken} />}
        {tab === "nutrition" && <NutritionScreen vitals={vitals} refreshToken={refreshToken} />}
        {tab === "reports" && <ReportsScreen uid={uid} refreshToken={refreshToken} />}
        {tab === "settings" && <SettingsScreen uid={uid} onLogout={handleLogout} onNavigate={setTab} />}
        {tab === "admin" && <AdminScreen uid={uid} refreshToken={refreshToken} />}
        {tab === "checkin" && <CheckInScreen uid={uid} refreshToken={refreshToken} />}
        {tab === "assistant" && <AIScreen vitals={vitals} />}
      </AppShell>

      {modal === "voice" && (
        <VoiceLogModal
          uid={uid}
          onClose={() => setModal(null)}
          onSaved={async (input) => {
            const { eventStore } = await import("./services/events");
            await eventStore.add(uid, input);
            bumpRefresh();
          }}
        />
      )}
      {modal === "photo" && (
        <MealPhotoModal
          uid={uid}
          onClose={() => setModal(null)}
          onSaved={async (input) => {
            const { eventStore } = await import("./services/events");
            await eventStore.add(uid, input);
            bumpRefresh();
          }}
        />
      )}
    </>
  );
}
