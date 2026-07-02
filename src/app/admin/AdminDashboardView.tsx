"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

interface User {
  id: string;
  name: string | null;
  email: string | null;
  validatedPhone: string | null;
  isCompany: boolean;
  companyName: string | null;
  taxId: string | null;
  role: string;
  approved: boolean;
  createdAt: string;
}

interface Item {
  id: string;
  subcategoryName: string;
  requestedQuantity: number;
  status: string;
}

interface Report {
  id: string;
  userId: string;
  category: string;
  description: string;
  contactPhone: string | null;
  confidence: string;
  status: string;
  createdAt: string;
  longitude: number;
  latitude: number;
  userName: string | null;
  companyName: string | null;
  items: Item[];
}

interface AdminDashboardViewProps {
  initialUsers: User[];
  initialReports: Report[];
  currentUser: {
    id: string;
    name: string | null;
    email: string | null;
    role: string;
  };
  stats: {
    totalUsers: number;
    totalReports: number;
    activeItems: number;
    pnbRegistered: number;
  };
}

export default function AdminDashboardView({
  initialUsers,
  initialReports,
  currentUser,
  stats,
}: AdminDashboardViewProps) {
  const router = useRouter();
  const [users, setUsers] = useState<User[]>(initialUsers);
  const [reports, setReports] = useState<Report[]>(initialReports);
  const [activeTab, setActiveTab] = useState<"users" | "reports" | "metrics">("users");

  const [loading, setLoading] = useState(false);
  const [actionSuccess, setActionSuccess] = useState("");
  const [actionError, setActionError] = useState("");

  const [searchTerm, setSearchTerm] = useState("");

  // Refresh lists client-side
  const refreshData = async () => {
    try {
      const resUsers = await fetch("/api/companies"); // In lack of custom route, we can use simple reload or separate gets
      router.refresh();
      setActionSuccess("Datos actualizados.");
      setTimeout(() => setActionSuccess(""), 3000);
    } catch (e) {
      console.error(e);
    }
  };

  // Execute admin user action
  const handleUserAction = async (userId: string, action: "toggleApproval" | "updateRole" | "delete", value?: any) => {
    setLoading(true);
    setActionSuccess("");
    setActionError("");

    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, action, value }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Fallo en la acción administrativa.");

      setActionSuccess(data.message || "Usuario actualizado.");
      
      // Update state locally
      if (action === "delete") {
        setUsers((prev) => prev.filter((u) => u.id !== userId));
      } else {
        setUsers((prev) =>
          prev.map((u) => {
            if (u.id !== userId) return u;
            if (action === "toggleApproval") return { ...u, approved: value };
            if (action === "updateRole") return { ...u, role: value };
            return u;
          })
        );
      }
      setTimeout(() => setActionSuccess(""), 4000);
    } catch (err: any) {
      setActionError(err.message || "Error al aplicar acción.");
      setTimeout(() => setActionError(""), 4000);
    } finally {
      setLoading(false);
    }
  };

  // Execute admin report action
  const handleReportAction = async (reportId: string, action: "updateConfidence" | "updateStatus" | "delete", value?: any) => {
    setLoading(true);
    setActionSuccess("");
    setActionError("");

    try {
      const res = await fetch("/api/admin/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reportId, action, value }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Fallo en la acción administrativa.");

      setActionSuccess(data.message || "Reporte actualizado.");

      // Update state locally
      if (action === "delete") {
        setReports((prev) => prev.filter((r) => r.id !== reportId));
      } else {
        setReports((prev) =>
          prev.map((r) => {
            if (r.id !== reportId) return r;
            if (action === "updateConfidence") return { ...r, confidence: value };
            if (action === "updateStatus") return { ...r, status: value };
            return r;
          })
        );
      }
      setTimeout(() => setActionSuccess(""), 4000);
    } catch (err: any) {
      setActionError(err.message || "Error al aplicar acción.");
      setTimeout(() => setActionError(""), 4000);
    } finally {
      setLoading(false);
    }
  };

  // Filter users by search
  const filteredUsers = users.filter((u) => {
    const term = searchTerm.toLowerCase();
    return (
      (u.name && u.name.toLowerCase().includes(term)) ||
      (u.email && u.email.toLowerCase().includes(term)) ||
      (u.companyName && u.companyName.toLowerCase().includes(term)) ||
      (u.taxId && u.taxId.toLowerCase().includes(term))
    );
  });

  // Filter reports by search
  const filteredReports = reports.filter((r) => {
    const term = searchTerm.toLowerCase();
    return (
      r.description.toLowerCase().includes(term) ||
      (r.companyName && r.companyName.toLowerCase().includes(term)) ||
      (r.userName && r.userName.toLowerCase().includes(term))
    );
  });

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-indigo-500 relative">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,_var(--tw-gradient-stops))] from-indigo-950/20 via-slate-950 to-slate-950 pointer-events-none" />

      {/* Header */}
      <header className="relative border-b border-slate-800/80 bg-slate-950/60 backdrop-blur-md px-6 py-4 flex items-center justify-between z-10 shadow-lg">
        <div className="flex items-center gap-3">
          <Link href="/" className="w-10 h-10 rounded-xl bg-gradient-to-tr from-rose-500 via-pink-500 to-indigo-500 flex items-center justify-center font-bold text-lg tracking-wider text-white shadow-lg">
            SRS
          </Link>
          <div>
            <h1 className="text-md font-bold tracking-tight text-white flex items-center gap-2">
              Panel Administrativo
              <span className="text-[9px] bg-rose-500/10 text-rose-400 border border-rose-500/20 px-2 py-0.5 rounded-full font-bold uppercase tracking-wider">SuperAdmin</span>
            </h1>
            <p className="text-xs text-slate-400">Panel de Control General y Auditoría de Datos</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {actionSuccess && (
            <span className="text-[11px] font-bold text-emerald-400 bg-emerald-500/15 border border-emerald-500/20 px-3 py-1 rounded-xl animate-fadeIn">
              ✨ {actionSuccess}
            </span>
          )}
          {actionError && (
            <span className="text-[11px] font-bold text-rose-400 bg-rose-500/15 border border-rose-500/20 px-3 py-1 rounded-xl animate-fadeIn">
              ⚠️ {actionError}
            </span>
          )}

          <Link
            href="/"
            className="px-4 py-2 border border-slate-800 hover:border-slate-700 bg-slate-900/40 rounded-xl text-xs font-bold text-slate-300 hover:text-white transition-all"
          >
            ↩️ Volver al Portal
          </Link>
        </div>
      </header>

      {/* Work area */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 md:p-6 space-y-6 z-10 overflow-y-auto">
        
        {/* Navigation Tabs */}
        <div className="flex border-b border-slate-800/80 pb-0.5 gap-2">
          <button
            onClick={() => { setActiveTab("users"); setSearchTerm(""); }}
            className={`px-4 py-2.5 text-xs font-bold transition-all border-b-2 cursor-pointer ${
              activeTab === "users" ? "border-indigo-500 text-white" : "border-transparent text-slate-400 hover:text-slate-200"
            }`}
          >
            👥 Gestión de Usuarios ({users.length})
          </button>
          
          <button
            onClick={() => { setActiveTab("reports"); setSearchTerm(""); }}
            className={`px-4 py-2.5 text-xs font-bold transition-all border-b-2 cursor-pointer ${
              activeTab === "reports" ? "border-indigo-500 text-white" : "border-transparent text-slate-400 hover:text-slate-200"
            }`}
          >
            🚨 Incidentes y Casos ({reports.length})
          </button>

          <button
            onClick={() => { setActiveTab("metrics"); setSearchTerm(""); }}
            className={`px-4 py-2.5 text-xs font-bold transition-all border-b-2 cursor-pointer ${
              activeTab === "metrics" ? "border-indigo-500 text-white" : "border-transparent text-slate-400 hover:text-slate-200"
            }`}
          >
            📊 Métricas del Servidor
          </button>
        </div>

        {/* Action Controls & Search bar */}
        {activeTab !== "metrics" && (
          <div className="flex flex-col sm:flex-row gap-4 items-center justify-between">
            <input
              type="text"
              placeholder={activeTab === "users" ? "Buscar por nombre, correo, RIF..." : "Buscar incidentes por descripción o reportante..."}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full sm:max-w-md bg-slate-900 border border-slate-800 focus:border-indigo-500 rounded-xl px-3.5 py-2 text-slate-200 text-xs transition-all outline-none"
            />
            
            <button
              onClick={refreshData}
              className="w-full sm:w-auto px-4 py-2 border border-slate-800 bg-slate-900/30 rounded-xl text-xs font-bold text-indigo-400 cursor-pointer"
            >
              🔄 Recargar Datos
            </button>
          </div>
        )}

        {/* Loading Spinner overlay */}
        {loading && (
          <div className="bg-slate-900/40 border border-slate-800 p-3 rounded-xl flex items-center justify-center gap-2 text-xs text-indigo-400 animate-pulse">
            <span>⚡</span>
            <span>Aplicando cambios en la base de datos...</span>
          </div>
        )}

        {/* TAB 1: Users Management */}
        {activeTab === "users" && (
          <div className="border border-slate-800 bg-slate-900/10 rounded-2xl overflow-hidden shadow-xl">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 bg-slate-900/50 text-slate-400 font-bold uppercase tracking-wider">
                    <th className="p-4">Usuario / Correo</th>
                    <th className="p-4">Contacto</th>
                    <th className="p-4">Tipo</th>
                    <th className="p-4">Rol</th>
                    <th className="p-4">Aprobación</th>
                    <th className="p-4 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {filteredUsers.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-900/15 transition-colors">
                      <td className="p-4">
                        <div className="font-bold text-slate-100">{u.name}</div>
                        <div className="text-[10px] text-slate-500">{u.email}</div>
                      </td>
                      <td className="p-4">
                        <div className="text-slate-300">{u.validatedPhone || "No Registrado"}</div>
                        {u.taxId && <div className="text-[10px] text-slate-500 font-mono">RIF: {u.taxId}</div>}
                      </td>
                      <td className="p-4">
                        {u.isCompany ? (
                          <span className="px-2 py-0.5 rounded-lg text-[9px] font-bold bg-purple-500/10 text-purple-400 border border-purple-500/25">Organización</span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-lg text-[9px] font-bold bg-slate-950 text-slate-400 border border-slate-800">Voluntario</span>
                        )}
                      </td>
                      <td className="p-4">
                        <select
                          value={u.role}
                          disabled={u.id === currentUser.id}
                          onChange={(e) => handleUserAction(u.id, "updateRole", e.target.value)}
                          className="bg-slate-950 border border-slate-800 rounded px-2 py-1 text-[11px] font-bold text-slate-200 outline-none cursor-pointer disabled:opacity-50"
                        >
                          <option value="USER">USER</option>
                          <option value="ADMIN">ADMIN</option>
                        </select>
                      </td>
                      <td className="p-4">
                        <button
                          onClick={() => handleUserAction(u.id, "toggleApproval", !u.approved)}
                          className={`px-2 py-0.5 rounded text-[9px] font-black uppercase transition-all cursor-pointer ${
                            u.approved
                              ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/20"
                              : "bg-rose-500/15 text-rose-400 border border-rose-500/20"
                          }`}
                        >
                          {u.approved ? "Aprobado" : "Suspendido"}
                        </button>
                      </td>
                      <td className="p-4 text-right">
                        <button
                          onClick={() => { if (confirm("¿Estás seguro de eliminar este usuario?")) handleUserAction(u.id, "delete"); }}
                          disabled={u.id === currentUser.id}
                          className="px-2 py-1 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 rounded text-[10px] font-bold text-rose-400 disabled:opacity-30 cursor-pointer"
                        >
                          Eliminar
                        </button>
                      </td>
                    </tr>
                  ))}
                  {filteredUsers.length === 0 && (
                    <tr>
                      <td colSpan={6} className="text-center py-10 text-slate-500">Ningún usuario coincide con la búsqueda.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 2: Emergency Reports Management */}
        {activeTab === "reports" && (
          <div className="border border-slate-800 bg-slate-900/10 rounded-2xl overflow-hidden shadow-xl">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 bg-slate-900/50 text-slate-400 font-bold uppercase tracking-wider">
                    <th className="p-4">Reporte / Detalles</th>
                    <th className="p-4">Contacto</th>
                    <th className="p-4">Urgencia</th>
                    <th className="p-4">Estado</th>
                    <th className="p-4">Necesidades</th>
                    <th className="p-4 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {filteredReports.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-900/15 transition-colors">
                      <td className="p-4 max-w-xs">
                        <div className="font-bold text-slate-100 line-clamp-2 leading-relaxed">{r.description}</div>
                        <div className="text-[9px] text-slate-500 mt-1 font-mono">Coords: {r.latitude}, {r.longitude}</div>
                      </td>
                      <td className="p-4">
                        <div className="font-bold text-slate-300">{r.companyName || r.userName || "Anónimo"}</div>
                        <div className="text-[10px] text-slate-500">{r.contactPhone || "Sin teléfono"}</div>
                      </td>
                      <td className="p-4">
                        <select
                          value={r.confidence}
                          onChange={(e) => handleReportAction(r.id, "updateConfidence", e.target.value)}
                          className="bg-slate-950 border border-slate-800 rounded px-2 py-1 text-[11px] font-bold text-slate-200 outline-none cursor-pointer"
                        >
                          <option value="low">Baja</option>
                          <option value="medium">Media</option>
                          <option value="high">Alta (Crítica)</option>
                        </select>
                      </td>
                      <td className="p-4">
                        <button
                          onClick={() => handleReportAction(r.id, "updateStatus", r.status === "active" ? "archived" : "active")}
                          className={`px-2 py-0.5 rounded text-[9px] font-black uppercase transition-all cursor-pointer ${
                            r.status === "active"
                              ? "bg-indigo-500/10 text-indigo-400 border border-indigo-500/20"
                              : "bg-slate-950 text-slate-500 border border-slate-800"
                          }`}
                        >
                          {r.status === "active" ? "Activo" : "Archivado"}
                        </button>
                      </td>
                      <td className="p-4">
                        <div className="flex flex-wrap gap-1">
                          {r.items.map((item) => (
                            <span key={item.id} className="px-1.5 py-0.5 rounded bg-slate-950 text-[9px] text-slate-400 border border-slate-900">
                              {item.subcategoryName} ({item.requestedQuantity})
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="p-4 text-right">
                        <button
                          onClick={() => { if (confirm("¿Estás seguro de eliminar este reporte?")) handleReportAction(r.id, "delete"); }}
                          className="px-2 py-1 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 rounded text-[10px] font-bold text-rose-400 cursor-pointer"
                        >
                          Eliminar
                        </button>
                      </td>
                    </tr>
                  ))}
                  {filteredReports.length === 0 && (
                    <tr>
                      <td colSpan={6} className="text-center py-10 text-slate-500">Ningún reporte de emergencia activo coincide con la búsqueda.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 3: Infrastructural Metrics */}
        {activeTab === "metrics" && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            
            <div className="rounded-2xl border border-slate-800 bg-slate-900/10 p-5 space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">Total Usuarios Registrados</h4>
              <p className="text-3xl font-black text-indigo-400 font-mono">{stats.totalUsers}</p>
              <div className="text-[10px] text-slate-500">Voluntarios, Organizaciones y Administradores activos.</div>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-900/10 p-5 space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">Emergencias Reportadas</h4>
              <p className="text-3xl font-black text-rose-400 font-mono">{stats.totalReports}</p>
              <div className="text-[10px] text-slate-500">Total acumulado de incidentes creados vía GPS o formulario.</div>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-900/10 p-5 space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">Líneas Emergencia Activas</h4>
              <p className="text-3xl font-black text-emerald-400 font-mono">{stats.activeItems}</p>
              <div className="text-[10px] text-slate-500">Necesidades activas en el mapa que requieren donación o personal.</div>
            </div>

          </div>
        )}

      </main>

      {/* Footer */}
      <footer className="border-t border-slate-900 bg-slate-950 py-4 px-6 flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-slate-600 z-10 shadow-lg">
        <p>© 2026 SRS - Panel de Auditoría y Control Administrativo.</p>
        <div className="flex flex-wrap items-center gap-4 text-[10px]">
          <span>Base de Datos: <strong className="text-indigo-400">Supabase</strong></span>
          <span>PostGIS: <strong className="text-indigo-400">Instalado</strong></span>
        </div>
      </footer>
    </div>
  );
}
