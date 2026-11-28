// apps/desktop/src/renderer/pages/AuditLogsPage.tsx
import React, { useEffect, useState } from "react";
import { api } from "../lib/api";

export function AuditLogsPage() {
  const [items, setItems] = useState<any[]>([]);
  useEffect(() => {
    api("/api/audit?pageSize=50").then((r: any) => setItems(Array.isArray(r?.items) ? r.items : []));
  }, []);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Audit Logs</h1>
      <div className="bg-white rounded border border-slate-200 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50">
            <tr><th className="text-left px-4 py-2">Time</th><th className="text-left px-4 py-2">User</th><th>Action</th><th>Entity</th><th>Entity ID</th></tr>
          </thead>
          <tbody>
            {items.map((a) => (
              <tr key={a.id} className="border-t border-slate-100">
                <td className="px-4 py-2 text-xs">{new Date(a.createdAt).toLocaleString()}</td>
                <td className="px-4 py-2">{a.user?.fullName}</td>
                <td className="text-center">{a.action}</td>
                <td className="text-center">{a.entityType}</td>
                <td className="text-center text-xs">{a.entityId?.slice(0, 8)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
