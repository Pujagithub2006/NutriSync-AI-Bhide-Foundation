// ─── AppShell.jsx ────────────────────────────────────────────
// Responsive navigation: collapsible sidebar on desktop,
// top bar + bottom nav on mobile.
import {
  Home,
  User,
  ClipboardList,
  CalendarClock,
  Waves,
  UtensilsCrossed,
  Lightbulb,
  Target,
  FileText,
  Settings,
  ChevronLeft,
  ChevronRight,
  Moon,
} from "lucide-react";
import { useState } from "react";

export const NAV_ITEMS = [
  { key: "home", label: "Home", icon: Home },
  { key: "profile", label: "My Profile", icon: User },
  { key: "assessments", label: "Assessments", icon: ClipboardList },
  { key: "track", label: "Daily Tracking", icon: CalendarClock },
  { key: "rhythm", label: "My Rhythm", icon: Waves },
  { key: "nutrition", label: "Nutrition", icon: UtensilsCrossed },
  { key: "insights", label: "Insights", icon: Lightbulb },
  { key: "goals", label: "Goals & Reminders", icon: Target },
  { key: "reports", label: "Reports", icon: FileText },
  { key: "settings", label: "Settings", icon: Settings },
];

export const TAB_TITLES = Object.fromEntries(
  NAV_ITEMS.map((n) => [n.key, n.label]),
);

export default function AppShell({ tab, onNavigate, children, user }) {
  const [collapsed, setCollapsed] = useState(false);
  const title = TAB_TITLES[tab] || "Circadian Health";

  return (
    <div className="app">
      {/* Desktop sidebar */}
      <aside className={`sidebar ${collapsed ? "collapsed" : ""}`}>
        <div className="brand">
          <div className="brand-mark">
            <Moon size={18} strokeWidth={2.4} />
          </div>
          <span className="brand-text">Circadian Health</span>
        </div>
        <nav style={{ flex: 1 }}>
          {NAV_ITEMS.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              className={`nav-item ${tab === key ? "active" : ""}`}
              onClick={() => onNavigate(key)}
              title={collapsed ? label : undefined}
            >
              <Icon size={19} strokeWidth={2.2} />
              <span className="nav-label">{label}</span>
            </button>
          ))}
        </nav>
        <div className="sidebar-footer">
          <button
            className="nav-item"
            onClick={() => setCollapsed((c) => !c)}
            style={{ width: "100%" }}
          >
            {collapsed ? (
              <ChevronRight size={18} />
            ) : (
              <>
                <ChevronLeft size={18} />
                <span className="nav-label">Collapse</span>
              </>
            )}
          </button>
          {user?.email && !collapsed && (
            <div
              style={{
                padding: "8px 12px 4px",
                fontSize: 11,
                color: "var(--text-faint)",
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              {user.email}
            </div>
          )}
        </div>
      </aside>

      {/* Main column */}
      <div className="app-main">
        <div className="mobile-topbar">
          <div className="brand-mark" style={{ width: 30, height: 30, borderRadius: 9 }}>
            <Moon size={15} strokeWidth={2.4} />
          </div>
          <span className="title">{title}</span>
        </div>
        <div style={{ flex: 1, overflow: "hidden", display: "flex", flexDirection: "column" }}>
          {children}
        </div>
        {/* Mobile bottom nav — primary 5 + "More" is overkill; show all 10 in scrollable row */}
        <nav className="bottom-nav">
          <div
            className="bottom-nav-inner"
            style={{ overflowX: "auto", scrollbarWidth: "none" }}
          >
            {NAV_ITEMS.map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                className={`bottom-nav-item ${tab === key ? "active" : ""}`}
                onClick={() => onNavigate(key)}
                style={{ minWidth: 64, flex: "0 0 auto" }}
              >
                <Icon size={19} strokeWidth={2.2} />
                <span>{label.split(" ")[0]}</span>
              </button>
            ))}
          </div>
        </nav>
      </div>
    </div>
  );
}
