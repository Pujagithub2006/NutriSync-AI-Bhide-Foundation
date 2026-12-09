// ─── AppShell.jsx ────────────────────────────────────────────
// Minimal top navigation: Home · Rhythm · Plan, plus a "More"
// menu for secondary sections. Mobile uses a floating dock.
import { useState } from "react";
import {
  Home, Waves, Compass, UtensilsCrossed, FileText,
  User, Settings, Moon, Menu, X,
} from "lucide-react";

export const NAV_ITEMS = [
  { key: "home", label: "Home", icon: Home },
  { key: "rhythm", label: "Rhythm", icon: Waves },
  { key: "plan", label: "Plan", icon: Compass },
  { key: "nutrition", label: "Nutrition", icon: UtensilsCrossed },
  { key: "reports", label: "Reports", icon: FileText },
  { key: "profile", label: "Profile", icon: User },
  { key: "settings", label: "Settings", icon: Settings },
];

const MAIN_KEYS = ["home", "rhythm", "plan"];
const MORE_KEYS = ["nutrition", "reports", "profile", "settings"];
// Legacy tab keys that should highlight "Plan"/"Rhythm" parents.
const TAB_ALIAS = {
  track: "rhythm", insights: "plan", goals: "plan", assessments: "plan",
  checkin: "plan", assistant: "plan", admin: "settings",
};

export const TAB_TITLES = {
  home: "Home", rhythm: "Rhythm", plan: "Plan",
  nutrition: "Nutrition", reports: "Reports", profile: "Profile", settings: "Settings",
  track: "Rhythm", insights: "Plan", goals: "Plan", assessments: "Assessments",
  checkin: "Check-in", assistant: "Assistant", admin: "Researcher",
};

export default function AppShell({ tab, onNavigate, children, user }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const activeKey = TAB_ALIAS[tab] || tab;
  const title = TAB_TITLES[tab] || "Circadian Health";
  const moreActive = MORE_KEYS.includes(activeKey);

  const navBtn = (item, compact = false) => {
    const Icon = item.icon;
    const active = activeKey === item.key;
    return (
      <button
        key={item.key}
        className={compact ? "bottom-nav-item" : "topnav-item"}
        data-active={active || undefined}
        onClick={() => { onNavigate(item.key); setMenuOpen(false); }}
        title={item.label}
      >
        <Icon size={compact ? 20 : 17} strokeWidth={2.2} />
        <span>{item.label}</span>
      </button>
    );
  };

  return (
    <div className="app">
      {/* Top navigation */}
      <header className="topnav">
        <button className="topnav-brand" onClick={() => onNavigate("home")}>
          <span className="topnav-mark"><Moon size={17} strokeWidth={2.4} /></span>
          <span className="topnav-name">Circadian<span>Health</span></span>
        </button>

        <nav className="topnav-links">
          {NAV_ITEMS.slice(0, 3).map((i) => navBtn(i))}
        </nav>

        <div className="topnav-right">
          <div className="topnav-more-wrap">
            <button
              className={`topnav-item ${moreActive ? "active" : ""}`}
              onClick={() => setMenuOpen((o) => !o)}
            >
              {menuOpen ? <X size={17} /> : <Menu size={17} />}
              <span>More</span>
            </button>
            {menuOpen && (
              <div className="topnav-dropdown">
                {NAV_ITEMS.slice(3).map((i) => navBtn(i))}
                {user?.email && (
                  <div className="topnav-email">{user.email}</div>
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Page title bar (mobile) */}
      <div className="mobile-titlebar">
        <span className="mobile-titlebar-mark"><Moon size={15} strokeWidth={2.4} /></span>
        <span className="mobile-titlebar-title">{title}</span>
      </div>

      <main className="app-content">
        {children}
      </main>

      {/* Mobile bottom dock */}
      <nav className="bottom-nav">
        <div className="bottom-nav-inner">
          {NAV_ITEMS.slice(0, 4).map((i) => navBtn(i, true))}
          <button
            className={`bottom-nav-item ${moreActive ? "active" : ""}`}
            onClick={() => setMenuOpen(true)}
          >
            <Menu size={20} strokeWidth={2.2} />
            <span>More</span>
          </button>
        </div>
      </nav>

      {/* "More" sheet */}
      {menuOpen && (
        <div className="modal-backdrop" onClick={() => setMenuOpen(false)}>
          <div className="modal-sheet" style={{ maxHeight: "60svh" }} onClick={(e) => e.stopPropagation()}>
            <div style={{ fontFamily: "var(--font-head)", fontWeight: 800, fontSize: 17, marginBottom: 14 }}>Menu</div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              {NAV_ITEMS.slice(4).map((i) => {
                const Icon = i.icon;
                const active = activeKey === i.key;
                return (
                  <button
                    key={i.key}
                    className="assess-option"
                    style={{
                      display: "flex", alignItems: "center", gap: 10,
                      borderColor: active ? "var(--accent)" : "var(--border-strong)",
                      background: active ? "rgba(37,99,235,0.07)" : "var(--surface)",
                      color: active ? "var(--primary)" : "var(--text)",
                      fontWeight: active ? 700 : 500,
                    }}
                    onClick={() => { onNavigate(i.key); setMenuOpen(false); }}
                  >
                    <Icon size={18} /> {i.label}
                  </button>
                );
              })}
            </div>
            {user?.email && (
              <div style={{ marginTop: 14, fontSize: 12, color: "var(--text-faint)", textAlign: "center" }}>{user.email}</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
