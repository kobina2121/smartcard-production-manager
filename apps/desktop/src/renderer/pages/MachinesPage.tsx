import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../lib/api";
import { MachineCategory, machineCategoryLabel } from "@scpm/shared";

type MachineForm = {
  code: string;
  name: string;
  machineCategory: typeof MachineCategory[keyof typeof MachineCategory];
  subcategory: string;
  description: string;
  status: "ACTIVE" | "INACTIVE" | "MAINTENANCE";
  assignedOperatorId: string;
};

const emptyForm: MachineForm = {
  code: "",
  name: "",
  machineCategory: MachineCategory.MILLING_EMBEDDING,
  subcategory: "",
  description: "",
  status: "ACTIVE",
  assignedOperatorId: "",
};

export function MachinesPage() {
  const [machines, setMachines] = useState<any[]>([]);
  const [operators, setOperators] = useState<any[]>([]);
  const [form, setForm] = useState<MachineForm>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");

  const load = () => api("/api/machines?pageSize=100").then((r: any) => setMachines(Array.isArray(r?.items) ? r.items : []));
  useEffect(() => {
    load();
    api("/api/users?pageSize=100")
      .then((r: any) => setOperators(Array.isArray(r?.items) ? r.items.filter((u: any) => u.isActive) : []))
      .catch(() => setOperators([]));
  }, []);

  const closeForm = () => {
    setShow(false);
    setEditingId(null);
    setForm(emptyForm);
    setError("");
  };

  const startCreate = () => {
    setForm(emptyForm);
    setEditingId(null);
    setError("");
    setShow(true);
  };

  const startEdit = (machine: any) => {
    setForm({
      code: machine.code,
      name: machine.name,
      machineCategory: machine.machineCategory ?? MachineCategory.MILLING_EMBEDDING,
      subcategory: machine.subcategory ?? "",
      description: machine.description ?? "",
      status: machine.status,
      assignedOperatorId: machine.assignedOperatorId ?? "",
    });
    setEditingId(machine.id);
    setError("");
    setShow(true);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const payload = {
      ...form,
      description: form.description,
      assignedOperatorId: form.assignedOperatorId || null,
    };
    try {
      await api(editingId ? `/api/machines/${editingId}` : "/api/machines", {
        method: editingId ? "PATCH" : "POST",
        body: JSON.stringify(payload),
      });
      closeForm();
      await load();
    } catch (err: any) {
      setError(err?.message || "Could not save machine. Check your access and try again.");
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Machines</h1>
        <button onClick={show ? closeForm : startCreate} className="bg-navy-700 text-white px-4 py-2 rounded text-sm">
          {show ? "Cancel" : "Register Machine"}
        </button>
      </div>
      {show && (
        <form onSubmit={save} className="bg-white p-4 rounded border border-slate-200 space-y-3">
          <h2 className="font-medium">{editingId ? "Edit Machine" : "Register Machine"}</h2>
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
            <input placeholder="Code" className="border rounded px-3 py-2" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} required />
            <input placeholder="Name" className="border rounded px-3 py-2" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            <input placeholder="Description" className="border rounded px-3 py-2" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            <select aria-label="Machine category" className="border rounded px-3 py-2" value={form.machineCategory} onChange={(e) => setForm({ ...form, machineCategory: e.target.value as MachineForm["machineCategory"] })}>
              <option value={MachineCategory.MILLING_EMBEDDING}>{machineCategoryLabel(MachineCategory.MILLING_EMBEDDING)}</option>
              <option value={MachineCategory.PRINTING_SERIALIZATION}>{machineCategoryLabel(MachineCategory.PRINTING_SERIALIZATION)}</option>
            </select>
            <input aria-label="Subcategory" placeholder="Subcategory / machine type" className="border rounded px-3 py-2" value={form.subcategory} onChange={(e) => setForm({ ...form, subcategory: e.target.value })} required />
            <select aria-label="Machine status" className="border rounded px-3 py-2" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as MachineForm["status"] })}>
              <option value="ACTIVE">Active</option>
              <option value="MAINTENANCE">Maintenance</option>
              <option value="INACTIVE">Inactive</option>
            </select>
            <select aria-label="Assigned operator" className="border rounded px-3 py-2" value={form.assignedOperatorId} onChange={(e) => setForm({ ...form, assignedOperatorId: e.target.value })}>
              <option value="">No assigned operator</option>
              {operators.map((operator) => <option key={operator.id} value={operator.id}>{operator.fullName}</option>)}
            </select>
          </div>
          {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
          <button className="bg-brand-red-600 hover:bg-brand-red-700 text-white px-4 py-2 rounded text-sm">{editingId ? "Save Changes" : "Save Machine"}</button>
        </form>
      )}
      <div className="bg-white rounded border border-slate-200 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50">
            <tr>
              <th className="text-left px-4 py-2">Code</th>
              <th className="text-left px-4 py-2">Name</th>
              <th className="text-left px-4 py-2">Category</th>
              <th className="text-left px-4 py-2">Subcategory</th>
              <th className="text-left px-4 py-2">Status</th>
              <th className="text-left px-4 py-2">Operator</th>
              <th className="text-left px-4 py-2">Actions</th>
            </tr>
          </thead>
          <tbody>
            {machines.map((m) => (
              <tr key={m.id} className="border-t border-slate-100">
                <td className="px-4 py-2 font-medium">{m.code}</td>
                <td className="px-4 py-2">{m.name}</td>
                <td className="px-4 py-2">{machineCategoryLabel(m.machineCategory)}</td>
                <td className="px-4 py-2">{m.subcategory || "Unspecified"}</td>
                <td className="px-4 py-2">
                  <span className={`px-2 py-0.5 rounded text-xs ${m.status === "ACTIVE" ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>{m.status}</span>
                </td>
                <td className="px-4 py-2">{m.assignedOperator?.fullName ?? "—"}</td>
                <td className="px-4 py-2 flex gap-3">
                  <Link to={`/machines/${m.id}`} className="text-blue-600 hover:underline">View</Link>
                  <button onClick={() => startEdit(m)} className="text-navy-700 hover:underline">Edit</button>
                </td>
              </tr>
            ))}
            {machines.length === 0 && (
              <tr><td colSpan={7} className="px-4 py-6 text-center text-slate-400">No machines</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
