// ─── BottomNav.jsx ──────────────────────────────────────────

const NAV = [
  { key: "home", label: "Home", icon: HomeIcon },
  { key: "scan", label: "Scan", icon: ScanIcon },
  { key: "ai", label: "AI Meals", icon: AIIcon },
  { key: "pantry", label: "Pantry", icon: PantryIcon }, // ADDED PANTRY
  { key: "exercise", label: "Exercise", icon: ExerciseIcon },
  { key: "diary", label: "Diary", icon: DiaryIcon },
  { key: "profile", label: "Profile", icon: UserIcon },
];

function ScanIcon({ size = 20 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
      <circle cx="12" cy="13" r="4" />
      <line x1="12" y1="17" x2="12" y2="21" />
      <line x1="8" y1="21" x2="16" y2="21" />
    </svg>
  );
}

// Added Pantry Icon (A simple chef hat / pan representation)
function PantryIcon({ size = 20 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M6 13h12v4a4 4 0 0 1-4 4H10a4 4 0 0 1-4-4v-4z" />
      <path d="M6 13V7a4 4 0 0 1 8 0v6" />
      <line x1="3" y1="9" x2="6" y2="9" />
      <line x1="18" y1="9" x2="21" y2="9" />
    </svg>
  );
}

export default function BottomNav({ active, onChange }) {
  return (
    <div
      style={{
        position: "absolute",
        bottom: 0,
        left: 0,
        right: 0,
        height: 80,
        background: "rgba(17,25,21,0.96)",
        backdropFilter: "blur(20px)",
        borderTop: "1px solid rgba(37,99,235,0.08)",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-around",
        padding: "0 4px 10px", // Reduced padding slightly to fit 7 items
        zIndex: 50,
      }}
    >
      {NAV.map(({ key, label, icon: Icon }) => {
        const isActive = active === key;
        return (
          <div
            key={key}
            onClick={() => onChange(key)}
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 4,
              cursor: "pointer",
              padding: "8px 4px",
              borderRadius: 16,
              transition: "all 0.2s",
              background: isActive ? "rgba(37,99,235,0.08)" : "transparent",
              color: isActive ? "var(--accent)" : "var(--text-muted)",
              flex: 1, // Ensures even spacing
            }}
          >
            <Icon size={20} />
            <span
              style={{
                fontSize: 8,
                fontFamily: "var(--font-head)",
                fontWeight: 700,
                letterSpacing: "0.04em",
                textTransform: "uppercase",
              }}
            >
              {label}
            </span>
          </div>
        );
      })}
    </div>
  );
}

// ── Inline SVG icons ──────────────────────────────────────────
function HomeIcon({ size = 20 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
      <polyline points="9 22 9 12 15 12 15 22" />
    </svg>
  );
}

function AIIcon({ size = 20 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 2a5 5 0 0 1 5 5v3a5 5 0 0 1-10 0V7a5 5 0 0 1 5-5z" />
      <path d="M8 10H5a2 2 0 0 0-2 2v1a9 9 0 0 0 18 0v-1a2 2 0 0 0-2-2h-3" />
      <line x1="12" y1="19" x2="12" y2="22" />
    </svg>
  );
}

function DiaryIcon({ size = 20 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="3" y="3" width="18" height="18" rx="3" />
      <line x1="8" y1="8" x2="16" y2="8" />
      <line x1="8" y1="12" x2="16" y2="12" />
      <line x1="8" y1="16" x2="12" y2="16" />
    </svg>
  );
}

function UserIcon({ size = 20 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </svg>
  );
}

function ExerciseIcon({ size = 20 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M18 8h1a4 4 0 0 1 0 8h-1" />
      <path d="M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8z" />
      <line x1="6" y1="1" x2="6" y2="4" />
      <line x1="10" y1="1" x2="10" y2="4" />
      <line x1="14" y1="1" x2="14" y2="4" />
    </svg>
  );
}
