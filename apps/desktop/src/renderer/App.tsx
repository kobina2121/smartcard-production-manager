// apps/desktop/src/renderer/App.tsx
import React, { createContext, useContext, useEffect, useState } from "react";
import { HashRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { Layout } from "./components/Layout";
import { LoginPage } from "./pages/LoginPage";
import { OverviewPage } from "./pages/OverviewPage";
import { MachinesPage } from "./pages/MachinesPage";
import { MachineDetailPage } from "./pages/MachineDetailPage";
import { ProductionEntryPage } from "./pages/ProductionEntryPage";
import { ShiftsPage } from "./pages/ShiftsPage";
import { TasksPage } from "./pages/TasksPage";
import { DefectsPage } from "./pages/DefectsPage";
import { DowntimePage } from "./pages/DowntimePage";
import { ReportsPage } from "./pages/ReportsPage";
import { OperatorsPage } from "./pages/OperatorsPage";
import { AuditLogsPage } from "./pages/AuditLogsPage";
import { SettingsPage } from "./pages/SettingsPage";
import { PageErrorBoundary } from "./components/PageErrorBoundary";

interface AuthCtx {
  user: any;
  token: string | null;
  authError: string;
  login: (t: string, u: any) => void;
  logout: () => void;
  retrySessionCheck: () => void;
}
const Ctx = createContext<AuthCtx>(null as any);
export const useAuth = () => useContext(Ctx);

function AuthenticatedPages() {
  const location = useLocation();
  const { authError, retrySessionCheck } = useAuth();
  return (
    <Layout sessionError={authError} onRetrySessionCheck={retrySessionCheck}>
      <PageErrorBoundary key={location.pathname}>
        <Routes>
          <Route path="/" element={<OverviewPage />} />
          <Route path="/machines" element={<MachinesPage />} />
          <Route path="/machines/:id" element={<MachineDetailPage />} />
          <Route path="/production" element={<ProductionEntryPage />} />
          <Route path="/shifts" element={<ShiftsPage />} />
          <Route path="/tasks" element={<TasksPage />} />
          <Route path="/defects" element={<DefectsPage />} />
          <Route path="/downtime" element={<DowntimePage />} />
          <Route path="/reports" element={<ReportsPage />} />
          <Route path="/operators" element={<OperatorsPage />} />
          <Route path="/audit" element={<AuditLogsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </PageErrorBoundary>
    </Layout>
  );
}

export function App() {
  const [token, setToken] = useState<string | null>(localStorage.getItem("scpm_token"));
  const [user, setUser] = useState<any>(null);
  const [authError, setAuthError] = useState("");
  const [sessionCheckId, setSessionCheckId] = useState(0);

  useEffect(() => {
    if (!token) return;
    let active = true;
    import("./lib/api").then(({ api }) => api("/api/auth/me"))
      .then((currentUser) => {
        if (!active) return;
        setUser(currentUser);
        setAuthError("");
      })
      .catch((error: any) => {
        if (!active) return;
        if (error?.status === 401) {
          localStorage.removeItem("scpm_token");
          setToken(null);
          setUser(null);
          setAuthError("");
          return;
        }
        // A temporary server/network failure does not invalidate a valid login.
        setAuthError(error?.message || "Could not verify the session. Check the server and retry.");
      });
    return () => { active = false; };
  }, [token, sessionCheckId]);

  const login = (t: string, u: any) => {
    localStorage.setItem("scpm_token", t);
    setAuthError("");
    setToken(t);
    setUser(u);
  };
  const logout = () => {
    localStorage.removeItem("scpm_token");
    setAuthError("");
    setToken(null);
    setUser(null);
  };
  const retrySessionCheck = () => setSessionCheckId((n) => n + 1);

  if (!token) {
    return (
      <Ctx.Provider value={{ user, token, authError, login, logout, retrySessionCheck }}>
        <LoginPage />
      </Ctx.Provider>
    );
  }

  return (
    <Ctx.Provider value={{ user, token, authError, login, logout, retrySessionCheck }}>
        <HashRouter>
          <AuthenticatedPages />
        </HashRouter>
    </Ctx.Provider>
  );
}
