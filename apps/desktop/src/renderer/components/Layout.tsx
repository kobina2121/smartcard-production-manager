// apps/desktop/src/renderer/components/Layout.tsx
import React from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  LayoutDashboard, Cpu, PlusCircle, Clock, ClipboardList, AlertTriangle,
  Timer, BarChart3, Users, ScrollText, Settings, LogOut, Wifi, WifiOff,
} from "lucide-react";
import { useAuth } from "../App";
import { useEffect, useState } from "react";
import { api } from "../lib/api";
import brandLogo from "../assets/smartcard-logo.png";

const nav = [
  { to: "/", label: "Overview", icon: LayoutDashboard },
  { to: "/machines", label: "Machines", icon: Cpu },
  { to: "/production", label: "Production Entry", icon: PlusCircle },
  { to: "/shifts", label: "Shift Management", icon: Clock },
  { to: "/tasks", label: "Daily Tasks", icon: ClipboardList },
  { to: "/defects", label: "Defect Management", icon: AlertTriangle },
  { to: "/downtime", label: "Machine Downtime", icon: Timer },
  { to: "/reports", label: "Production Reports", icon: BarChart3 },
  { to: "/operators", label: "Operators", icon: Users },
  { to: "/audit", label: "Audit Logs", icon: ScrollText },
  { to: "/settings", label: "Settings", icon: Settings },
];

export function Layout({ children, sessionError = "", onRetrySessionCheck }: { children: React.ReactNode; sessionError?: string; onRetrySessionCheck?: () => void }) {
  const loc = useLocation();
  const navg = useNavigate();
  const { user, logout } = useAuth();
  const [now, setNow] = useState(new Date());
  const [status, setStatus] = useState<"checking" | "connected" | "offline">("checking");
  const [apiError, setApiError] = useState<{ message: string; path: string } | null>(null);

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    const handleApiError = (event: Event) => {
      setApiError((event as CustomEvent<{ message: string; path: string }>).detail);
    };
    window.addEventListener("scpm-api-error", handleApiError);
    return () => window.removeEventListener("scpm-api-error", handleApiError);
  }, []);

  useEffect(() => {
    const check = async () => {
      try {
        const health = await api<{ status?: string; db?: boolean }>("/health");
        setStatus(health?.status === "ok" && health?.db === true ? "connected" : "offline");
      } catch {
        setStatus("offline");
      }
    };
    check();
    const t = setInterval(check, 5000);
    return () => clearInterval(t);
  }, []);

  return (
    <div className="flex h-screen bg-navy-50 text-slate-800">
      <aside className="w-64 bg-white text-slate-700 border-r border-slate-200 flex flex-col">
        <div className="px-4 py-4 border-b border-slate-200">
          <div className="rounded-md bg-white px-2 py-2">
            <img src={brandLogo} alt="ICPS — Intelligent Card Production Systems" className="w-full h-auto object-contain" />
          </div>
          <div className="mt-2 text-center text-xs font-semibold tracking-wide text-navy-900">PRODUCTION MANAGER</div>
        </div>
        <nav className="flex-1 overflow-y-auto py-3">
          {nav.map((n) => {
            const active = loc.pathname === n.to;
            const Icon = n.icon;
            return (
              <Link
                key={n.to}
                to={n.to}
                className={`flex items-center gap-3 px-5 py-2.5 text-sm transition ${
                  active ? "bg-blue-50 text-navy-900 border-l-4 border-brand-red-600" : "text-slate-600 hover:bg-slate-100 hover:text-navy-900 border-l-4 border-transparent"
                }`}
              >
                <Icon size={18} />
                {n.label}
              </Link>
            );
          })}
        </nav>
        <div className="px-5 py-4 border-t border-slate-200 text-xs text-slate-500">
          <div className="font-medium text-slate-800">{user?.fullName}</div>
          <div className="mb-2">{user?.role}</div>
          <button
            onClick={() => {
              logout();
              navg("/login");
            }}
            className="flex items-center gap-2 text-slate-600 hover:text-navy-900"
          >
            <LogOut size={16} /> Sign out
          </button>
        </div>
      </aside>
      <div className="flex-1 flex flex-col overflow-hidden">
        <header className="h-14 bg-white border-t-2 border-t-brand-red-600 border-b border-slate-200 flex items-center justify-between px-6">
          <div className="text-sm text-slate-500">
            {now.toLocaleDateString()} {now.toLocaleTimeString()}
          </div>
          <div className="flex items-center gap-4">
            <span className={`flex items-center gap-1.5 text-xs ${status === "connected" ? "text-emerald-600" : status === "offline" ? "text-red-600" : "text-slate-500"}`}>
              {status === "offline" ? <WifiOff size={14} /> : <Wifi size={14} />}
              {status === "connected" ? "Connected" : status === "offline" ? "Offline" : "Checking…"}
            </span>
            <div className="text-sm font-medium">{user?.fullName}</div>
          </div>
        </header>
        <main className="flex-1 overflow-y-auto p-6">
          {status === "offline" && <div role="status" className="mb-4 rounded border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">The app server or local PostgreSQL database is unavailable. This app stores data locally and does not need internet; check that the local services are running.</div>}
          {sessionError && <div role="alert" className="mb-4 flex items-start justify-between gap-4 rounded border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            <div><strong>Your sign-in is saved.</strong> The app could not verify your session just now. {sessionError}</div>
            <button onClick={onRetrySessionCheck} className="shrink-0 font-medium underline">Retry</button>
          </div>}
          {apiError && <div role="alert" className="mb-4 flex items-start justify-between gap-4 rounded border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            <div><strong>Could not load some page data.</strong> {apiError.message}<span className="ml-1 text-xs text-red-700">({apiError.path})</span></div>
            <button onClick={() => setApiError(null)} aria-label="Dismiss error" className="font-semibold hover:text-red-950">×</button>
          </div>}
          {children}
        </main>
      </div>
    </div>
  );
}
