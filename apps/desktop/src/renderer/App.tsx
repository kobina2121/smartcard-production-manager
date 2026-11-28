// apps/desktop/src/renderer/App.tsx
import React, { createContext, useContext, useEffect, useState } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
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

interface AuthCtx {
  user: any;
  token: string | null;
  login: (t: string, u: any) => void;
  logout: () => void;
}
const Ctx = createContext<AuthCtx>(null as any);
export const useAuth = () => useContext(Ctx);

export function App() {
  const [token, setToken] = useState<string | null>(localStorage.getItem("scpm_token"));
  const [user, setUser] = useState<any>(null);

  useEffect(() => {
    if (token) {
      import("./lib/api").then(({ api }) => {
        api("/api/auth/me")
          .then(setUser)
          .catch(() => {
            localStorage.removeItem("scpm_token");
            setToken(null);
          });
      });
    }
  }, [token]);

  const login = (t: string, u: any) => {
    localStorage.setItem("scpm_token", t);
    setToken(t);
    setUser(u);
  };
  const logout = () => {
    localStorage.removeItem("scpm_token");
    setToken(null);
    setUser(null);
  };

  if (!token) {
    return (
      <Ctx.Provider value={{ user, token, login, logout }}>
        <LoginPage />
      </Ctx.Provider>
    );
  }

  return (
    <Ctx.Provider value={{ user, token, login, logout }}>
      <BrowserRouter>
        <Layout>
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
        </Layout>
      </BrowserRouter>
    </Ctx.Provider>
  );
}
