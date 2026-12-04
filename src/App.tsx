import { NavLink, Route, Routes } from "react-router-dom";
import AgentActivity from "./pages/AgentActivity";
import BillAudit from "./pages/BillAudit";
import Complaints from "./pages/Complaints";
import Dashboard from "./pages/Dashboard";
import Forecast from "./pages/Forecast";
import Onboarding from "./pages/Onboarding";

const links = [
  ["/", "Dashboard"],
  ["/import", "Import bill"],
  ["/forecast", "Forecast"],
  ["/audit", "Bill audit"],
  ["/complaints", "Complaints"],
  ["/agent", "Agent activity"],
] as const;

export default function App() {
  return (
    <div className="min-h-screen">
      <header className="border-b border-sand bg-white/70">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-semibold tracking-wide text-pine">HaqGuard AI</p>
            <h1 className="text-2xl font-semibold">Predict, prevent and protect</h1>
          </div>
          <p className="max-w-sm text-sm text-clay">PESCO residential non-ToU household. Traditional meter. No extra hardware.</p>
        </div>
        <nav className="mx-auto flex max-w-6xl gap-2 overflow-x-auto px-4 pb-4">
          {links.map(([to, label]) => (
            <NavLink
              key={to}
              to={to}
              end={to === "/"}
              className={({ isActive }) =>
                `rounded-full px-4 py-2 text-sm font-semibold whitespace-nowrap ${
                  isActive ? "bg-pine text-white" : "bg-sand text-ink"
                }`
              }
            >
              {label}
            </NavLink>
          ))}
        </nav>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/import" element={<Onboarding />} />
          <Route path="/forecast" element={<Forecast />} />
          <Route path="/audit" element={<BillAudit />} />
          <Route path="/complaints" element={<Complaints />} />
          <Route path="/agent" element={<AgentActivity />} />
        </Routes>
      </main>
    </div>
  );
}
