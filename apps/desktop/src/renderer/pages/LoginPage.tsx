// apps/desktop/src/renderer/pages/LoginPage.tsx
import React, { useState } from "react";
import { api } from "../lib/api";
import { useAuth } from "../App";
import brandLogo from "../assets/smartcard-logo.png";

export function LoginPage() {
  const { login } = useAuth();
  const [email, setEmail] = useState("admin@smartcard.local");
  const [password, setPassword] = useState("Admin@12345");
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErr("");
    try {
      const r = await api("/api/auth/login", { method: "POST", body: JSON.stringify({ email, password }) });
      login(r.token, r.user);
    } catch (e: any) {
      setErr(e?.message || "Unable to sign in. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-navy-50 p-4">
      <form onSubmit={submit} className="bg-white p-8 rounded-xl shadow-md border-t-4 border-brand-red-600 w-full max-w-sm space-y-4">
        <img src={brandLogo} alt="ICPS — Intelligent Card Production Systems" className="w-full max-w-xs mx-auto h-auto" />
        <h1 className="text-xl font-semibold text-navy-900 text-center">Production Manager</h1>
        <p className="text-sm text-slate-500">Sign in to continue</p>
        <div>
          <label className="text-xs text-slate-600">Email</label>
          <input className="w-full border rounded px-3 py-2 mt-1" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div>
          <label className="text-xs text-slate-600">Password</label>
          <input type="password" className="w-full border rounded px-3 py-2 mt-1" value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        {err && <div className="text-sm text-red-600">{err}</div>}
        <button disabled={loading} className="w-full bg-navy-700 text-white py-2 rounded hover:bg-navy-900 disabled:opacity-50">
          {loading ? "Signing in..." : "Sign in"}
        </button>
      </form>
    </div>
  );
}
