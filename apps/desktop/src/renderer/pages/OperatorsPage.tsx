// apps/desktop/src/renderer/pages/OperatorsPage.tsx
import React, { useEffect, useState } from "react";
import { api } from "../lib/api";

export function OperatorsPage() {
  const [users, setUsers] = useState<any[]>([]);
  const [form, setForm] = useState({ email: "", fullName: "", password: "", roleCode: "OPERATOR" });
  const load = () => api("/api/users?pageSize=100").then((r: any) => setUsers(Array.isArray(r?.items) ? r.items : []));
  useEffect(() => { load(); }, []);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    await api("/api/users", { method: "POST", body: JSON.stringify(form) });
    setForm({ email: "", fullName: "", password: "", roleCode: "OPERATOR" });
    load();
  };

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Operators & Users</h1>
      <form onSubmit={create} className="bg-white p-4 rounded border border-slate-200 grid grid-cols-5 gap-2">
        <input className="border rounded px-2 py-2" placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
        <input className="border rounded px-2 py-2" placeholder="Full name" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} required />
        <input className="border rounded px-2 py-2" type="password" placeholder="Password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required />
        <select className="border rounded px-2 py-2" value={form.roleCode} onChange={(e) => setForm({ ...form, roleCode: e.target.value })}>
          <option value="OPERATOR">Operator</option>
          <option value="SUPERVISOR">Supervisor</option>
          <option value="ADMIN">Admin</option>
        </select>
        <button className="bg-brand-red-600 hover:bg-brand-red-700 text-white rounded text-sm">Add User</button>
      </form>
      <div className="bg-white rounded border border-slate-200 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50">
            <tr><th className="text-left px-4 py-2">Email</th><th className="text-left px-4 py-2">Name</th><th>Role</th><th>Active</th></tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} className="border-t border-slate-100">
                <td className="px-4 py-2">{u.email}</td>
                <td className="px-4 py-2">{u.fullName}</td>
                <td className="text-center">{u.role?.code}</td>
                <td className="text-center">{u.isActive ? "Yes" : "No"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
