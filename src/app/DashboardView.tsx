"use client";

import React, { useState, useEffect } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";

// Dynamically import Leaflet Map to prevent SSR errors
const MapComponent = dynamic(() => import("./MapComponent"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full bg-slate-900/60 border border-slate-800 rounded-2xl flex flex-col items-center justify-center text-slate-500 gap-3">
      <span className="text-3xl animate-spin">🗺️</span>
      <p className="text-sm font-semibold">Cargando mapa interactivo...</p>
    </div>
  ),
});

interface Item {
  id: string;
  subcategoryId: number;
  subcategoryName: string;
  specificDescription: string;
  requestedQuantity: number;
  status: string;
  volunteerId: string | null;
  volunteerName: string | null;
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
  isCompany: boolean;
  items: Item[];
}

interface DashboardViewProps {
  initialReports: Report[];
  user: {
    id: string;
    name: string | null;
    email: string | null;
    isCompany: boolean;
  } | null;
  dbConnected: boolean;
  pingTimeMs: number;
  postgisVersion: string;
  stats: {
    users: number;
    subcategories: number;
    reports: number;
    reportItems: number;
  };
}

export default function DashboardView({
  initialReports,
  user,
  dbConnected,
  pingTimeMs,
  postgisVersion,
  stats: dbStats,
}: DashboardViewProps) {
  const router = useRouter();
  const [reports, setReports] = useState<Report[]>(initialReports);
  const [selectedReportId, setSelectedReportId] = useState<string | null>(null);
  
  // Filters state
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [confidenceFilter, setConfidenceFilter] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");

  const [loading, setLoading] = useState(false);
  const [actionError, setActionError] = useState("");
  const [actionSuccess, setActionSuccess] = useState("");

  // Function to refresh reports client-side
  const refreshReports = async () => {
    try {
      const res = await fetch("/api/reports");
      if (res.ok) {
        const data = await res.json();
        setReports(data);
      }
    } catch (error) {
      console.error("Error refreshing reports:", error);
    }
  };

  // Set up auto-refresh interval (every 30 seconds)
  useEffect(() => {
    const interval = setInterval(refreshReports, 30000);
    return () => clearInterval(interval);
  }, []);

  // Handle report item actions
  const handleItemAction = async (itemId: string, action: "adopt" | "resolve" | "release") => {
    setLoading(true);
    setActionError("");
    setActionSuccess("");

    try {
      const res = await fetch("/api/reports/item", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemId, action }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Error al realizar la acción.");
      }

      setActionSuccess(data.message || "Acción completada con éxito.");
      await refreshReports();
      setTimeout(() => setActionSuccess(""), 4000);
    } catch (err: any) {
      setActionError(err.message || "Error al realizar la acción.");
      setTimeout(() => setActionError(""), 4000);
    } finally {
      setLoading(false);
    }
  };

  // Filter reports based on selection
  const filteredReports = reports.filter((report) => {
    const matchesCategory =
      categoryFilter === "all" || report.category === categoryFilter;
    const matchesConfidence =
      confidenceFilter === "all" || report.confidence === confidenceFilter;
    
    const searchLower = searchTerm.toLowerCase();
    const matchesSearch =
      report.description.toLowerCase().includes(searchLower) ||
      (report.companyName && report.companyName.toLowerCase().includes(searchLower)) ||
      (report.userName && report.userName.toLowerCase().includes(searchLower)) ||
      report.items.some((i) => i.subcategoryName.toLowerCase().includes(searchLower));

    return matchesCategory && matchesConfidence && matchesSearch;
  });

  const categoriesText: Record<string, string> = {
    supplies: "📦 Suministros",
    rescue: "🚨 Rescate",
    staff: "🦺 Personal",
  };

  const confidenceColors: Record<string, string> = {
    high: "bg-rose-500/10 text-rose-400 border border-rose-500/20",
    medium: "bg-amber-500/10 text-amber-400 border border-amber-500/20",
    low: "bg-yellow-500/10 text-yellow-400 border border-yellow-500/20",
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-indigo-500 selection:text-white relative">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,_var(--tw-gradient-stops))] from-indigo-950/20 via-slate-950 to-slate-950 pointer-events-none" />

      {/* Header */}
      <header className="relative border-b border-slate-800/80 bg-slate-950/60 backdrop-blur-md px-6 py-4 flex items-center justify-between z-10">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-500 to-purple-600 flex items-center justify-center font-bold text-lg tracking-wider text-white shadow-lg shadow-indigo-500/25">
            SRS
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight bg-gradient-to-r from-white to-slate-300 bg-clip-text text-transparent">
              SRS Portal
            </h1>
            <p className="text-xs text-slate-400">Gestión de Donaciones y Rescate Autónomo</p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          {/* Notifications / Toast */}
          {(actionSuccess || actionError) && (
            <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs border animate-fadeIn">
              {actionSuccess && (
                <span className="bg-emerald-500/10 text-emerald-400 border-emerald-500/20">
                  ✨ {actionSuccess}
                </span>
              )}
              {actionError && (
                <span className="bg-rose-500/10 text-rose-400 border-rose-500/20">
                  ⚠️ {actionError}
                </span>
              )}
            </div>
          )}

          {user ? (
            <div className="flex items-center gap-3">
              <Link
                href="/report/new"
                className="px-3.5 py-1.5 bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 rounded-xl text-xs font-semibold text-white shadow-lg shadow-indigo-500/15 active:scale-95 transition-all"
              >
                📍 Crear Reporte
              </Link>
              
              <Link
                href="/profile"
                className="px-3.5 py-1.5 border border-slate-800 hover:border-slate-700 bg-slate-900/40 rounded-xl text-xs font-semibold text-slate-300 hover:text-white transition-all flex items-center gap-1.5"
              >
                👤 Mi Perfil
              </Link>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                href="/login"
                className="px-3.5 py-1.5 border border-slate-800 hover:border-slate-700 bg-slate-900/40 rounded-xl text-xs font-semibold text-slate-300 hover:text-white transition-all"
              >
                Iniciar Sesión
              </Link>
              <Link
                href="/register"
                className="px-3.5 py-1.5 bg-indigo-500 hover:bg-indigo-600 rounded-xl text-xs font-semibold text-white transition-all"
              >
                Registrarse
              </Link>
            </div>
          )}
        </div>
      </header>

      {/* Main Grid: Map & Sidebar */}
      <main className="relative flex-1 flex flex-col lg:flex-row min-h-0 z-10">
        
        {/* Left Side: Leaflet Map Container */}
        <section className="flex-1 min-h-[350px] lg:min-h-0 p-4 md:p-6 lg:pr-3">
          <div className="w-full h-full rounded-2xl border border-slate-800/80 overflow-hidden relative shadow-2xl bg-slate-950">
            <MapComponent
              reports={filteredReports}
              selectedReportId={selectedReportId}
              onAdoptItem={(id) => handleItemAction(id, "adopt")}
              onResolveItem={(id) => handleItemAction(id, "resolve")}
              onReleaseItem={(id) => handleItemAction(id, "release")}
              currentUserId={user?.id}
            />

            {/* Float Loading Overlay */}
            {loading && (
              <div className="absolute inset-0 bg-slate-950/65 backdrop-blur-sm z-30 flex items-center justify-center">
                <div className="bg-slate-900 border border-slate-800 px-6 py-4 rounded-2xl flex items-center gap-3 shadow-2xl">
                  <span className="text-xl animate-spin">⚡</span>
                  <span className="text-xs font-bold text-slate-200">Procesando acción...</span>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Right Side: Filters, Lists and Stats */}
        <section className="w-full lg:w-[420px] p-6 lg:pl-3 flex flex-col gap-6 lg:overflow-y-auto max-h-full">
          
          {/* Quick Metrics */}
          <div className="rounded-2xl border border-slate-800/80 bg-slate-900/40 p-4 shadow-lg">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] uppercase font-mono tracking-wider text-slate-500 font-bold">Resumen de Casos</span>
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                <span className="w-1 h-1 rounded-full bg-emerald-400 animate-pulse" />
                Live
              </span>
            </div>
            
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="bg-slate-950/40 border border-slate-800/50 p-2.5 rounded-xl">
                <span className="text-lg font-bold text-rose-500 font-mono">
                  {reports.filter((r) => r.confidence === "high").length}
                </span>
                <span className="text-[9px] text-slate-500 block mt-0.5">Urgente (Alta)</span>
              </div>
              
              <div className="bg-slate-950/40 border border-slate-800/50 p-2.5 rounded-xl">
                <span className="text-lg font-bold text-amber-500 font-mono">
                  {reports.filter((r) => r.confidence === "medium").length}
                </span>
                <span className="text-[9px] text-slate-500 block mt-0.5">Media</span>
              </div>

              <div className="bg-slate-950/40 border border-slate-800/50 p-2.5 rounded-xl">
                <span className="text-lg font-bold text-yellow-500 font-mono">
                  {reports.filter((r) => r.confidence === "low").length}
                </span>
                <span className="text-[9px] text-slate-500 block mt-0.5">Baja</span>
              </div>
            </div>
          </div>

          {/* Filters card */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/20 p-5 shadow-lg space-y-4">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-300">Filtros y Búsqueda</h3>

            <div className="space-y-3">
              {/* Search */}
              <input
                type="text"
                placeholder="Buscar necesidades o lugares..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 rounded-xl px-3.5 py-2.5 text-slate-100 text-xs transition-all outline-none"
              />

              <div className="grid grid-cols-2 gap-3">
                {/* Category Filter */}
                <div>
                  <label className="block text-[9px] text-slate-500 uppercase tracking-wider mb-1">Categoría</label>
                  <select
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 rounded-xl px-2.5 py-2 text-slate-200 text-[11px] outline-none cursor-pointer"
                  >
                    <option value="all">Todas</option>
                    <option value="supplies">Suministros</option>
                    <option value="rescue">Rescate</option>
                    <option value="staff">Personal</option>
                  </select>
                </div>

                {/* Confidence Filter */}
                <div>
                  <label className="block text-[9px] text-slate-500 uppercase tracking-wider mb-1">Confianza</label>
                  <select
                    value={confidenceFilter}
                    onChange={(e) => setConfidenceFilter(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 rounded-xl px-2.5 py-2 text-slate-200 text-[11px] outline-none cursor-pointer"
                  >
                    <option value="all">Cualquiera</option>
                    <option value="high">Alta (Urgente)</option>
                    <option value="medium">Media</option>
                    <option value="low">Baja</option>
                  </select>
                </div>
              </div>
            </div>
          </div>

          {/* List of active reports */}
          <div className="flex-1 flex flex-col gap-3 min-h-0">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-300">
                Puntos de Emergencia ({filteredReports.length})
              </h3>
              <button
                onClick={refreshReports}
                className="text-[10px] text-indigo-400 hover:text-indigo-300 font-semibold cursor-pointer"
              >
                🔄 Actualizar
              </button>
            </div>

            <div className="space-y-3 lg:overflow-y-auto max-h-[400px] pr-1">
              {filteredReports.length > 0 ? (
                filteredReports.map((report) => (
                  <div
                    key={report.id}
                    className={`p-4 rounded-2xl border transition-all duration-200 flex flex-col gap-3 ${
                      selectedReportId === report.id
                        ? "border-indigo-500 bg-indigo-500/5 shadow-indigo-500/5"
                        : "border-slate-800 bg-slate-900/10 hover:bg-slate-900/30 hover:border-slate-700/60"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <span className="text-[9px] uppercase font-bold text-slate-400">
                          {categoriesText[report.category] || report.category}
                        </span>
                        <h4 className="font-bold text-xs text-slate-100 leading-relaxed mt-0.5">
                          {report.description}
                        </h4>
                      </div>
                      <span className={`px-2 py-0.5 rounded text-[8px] uppercase font-bold tracking-wider ${confidenceColors[report.confidence] || ""}`}>
                        {report.confidence === "high" ? "Urgente" : report.confidence === "medium" ? "Media" : "Baja"}
                      </span>
                    </div>

                    {/* Show Items summary */}
                    <div className="flex flex-wrap gap-1.5 py-1">
                      {report.items.map((item) => {
                        let statusColor = "bg-slate-950 text-slate-400 border-slate-800/80";
                        if (item.status === "on_the_way") statusColor = "bg-indigo-500/10 text-indigo-400 border-indigo-500/20";
                        if (item.status === "resolved") statusColor = "bg-emerald-500/10 text-emerald-400 border-emerald-500/20";

                        return (
                          <span
                            key={item.id}
                            className={`px-2 py-0.5 rounded-lg text-[9px] font-medium border ${statusColor}`}
                          >
                            {item.subcategoryName} ({item.requestedQuantity})
                          </span>
                        );
                      })}
                    </div>

                    <div className="flex items-center justify-between border-t border-slate-800/60 pt-3 text-[10px] text-slate-500">
                      <span>Por: <strong>{report.companyName || report.userName || "Anónimo"}</strong></span>
                      <button
                        onClick={() => setSelectedReportId(report.id)}
                        className="text-indigo-400 hover:text-indigo-300 font-bold tracking-tight cursor-pointer"
                      >
                        📍 Ver en mapa
                      </button>
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center py-10 border border-dashed border-slate-800 rounded-2xl bg-slate-900/10 text-slate-500 text-xs">
                  No se encontraron puntos de emergencia activos.
                </div>
              )}
            </div>
          </div>
        </section>

      </main>

      {/* Footer */}
      <footer className="border-t border-slate-900 bg-slate-950 py-4 px-6 flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-slate-600 z-10">
        <p>© 2026 SRS - Sistema de Gestión de Donaciones y Rescate Autónomo.</p>
        <div className="flex flex-wrap items-center gap-4 text-[10px]">
          <span>Base de Datos: <strong className="text-slate-400">Supabase</strong></span>
          <span>Geolocalización: <strong className="text-slate-400">PostGIS ({postgisVersion})</strong></span>
          <span>Ping: <strong className="text-slate-400">{pingTimeMs}ms</strong></span>
        </div>
      </footer>
    </div>
  );
}
