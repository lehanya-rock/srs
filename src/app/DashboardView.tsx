"use client";

import React, { useState, useEffect } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";

// Dynamically import Leaflet Map to prevent SSR errors
const MapComponent = dynamic(() => import("./MapComponent"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full bg-slate-950/80 border border-slate-800 rounded-2xl flex flex-col items-center justify-center text-slate-500 gap-3 shadow-[inset_0_0_20px_rgba(99,102,241,0.05)]">
      <span className="text-3xl animate-spin">🗺️</span>
      <p className="text-sm font-semibold tracking-wide text-slate-400">Cargando mapa interactivo...</p>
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
  
  // Toggles and Filters
  const [showMap, setShowMap] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [confidenceFilter, setConfidenceFilter] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");

  // Panic button state
  const [panicLoading, setPanicLoading] = useState(false);
  const [panicModalOpen, setPanicModalOpen] = useState(false);
  const [panicError, setPanicError] = useState("");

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

  // Set up auto-refresh interval
  useEffect(() => {
    const interval = setInterval(refreshReports, 25000);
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

      setActionSuccess(data.message || "Acción completada.");
      await refreshReports();
      setTimeout(() => setActionSuccess(""), 4000);
    } catch (err: any) {
      setActionError(err.message || "Error al realizar la acción.");
      setTimeout(() => setActionError(""), 4000);
    } finally {
      setLoading(false);
    }
  };

  // Trigger critical panic report
  const triggerPanic = async () => {
    if (!navigator.geolocation) {
      setPanicError("Tu navegador no soporta geolocalización.");
      return;
    }

    setPanicLoading(true);
    setPanicError("");

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const res = await fetch("/api/reports/panic", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              longitude: position.coords.longitude,
              latitude: position.coords.latitude,
            }),
          });

          const data = await res.json();

          if (!res.ok) {
            throw new Error(data.error || "Fallo en la activación de pánico.");
          }

          setActionSuccess("🚨 ¡ALERTA DE RESCATE REGISTRADA! Equipos en ruta.");
          setPanicModalOpen(false);
          await refreshReports();
          setTimeout(() => setActionSuccess(""), 6000);
        } catch (err: any) {
          setPanicError(err.message || "Error de red al activar alerta.");
        } finally {
          setPanicLoading(false);
        }
      },
      (err) => {
        console.error(err);
        setPanicError("No se pudo obtener la geolocalización. Activa tus permisos GPS.");
        setPanicLoading(false);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  // Filter reports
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
    high: "bg-rose-500/15 text-rose-400 border border-rose-500/30 shadow-[0_0_10px_rgba(244,63,94,0.1)]",
    medium: "bg-amber-500/15 text-amber-400 border border-amber-500/30",
    low: "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30",
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-indigo-500 selection:text-white relative overflow-x-hidden">
      
      {/* Premium Neon Ambient Glow Backgrounds */}
      <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] rounded-full bg-indigo-950/15 blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] rounded-full bg-purple-950/15 blur-[120px] pointer-events-none" />

      {/* Header */}
      <header className="relative border-b border-slate-800/80 bg-slate-950/70 backdrop-blur-xl px-6 py-4 flex items-center justify-between z-10 shadow-[0_1px_15px_rgba(0,0,0,0.4)]">
        <div className="flex items-center gap-3">
          <Link href="/" className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-500 via-purple-500 to-pink-500 flex items-center justify-center font-black text-lg tracking-wider text-white shadow-[0_0_15px_rgba(168,85,247,0.4)] hover:scale-105 active:scale-95 transition-all">
            SRS
          </Link>
          <div>
            <h1 className="text-lg font-extrabold tracking-tight bg-gradient-to-r from-white via-slate-100 to-slate-400 bg-clip-text text-transparent">
              SRS Portal
            </h1>
            <p className="text-[10px] text-indigo-400 font-semibold tracking-widest uppercase">Emergency System</p>
          </div>
        </div>

        {/* Global Toast Action Indicators */}
        {(actionSuccess || actionError) && (
          <div className="hidden lg:flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold border animate-slideIn max-w-sm">
            {actionSuccess && (
              <span className="text-emerald-400 bg-emerald-500/5 border-emerald-500/25 flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                {actionSuccess}
              </span>
            )}
            {actionError && (
              <span className="text-rose-400 bg-rose-500/5 border-rose-500/25">
                ⚠️ {actionError}
              </span>
            )}
          </div>
        )}

        <div className="flex items-center gap-3">
          {/* PANIC BUTTON */}
          <button
            onClick={() => setPanicModalOpen(true)}
            className="relative px-4 py-2 rounded-xl text-xs font-black tracking-widest bg-gradient-to-r from-rose-600 to-red-700 hover:from-rose-500 hover:to-red-600 text-white shadow-[0_0_20px_rgba(239,68,68,0.45)] hover:shadow-[0_0_25px_rgba(239,68,68,0.65)] hover:scale-[1.03] active:scale-95 transition-all cursor-pointer flex items-center gap-1.5 uppercase animate-pulse border border-red-500/30"
          >
            🚨 SOS Pánico
          </button>

          {user ? (
            <div className="flex items-center gap-2.5">
              <Link
                href="/report/new"
                className="hidden md:inline-flex px-4 py-2 bg-slate-900 hover:bg-slate-800 border border-slate-800 hover:border-slate-700 rounded-xl text-xs font-bold text-slate-200 hover:text-white transition-all shadow-md"
              >
                📍 Reportar Necesidad
              </Link>
              
              <Link
                href="/profile"
                className="px-4 py-2 bg-gradient-to-r from-indigo-500/10 to-purple-500/10 hover:from-indigo-500/20 hover:to-purple-500/20 border border-indigo-500/30 hover:border-indigo-500/50 rounded-xl text-xs font-bold text-indigo-300 hover:text-indigo-200 transition-all flex items-center gap-1.5"
              >
                👤 Perfil
              </Link>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                href="/login"
                className="px-3.5 py-2 border border-slate-800 hover:border-slate-700 bg-slate-900/40 rounded-xl text-xs font-bold text-slate-300 hover:text-white transition-all"
              >
                Ingresar
              </Link>
              <Link
                href="/register"
                className="px-3.5 py-2 bg-indigo-500 hover:bg-indigo-600 rounded-xl text-xs font-bold text-white transition-all shadow-lg shadow-indigo-500/15"
              >
                Registrar
              </Link>
            </div>
          )}
        </div>
      </header>

      {/* Main Grid Workspace */}
      <main className="relative flex-1 flex flex-col lg:flex-row min-h-0 z-10">
        
        {/* Toggleable Leaflet Map Area (Smooth Slide Transition) */}
        <section
          className={`relative p-4 md:p-6 transition-all duration-500 ease-in-out flex flex-col ${
            showMap
              ? "flex-1 lg:max-w-[65%] min-h-[380px] lg:min-h-0 opacity-100 pointer-events-auto"
              : "w-0 lg:max-w-0 p-0 overflow-hidden opacity-0 pointer-events-none"
          }`}
        >
          <div className="w-full h-full rounded-2xl border border-indigo-500/15 shadow-[0_0_30px_rgba(99,102,241,0.06)] overflow-hidden relative bg-slate-950">
            {showMap && (
              <MapComponent
                reports={filteredReports}
                selectedReportId={selectedReportId}
                onAdoptItem={(id) => handleItemAction(id, "adopt")}
                onResolveItem={(id) => handleItemAction(id, "resolve")}
                onReleaseItem={(id) => handleItemAction(id, "release")}
                currentUserId={user?.id}
                showMap={showMap}
              />
            )}

            {/* Float Loading Overlay */}
            {loading && (
              <div className="absolute inset-0 bg-slate-950/70 backdrop-blur-sm z-30 flex items-center justify-center">
                <div className="bg-slate-900 border border-slate-800 px-6 py-4 rounded-2xl flex items-center gap-3 shadow-2xl animate-pulse">
                  <span className="text-xl animate-spin">⚡</span>
                  <span className="text-xs font-extrabold tracking-wide text-slate-200">Sincronizando...</span>
                </div>
              </div>
            )}

            {/* Map Toggle Button (In-map Floating UI) */}
            <button
              onClick={() => setShowMap(false)}
              className="absolute top-4 left-4 z-[400] px-3.5 py-2 bg-slate-950/90 hover:bg-slate-900/90 border border-slate-800 hover:border-slate-700/80 rounded-xl text-[11px] font-bold text-slate-300 hover:text-white shadow-xl backdrop-blur transition-all flex items-center gap-1.5 cursor-pointer"
            >
              👁️ Ocultar Mapa
            </button>
          </div>
        </section>

        {/* Right side: Sidebar with list and statistics */}
        <section className="flex-1 p-6 flex flex-col gap-6 lg:overflow-y-auto max-h-full transition-all duration-500">
          
          {/* Header Actions & Map Toggle Callback if map is hidden */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h2 className="text-md font-extrabold tracking-wider text-slate-300 uppercase">
                Panel de Incidentes
              </h2>
              {/* Show indicator if map hidden */}
              {!showMap && (
                <button
                  onClick={() => setShowMap(true)}
                  className="px-2.5 py-1 bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-400 hover:text-indigo-300 border border-indigo-500/20 rounded-lg text-[10px] font-bold transition-all cursor-pointer"
                >
                  🗺️ Mostrar Mapa
                </button>
              )}
            </div>

            {/* Layout switch button (FAB or Inline) */}
            <button
              onClick={() => setShowMap(!showMap)}
              className="px-3.5 py-1.5 border border-slate-800 hover:border-slate-700 bg-slate-900/40 rounded-xl text-xs font-bold text-slate-300 hover:text-white transition-all flex items-center gap-1.5 cursor-pointer"
            >
              {showMap ? "📋 Solo Lista" : "🗺️ Mapa Dividido"}
            </button>
          </div>

          {/* Quick Metrics */}
          <div className="rounded-2xl border border-slate-800/80 bg-slate-900/20 p-4 shadow-lg">
            <div className="flex items-center justify-between mb-3.5">
              <span className="text-[10px] uppercase font-mono tracking-wider text-slate-500 font-bold">Estado del Sistema</span>
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                Actualizado
              </span>
            </div>
            
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="bg-slate-950/40 border border-rose-500/15 p-2.5 rounded-xl shadow-[0_0_12px_rgba(239,68,68,0.02)]">
                <span className="text-xl font-black text-rose-500 font-mono">
                  {reports.filter((r) => r.confidence === "high").length}
                </span>
                <span className="text-[9px] font-bold text-rose-400/70 block mt-0.5 uppercase tracking-wide">Críticos</span>
              </div>
              
              <div className="bg-slate-950/40 border border-amber-500/15 p-2.5 rounded-xl">
                <span className="text-xl font-black text-amber-500 font-mono">
                  {reports.filter((r) => r.confidence === "medium").length}
                </span>
                <span className="text-[9px] font-bold text-amber-400/70 block mt-0.5 uppercase tracking-wide">Medios</span>
              </div>

              <div className="bg-slate-950/40 border border-emerald-500/15 p-2.5 rounded-xl">
                <span className="text-xl font-black text-emerald-500 font-mono">
                  {reports.filter((r) => r.confidence === "low").length}
                </span>
                <span className="text-[9px] font-bold text-emerald-400/70 block mt-0.5 uppercase tracking-wide">Bajos</span>
              </div>
            </div>
          </div>

          {/* Filters card */}
          <div className="rounded-2xl border border-slate-800/80 bg-slate-900/30 p-5 shadow-lg space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Búsqueda Avanzada</h3>

            <div className="space-y-3">
              {/* Search */}
              <input
                type="text"
                placeholder="Buscar incidentes o suministros..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full bg-slate-950/60 border border-slate-800 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 rounded-xl px-3.5 py-2.5 text-slate-100 text-xs transition-all outline-none"
              />

              <div className="grid grid-cols-2 gap-3">
                {/* Category Filter */}
                <div>
                  <label className="block text-[9px] text-slate-500 uppercase tracking-widest mb-1.5">Categoría</label>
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
                  <label className="block text-[9px] text-slate-500 uppercase tracking-widest mb-1.5">Urgencia</label>
                  <select
                    value={confidenceFilter}
                    onChange={(e) => setConfidenceFilter(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 rounded-xl px-2.5 py-2 text-slate-200 text-[11px] outline-none cursor-pointer"
                  >
                    <option value="all">Cualquiera</option>
                    <option value="high">Críticos (Alta)</option>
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
              <h3 className="text-xs font-bold uppercase tracking-widest text-slate-400">
                Lista de Emergencias ({filteredReports.length})
              </h3>
              <button
                onClick={refreshReports}
                className="text-[10px] text-indigo-400 hover:text-indigo-300 font-semibold cursor-pointer"
              >
                🔄 Sincronizar Ahora
              </button>
            </div>

            <div className="space-y-3 lg:overflow-y-auto max-h-[440px] pr-1">
              {filteredReports.length > 0 ? (
                filteredReports.map((report) => (
                  <div
                    key={report.id}
                    className={`p-4 rounded-2xl border transition-all duration-200 flex flex-col gap-3 relative overflow-hidden group ${
                      selectedReportId === report.id
                        ? "border-indigo-500 bg-indigo-500/5 shadow-[0_0_15px_rgba(99,102,241,0.1)]"
                        : "border-slate-800/80 bg-slate-900/10 hover:bg-slate-900/20 hover:border-slate-700/60"
                    }`}
                  >
                    {/* Glowing highlight indicator for critical reports */}
                    {report.confidence === "high" && (
                      <div className="absolute top-0 left-0 w-1 h-full bg-rose-500 shadow-[0_0_10px_rgba(244,63,94,0.6)]" />
                    )}

                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <span className="text-[9px] uppercase font-bold text-slate-500 tracking-wider">
                          {categoriesText[report.category] || report.category}
                        </span>
                        <h4 className="font-extrabold text-xs text-slate-100 leading-relaxed mt-0.5">
                          {report.description}
                        </h4>
                      </div>
                      <span className={`px-2 py-0.5 rounded text-[8px] uppercase font-bold tracking-widest ${confidenceColors[report.confidence] || ""}`}>
                        {report.confidence === "high" ? "Crítico" : report.confidence === "medium" ? "Media" : "Baja"}
                      </span>
                    </div>

                    {/* Report items list summary */}
                    <div className="flex flex-wrap gap-1.5 py-1">
                      {report.items.map((item) => {
                        let statusColor = "bg-slate-950 text-slate-400 border-slate-800/80";
                        if (item.status === "on_the_way") statusColor = "bg-indigo-500/10 text-indigo-400 border-indigo-500/20 shadow-[0_0_8px_rgba(99,102,241,0.05)]";
                        if (item.status === "resolved") statusColor = "bg-emerald-500/10 text-emerald-400 border-emerald-500/20 shadow-[0_0_8px_rgba(16,185,129,0.05)]";

                        return (
                          <span
                            key={item.id}
                            className={`px-2 py-0.5 rounded-lg text-[9px] font-bold border ${statusColor}`}
                          >
                            {item.subcategoryName} ({item.requestedQuantity})
                          </span>
                        );
                      })}
                    </div>

                    <div className="flex items-center justify-between border-t border-slate-800/50 pt-3 text-[10px] text-slate-500">
                      <span>Reporta: <strong className="text-slate-400">{report.companyName || report.userName || "Anónimo"}</strong></span>
                      
                      <div className="flex gap-2">
                        {/* Map show trigger inside list */}
                        {!showMap && (
                          <button
                            onClick={() => {
                              setShowMap(true);
                              setSelectedReportId(report.id);
                            }}
                            className="text-indigo-400 hover:text-indigo-300 font-bold transition-all cursor-pointer"
                          >
                            🗺️ Ubicar
                          </button>
                        )}
                        <button
                          onClick={() => {
                            if (!showMap) setShowMap(true);
                            setSelectedReportId(report.id);
                          }}
                          className="text-slate-300 hover:text-white font-bold transition-all cursor-pointer"
                        >
                          🔍 Enfocar
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center py-12 border border-dashed border-slate-800 rounded-2xl bg-slate-900/10 text-slate-500 text-xs">
                  Sin reportes que coincidan con la búsqueda.
                </div>
              )}
            </div>
          </div>
        </section>

      </main>

      {/* PANIC CONFIRMATION MODAL */}
      {panicModalOpen && (
        <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-fadeIn">
          <div className="w-full max-w-md bg-slate-900 border border-red-500/30 rounded-2xl shadow-[0_0_40px_rgba(239,68,68,0.2)] p-6 space-y-6">
            <div className="flex items-center gap-3 border-b border-slate-800/80 pb-4">
              <span className="text-3xl">🚨</span>
              <div>
                <h3 className="text-lg font-black tracking-wide text-red-500 uppercase">Confirmar SOS Pánico</h3>
                <p className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">Alerta de máxima prioridad</p>
              </div>
            </div>

            {panicError && (
              <div className="bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs rounded-xl p-4 flex gap-2">
                <span>⚠️</span>
                <span>{panicError}</span>
              </div>
            )}

            {!user ? (
              <div className="space-y-4">
                <p className="text-sm text-slate-300 leading-relaxed">
                  Para activar una solicitud de rescate y evacuar a tu ubicación, es necesario estar autenticado en la plataforma.
                </p>
                <div className="flex items-center justify-end gap-3 pt-2">
                  <button
                    onClick={() => setPanicModalOpen(false)}
                    className="px-4 py-2 border border-slate-800 hover:border-slate-700 bg-slate-950/40 rounded-xl text-xs font-bold text-slate-400 hover:text-white transition-all cursor-pointer"
                  >
                    Cerrar
                  </button>
                  <Link
                    href="/login"
                    className="px-4 py-2 bg-indigo-500 hover:bg-indigo-600 rounded-xl text-xs font-bold text-white transition-all shadow-lg"
                  >
                    Iniciar Sesión
                  </Link>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <p className="text-sm text-slate-300 leading-relaxed">
                  ¿Estás seguro de que deseas activar la señal de pánico? El sistema:
                </p>
                <ul className="text-xs text-slate-400 space-y-2.5 list-disc list-inside">
                  <li>Obtendrá tu posición geográfica en tiempo real mediante GPS.</li>
                  <li>Registrará una solicitud de evacuación de máxima urgencia.</li>
                  <li>Notificará a los organismos y organizaciones activas vinculadas.</li>
                </ul>

                <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-800/80">
                  <button
                    onClick={() => setPanicModalOpen(false)}
                    disabled={panicLoading}
                    className="px-4 py-2.5 border border-slate-800 hover:border-slate-700 bg-slate-950/40 rounded-xl text-xs font-bold text-slate-400 hover:text-white transition-all cursor-pointer disabled:opacity-50"
                  >
                    Cancelar
                  </button>
                  <button
                    onClick={triggerPanic}
                    disabled={panicLoading}
                    className="px-5 py-2.5 bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 text-white rounded-xl text-xs font-black tracking-widest shadow-lg shadow-red-500/20 active:scale-95 transition-all cursor-pointer disabled:opacity-50 uppercase flex items-center gap-1.5"
                  >
                    {panicLoading ? "Enviando Señal..." : "🚀 Confirmar Alerta"}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Footer */}
      <footer className="border-t border-slate-900 bg-slate-950 py-4 px-6 flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-slate-600 z-10 shadow-[0_-1px_15px_rgba(0,0,0,0.4)]">
        <p>© 2026 SRS - Sistema de Gestión de Donaciones y Rescate Autónomo.</p>
        <div className="flex flex-wrap items-center gap-4 text-[10px]">
          <span>Base de Datos: <strong className="text-indigo-400">Supabase</strong></span>
          <span>Geolocalización: <strong className="text-indigo-400">PostGIS ({postgisVersion})</strong></span>
          <span>Ping: <strong className="text-indigo-400">{pingTimeMs}ms</strong></span>
        </div>
      </footer>
    </div>
  );
}
