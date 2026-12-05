import { useEffect, useState } from "react";
import { Navigate, NavLink, Route, Routes } from "react-router-dom";
import BillAudit from "./pages/BillAudit";
import Complaints from "./pages/Complaints";
import Dashboard from "./pages/Dashboard";
import DataPrivacy from "./pages/DataPrivacy";
import Onboarding from "./pages/Onboarding";
import Registration from "./pages/Registration";
import type { Consumer, EmailProfile } from "@shared/types";

const links = [
  ["/", "Dashboard"],
  ["/import", "Import bill"],
  ["/audit", "Bill audit"],
  ["/complaints", "Complaints"],
  ["/data", "Data & privacy"],
] as const;

export default function App() {
  const [profile, setProfile] = useState<EmailProfile | null>(null);
  const [consumer, setConsumer] = useState<Consumer | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([fetch("/api/profile"), fetch("/api/consumers/current")])
      .then(async ([profileResponse, consumerResponse]) => {
        if (!profileResponse.ok || !consumerResponse.ok) throw new Error("Could not load local household data.");
        setProfile(await profileResponse.json() as EmailProfile | null);
        setConsumer(await consumerResponse.json() as Consumer | null);
      })
      .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "Could not load local household data."))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <main className="mx-auto max-w-xl px-4 py-12 text-clay">Loading local household data...</main>;
  }
  if (error) {
    return <main className="mx-auto max-w-xl px-4 py-12"><p role="alert" className="text-clay">{error}</p></main>;
  }
  if (!profile) {
    return <Routes>
      <Route path="*" element={<Registration onRegistered={setProfile} />} />
    </Routes>;
  }
  if (!consumer) {
    return <Routes>
      <Route path="/import" element={<Onboarding />} />
      <Route path="*" element={<Navigate to="/import" replace />} />
    </Routes>;
  }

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
          <Route path="/audit" element={<BillAudit />} />
          <Route path="/complaints" element={<Complaints />} />
          <Route path="/data" element={<DataPrivacy />} />
          <Route path="/register" element={<Navigate to="/" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  );
}
