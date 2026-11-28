// apps/desktop/src/renderer/pages/SettingsPage.tsx
import React, { useEffect, useState } from "react";
import { api } from "../lib/api";

export function SettingsPage() {
  const [s, setS] = useState<any>(null);
  const [backupPath, setBackupPath] = useState("");
  const [tz, setTz] = useState("");
  const [autoBackup, setAutoBackup] = useState(false);
  const [interval, setInterval] = useState(24);

  useEffect(() => {
    api("/api/settings").then((x) => {
      setS(x);
      setBackupPath(x.backupPath ?? "");
      setTz(x.timezone ?? "UTC");
      setAutoBackup(x.autoBackupEnabled ?? false);
      setInterval(x.autoBackupIntervalHours ?? 24);
    });
  }, []);

  const save = async () => {
    await api("/api/settings", { method: "PATCH", body: JSON.stringify({ backupPath, timezone: tz, autoBackupEnabled: autoBackup, autoBackupIntervalHours: interval }) });
    alert("Saved");
  };
  const backup = async () => {
    const r = await api("/api/backup/create", { method: "POST" });
    alert("Backup " + r.status);
  };

  return (
    <div className="space-y-4 max-w-xl">
      <h1 className="text-2xl font-semibold">Settings</h1>
      <div className="bg-white p-5 rounded border border-slate-200 space-y-3">
        <div>
          <label className="text-xs text-slate-600">Company Name</label>
          <input className="w-full border rounded px-3 py-2 mt-1" value={s?.companyName ?? ""} readOnly />
        </div>
        <div>
          <label className="text-xs text-slate-600">Timezone</label>
          <input className="w-full border rounded px-3 py-2 mt-1" value={tz} onChange={(e) => setTz(e.target.value)} />
        </div>
        <div>
          <label className="text-xs text-slate-600">Backup Path</label>
          <input className="w-full border rounded px-3 py-2 mt-1" value={backupPath} onChange={(e) => setBackupPath(e.target.value)} />
        </div>
        <div className="flex items-center gap-2">
          <input type="checkbox" checked={autoBackup} onChange={(e) => setAutoBackup(e.target.checked)} />
          <label className="text-sm">Auto backup enabled</label>
        </div>
        <div>
          <label className="text-xs text-slate-600">Interval (hours)</label>
          <input type="number" className="w-full border rounded px-3 py-2 mt-1" value={interval} onChange={(e) => setInterval(Number(e.target.value))} />
        </div>
        <div className="flex gap-2">
          <button onClick={save} className="bg-navy-700 text-white px-4 py-2 rounded text-sm">Save Settings</button>
          <button onClick={backup} className="bg-brand-red-600 hover:bg-brand-red-700 text-white px-4 py-2 rounded text-sm">Create Backup Now</button>
        </div>
      </div>
    </div>
  );
}
