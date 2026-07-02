"use client";

import React, { useState, useEffect } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";

// Dynamically import Leaflet Map to prevent SSR errors
const MapComponent = dynamic(() => import("./MapComponent"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full bg-slate-950/80 border border-slate-800 rounded-2xl flex flex-col items-center justify-center text-slate-500 gap-3 shadow-[inset_0_0_20px_rgba(99,102,241,0.05)] animate-pulse">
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
    role?: string;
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
  
  // Map visibility state: hidden by default
  const [showMap, setShowMap] = useState(false);

  // Filters state
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [confidenceFilter, setConfidenceFilter] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");

  // Panic button state
  const [panicLoading, setPanicLoading] = useState(false);
  const [panicModalOpen, setPanicModalOpen] = useState(false);
  const [panicError, setPanicError] = useState("");
  const [createdPanicReportId, setCreatedPanicReportId] = useState<string | null>(null);
  const [panicDescription, setPanicDescription] = useState("");
  const [panicPhone, setPanicPhone] = useState("");
  const [panicUpdateSuccess, setPanicUpdateSuccess] = useState("");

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

          // Panic registered successfully!
          if (user) {
            setActionSuccess("🚨 ¡ALERTA DE RESCATE REGISTRADA! Los equipos de auxilio han sido notificados.");
            setPanicModalOpen(false);
            setTimeout(() => setActionSuccess(""), 6000);
          } else {
            // Anonymous: Transition to Phase 2 (Optional Extra Details)
            setCreatedPanicReportId(data.reportId);
          }
          setShowMap(true); // Show map automatically to center on new panic location
          await refreshReports();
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

  // Submit optional rescue details without delaying/blocking the initial panic dispatch
  const submitPanicDetails = async () => {
    setPanicLoading(true);
    setPanicError("");
    setPanicUpdateSuccess("");

    try {
      const res = await fetch("/api/reports/panic", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reportId: createdPanicReportId,
          description: panicDescription,
          contactPhone: panicPhone,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Error al actualizar datos.");

      setPanicUpdateSuccess("✅ Información de auxilio actualizada.");
      await refreshReports();
      setTimeout(() => {
        // Reset states and close modal
        setPanicModalOpen(false);
        setCreatedPanicReportId(null);
        setPanicDescription("");
        setPanicPhone("");
        setPanicUpdateSuccess("");
      }, 2000);
    } catch (err: any) {
      setPanicError(err.message || "Error al actualizar detalles.");
    } finally {
      setPanicLoading(false);
    }
  };

  // Helper to completely close and clear the panic workflow
  const closePanicModal = () => {
    setPanicModalOpen(false);
    setCreatedPanicReportId(null);
    setPanicDescription("");
    setPanicPhone("");
    setPanicError("");
    setPanicUpdateSuccess("");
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

      {/* BLOCK 1: Menu / Panic Button / Profile Options */}
      <header className="relative border-b border-slate-800/80 bg-slate-950/70 backdrop-blur-xl px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-4 z-10 shadow-[0_1px_15px_rgba(0,0,0,0.4)]">
        
        {/* Left Side: Logo */}
        <div className="flex items-center gap-3 w-full sm:w-auto">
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

        {/* Center: Map Toggle button (Only for logged-in users) */}
        {user && (
          <div className="flex items-center justify-center">
            <button
              onClick={() => setShowMap(!showMap)}
              className={`px-5 py-2 rounded-xl text-xs font-black tracking-wide border transition-all cursor-pointer flex items-center gap-2 ${
                showMap
                  ? "bg-indigo-600/20 text-indigo-300 border-indigo-500/50 shadow-[0_0_15px_rgba(99,102,241,0.25)] hover:bg-indigo-600/30"
                  : "bg-slate-900 border-slate-800 text-slate-300 hover:text-white hover:border-slate-700 shadow-md"
              }`}
            >
              {showMap ? "👁️ Ocultar Mapa" : "🗺️ Ver Mapa"}
            </button>
          </div>
        )}

        {/* Right Side: Actions */}
        <div className="flex items-center justify-end gap-3 w-full sm:w-auto">
          {/* PANIC BUTTON */}
          {user && (
            <button
              onClick={() => setPanicModalOpen(true)}
              className="px-4 py-2 rounded-xl text-xs font-black tracking-widest bg-gradient-to-r from-rose-600 to-red-700 hover:from-rose-500 hover:to-red-600 text-white shadow-[0_0_20px_rgba(239,68,68,0.4)] hover:shadow-[0_0_25px_rgba(239,68,68,0.6)] hover:scale-[1.03] active:scale-95 transition-all cursor-pointer flex items-center gap-1.5 uppercase animate-pulse border border-red-500/30"
            >
              🚨 SOS Pánico
            </button>
          )}

          {user ? (
            <div className="flex items-center gap-2">
              {user.role === "ADMIN" && (
                <Link
                  href="/admin"
                  className="px-3.5 py-2 bg-rose-500/10 border border-rose-500/25 rounded-xl text-xs font-bold text-rose-400 hover:text-rose-300 hover:bg-rose-500/20 transition-all flex items-center gap-1"
                >
                  👑 Admin
                </Link>
              )}

              <Link
                href="/report/new"
                className="hidden md:inline-flex px-3.5 py-2 bg-slate-900 hover:bg-slate-800 border border-slate-800 rounded-xl text-xs font-bold text-slate-300 transition-all"
              >
                📍 Reportar
              </Link>
              
              <Link
                href="/profile"
                className="px-3.5 py-2 bg-indigo-500/10 border border-indigo-500/25 rounded-xl text-xs font-bold text-indigo-300 hover:text-indigo-200 transition-all"
              >
                👤 Perfil
              </Link>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                href="/login"
                className="px-3 py-2 border border-slate-800 bg-slate-900/40 rounded-xl text-xs font-bold text-slate-300 hover:text-white transition-all"
              >
                Ingresar
              </Link>
            </div>
          )}
        </div>
      </header>

      {/* Main Workspace */}
      <main className="flex-1 flex flex-col gap-6 max-w-7xl w-full mx-auto p-4 md:p-6 overflow-y-auto">
        
        {/* Global Toast Action Status alerts */}
        {(actionSuccess || actionError) && (
          <div className="flex items-center justify-center">
            <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold border bg-slate-950/90 shadow-2xl backdrop-blur animate-slideIn">
              {actionSuccess && <span className="text-emerald-400 flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />{actionSuccess}</span>}
              {actionError && <span className="text-rose-400">⚠️ {actionError}</span>}
            </div>
          </div>
        )}

        {!user ? (
          /* Unregistered User Welcome Section */
          <div className="flex-1 flex flex-col items-center justify-center py-10 md:py-16 text-center max-w-2xl mx-auto space-y-8 animate-fade-in">
            <div className="space-y-4">
              <span className="px-3 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-widest bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 shadow-[0_0_15px_rgba(99,102,241,0.05)]">
                Portal de Emergencia SRS
              </span>
              <h2 className="text-3xl md:text-5xl font-black tracking-tight leading-tight">
                Sistema de Gestión de <br />
                <span className="bg-gradient-to-r from-indigo-400 via-purple-400 to-pink-500 bg-clip-text text-transparent">
                  Donaciones y Rescate
                </span>
              </h2>
              <p className="text-slate-400 text-xs md:text-sm leading-relaxed font-medium max-w-lg mx-auto">
                Para visualizar el mapa en tiempo real, revisar los reportes de incidentes activos de la comunidad, coordinar personal de apoyo o adoptar solicitudes de suministros, debes iniciar sesión o registrarte.
              </p>
            </div>

            <div className="w-full max-w-md space-y-6">
              {/* LARGE FLASHING PANIC BUTTON */}
              <button
                onClick={() => setPanicModalOpen(true)}
                className="w-full py-8 md:py-10 bg-gradient-to-r from-rose-600 via-red-600 to-rose-700 hover:from-rose-500 hover:to-red-600 active:scale-98 text-white font-black tracking-widest rounded-3xl transition-all text-lg md:text-xl flex flex-col items-center justify-center gap-3 shadow-[0_0_35px_rgba(239,68,68,0.55)] border border-red-500/40 animate-pulse cursor-pointer uppercase"
              >
                <span className="text-3xl md:text-4xl">🚨</span>
                <span>Activar SOS Pánico</span>
              </button>

              <div className="pt-2">
                <Link
                  href="/login"
                  className="w-full block py-4 bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 hover:scale-[1.01] active:scale-95 text-white font-extrabold tracking-wide rounded-2xl shadow-[0_0_20px_rgba(99,102,241,0.25)] transition-all text-xs text-center"
                >
                  🔐 Iniciar Sesión / Registrarse
                </Link>
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* BLOCK 2: Map (Hidden by default, fades in beautifully in the center) */}
            {showMap && (
              <section className="w-full h-[380px] sm:h-[450px] bg-slate-950 border border-indigo-500/15 shadow-[0_0_30px_rgba(99,102,241,0.06)] rounded-2xl overflow-hidden animate-fade-in relative z-0">
                <MapComponent
                  reports={filteredReports}
                  selectedReportId={selectedReportId}
                  onAdoptItem={(id) => handleItemAction(id, "adopt")}
                  onResolveItem={(id) => handleItemAction(id, "resolve")}
                  onReleaseItem={(id) => handleItemAction(id, "release")}
                  currentUserId={user?.id}
                  viewMode={showMap ? "map" : "list"}
                />

                {/* Float Loading Overlay */}
                {loading && (
                  <div className="absolute inset-0 bg-slate-950/70 backdrop-blur-sm z-30 flex items-center justify-center">
                    <div className="bg-slate-900 border border-slate-800 px-6 py-4 rounded-2xl flex items-center gap-3 shadow-2xl animate-pulse">
                      <span className="text-xl animate-spin">⚡</span>
                      <span className="text-xs font-extrabold tracking-wide text-slate-200">Procesando acción...</span>
                    </div>
                  </div>
                )}
              </section>
            )}

            {/* BLOCK 3: System Tools (Grid on large screen, single col on mobile) */}
            <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              
              {/* Columns 1 & 2: Quick Metrics and Filters */}
              <div className="lg:col-span-1 flex flex-col gap-6">
                
                {/* Quick Metrics */}
                <div className="rounded-2xl border border-slate-800/80 bg-slate-900/20 p-5 shadow-lg">
                  <div className="flex items-center justify-between mb-4">
                    <span className="text-[10px] uppercase font-mono tracking-wider text-slate-500 font-bold">Estado de Alertas</span>
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                      Live
                    </span>
                  </div>
                  
                  <div className="grid grid-cols-3 gap-3 text-center">
                    <div className="bg-slate-950/40 border border-rose-500/15 p-2.5 rounded-xl">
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

                {/* Búsqueda Avanzada */}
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
              </div>

              {/* Column 3: Emergency Reports List (Takes 2 columns of space on lg) */}
              <div className="lg:col-span-2 flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-widest text-slate-400">
                    Lista de Emergencias Activas ({filteredReports.length})
                  </h3>
                  <button
                    onClick={refreshReports}
                    className="text-[10px] text-indigo-400 hover:text-indigo-300 font-semibold cursor-pointer"
                  >
                    🔄 Sincronizar Ahora
                  </button>
                </div>

                <div className="space-y-4 pb-8">
                  {filteredReports.length > 0 ? (
                    filteredReports.map((report) => (
                      <div
                        key={report.id}
                        className={`p-5 rounded-2xl border transition-all duration-200 flex flex-col gap-3 relative overflow-hidden group ${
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
                            <button
                              onClick={() => {
                                if (!showMap) {
                                  setShowMap(true);
                                }
                                setSelectedReportId(report.id);
                                // Scroll up smoothly to see the map
                                window.scrollTo({ top: 0, behavior: "smooth" });
                              }}
                              className="text-indigo-400 hover:text-indigo-300 font-bold transition-all cursor-pointer"
                            >
                              🗺️ Ver en Mapa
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
          </>
        )}

      </main>

      {/* PANIC CONFIRMATION MODAL */}
      {panicModalOpen && (
        <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-fadeIn">
          <div className="w-full max-w-md bg-slate-900 border border-red-500/30 rounded-2xl shadow-[0_0_40px_rgba(239,68,68,0.2)] p-6 space-y-6">
            
            <div className="flex items-center gap-3 border-b border-slate-800/80 pb-4">
              <span className="text-3xl">🚨</span>
              <div>
                <h3 className="text-lg font-black tracking-wide text-red-500 uppercase">
                  {createdPanicReportId ? "¡Señal SOS Enviada!" : "Confirmar SOS Pánico"}
                </h3>
                <p className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">
                  {createdPanicReportId ? "Ayuda Registrada en Ruta" : "Alerta de máxima prioridad"}
                </p>
              </div>
            </div>

            {panicError && (
              <div className="bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs rounded-xl p-4 flex gap-2">
                <span>⚠️</span>
                <span>{panicError}</span>
              </div>
            )}

            {panicUpdateSuccess && (
              <div className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs rounded-xl p-4 flex gap-2">
                <span>✨</span>
                <span>{panicUpdateSuccess}</span>
              </div>
            )}

            {!createdPanicReportId ? (
              // Phase 1: Confirm immediate panic dispatch
              <div className="space-y-4">
                <p className="text-sm text-slate-300 leading-relaxed">
                  ¿Estás seguro de que deseas activar la señal de pánico? Esta acción:
                </p>
                <ul className="text-xs text-slate-400 space-y-2.5 list-disc list-inside">
                  <li>Obtendrá tu posición geográfica en tiempo real mediante tu GPS.</li>
                  <li>Registrará una solicitud de evacuación y rescate de máxima urgencia.</li>
                  <li><strong>No requiere registro previo ni autenticación.</strong> La ayuda se despacha de inmediato.</li>
                </ul>
                <p className="text-[10px] text-rose-400 bg-rose-950/20 border border-rose-500/10 p-2.5 rounded-xl leading-normal">
                  ⚠️ <strong>Aviso de Seguridad:</strong> Como medida de prevención contra falsas alarmas y uso malintencionado, se registrará tu dirección IP, parámetros del navegador y ubicación exacta.
                </p>

                <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-800/80">
                  <button
                    onClick={closePanicModal}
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
                    {panicLoading ? "Enviando Señal..." : "🚀 Confirmar SOS"}
                  </button>
                </div>
              </div>
            ) : (
              // Phase 2: SOS Dispatched, collect optional update info
              <div className="space-y-4">
                <p className="text-xs text-slate-300 leading-relaxed bg-indigo-500/10 border border-indigo-500/25 p-3 rounded-xl">
                  📢 <strong>¡Alerta despachada!</strong> Hemos capturado tu ubicación GPS. Si estás en condiciones de escribir, ingresa datos opcionales a continuación para optimizar el rescate. De lo contrario, puedes cerrar este recuadro y esperar asistencia.
                </p>

                <div className="space-y-3.5 pt-2">
                  <div>
                    <label className="block text-[10px] text-slate-500 uppercase tracking-widest mb-1.5 font-bold">Teléfono de contacto (Opcional)</label>
                    <input
                      type="text"
                      placeholder="Ej: 0412-1234567"
                      value={panicPhone}
                      onChange={(e) => setPanicPhone(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 rounded-xl px-3.5 py-2 text-slate-200 text-xs transition-all outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] text-slate-500 uppercase tracking-widest mb-1.5 font-bold">Descripción de la situación (Opcional)</label>
                    <textarea
                      placeholder="Ej: Somos 3 personas, un adulto mayor herido, inundación subiendo..."
                      rows={3}
                      value={panicDescription}
                      onChange={(e) => setPanicDescription(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 rounded-xl px-3.5 py-2 text-slate-200 text-xs transition-all outline-none resize-none"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-800/80">
                  <button
                    onClick={closePanicModal}
                    disabled={panicLoading}
                    className="px-4 py-2.5 border border-slate-800 hover:border-slate-700 bg-slate-950/40 rounded-xl text-xs font-bold text-slate-400 hover:text-white transition-all cursor-pointer disabled:opacity-50"
                  >
                    Omitir y Cerrar
                  </button>
                  <button
                    onClick={submitPanicDetails}
                    disabled={panicLoading}
                    className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-black tracking-wide shadow-lg active:scale-95 transition-all cursor-pointer disabled:opacity-50 uppercase flex items-center gap-1.5"
                  >
                    {panicLoading ? "Actualizando..." : "💾 Guardar Detalles"}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Footer with Emergency Numbers Directory */}
      <footer className="border-t border-slate-900 bg-slate-950/90 pt-10 pb-6 px-6 z-10 shadow-[0_-1px_20px_rgba(0,0,0,0.5)]">
        <div className="max-w-7xl mx-auto flex flex-col gap-8">
          
          {/* Emergency Contacts Directory */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 pb-8 border-b border-slate-900">
            
            {/* Column 1: General Lines */}
            <div className="space-y-2">
              <h4 className="text-[10px] font-black uppercase tracking-wider text-rose-500 flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse" />
                Líneas Directas Nacionales
              </h4>
              <ul className="text-xs space-y-1">
                <li>
                  <a href="tel:911" className="text-slate-300 hover:text-white font-bold flex justify-between pr-4 transition-colors">
                    <span>📞 VEN 911 (Nacional)</span>
                    <span className="text-rose-400 font-mono">911</span>
                  </a>
                </li>
                <li>
                  <a href="tel:171" className="text-slate-400 hover:text-white font-medium flex justify-between pr-4 transition-colors">
                    <span>📞 Emergencias</span>
                    <span className="text-slate-300 font-mono">171</span>
                  </a>
                </li>
              </ul>
            </div>

            {/* Column 2: Firefighters */}
            <div className="space-y-2">
              <h4 className="text-[10px] font-black uppercase tracking-wider text-amber-500 flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                Cuerpo de Bomberos
              </h4>
              <ul className="text-xs space-y-1">
                <li>
                  <a href="tel:02125454545" className="text-slate-300 hover:text-white font-semibold flex justify-between pr-2 transition-colors">
                    <span>🚒 Bomberos Dtto. Capital</span>
                    <span className="text-slate-400 font-mono text-[10px]">0212-545.4545</span>
                  </a>
                </li>
                <li>
                  <a href="tel:02126052222" className="text-slate-400 hover:text-white font-medium flex justify-between pr-2 transition-colors">
                    <span>🚒 Bomberos UCV</span>
                    <span className="text-slate-400 font-mono text-[10px]">0212-605.2222</span>
                  </a>
                </li>
              </ul>
            </div>

            {/* Column 3: Security & Police */}
            <div className="space-y-2">
              <h4 className="text-[10px] font-black uppercase tracking-wider text-indigo-400 flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-indigo-500" />
                Seguridad y Policía
              </h4>
              <ul className="text-xs space-y-1">
                <li>
                  <a href="tel:08007654242" className="text-slate-300 hover:text-white font-semibold flex justify-between pr-2 transition-colors">
                    <span>🚓 Policía Nacional (PNB)</span>
                    <span className="text-slate-400 font-mono text-[10px]">0800-765.4242</span>
                  </a>
                </li>
                <li>
                  <a href="tel:08002427224" className="text-slate-400 hover:text-white font-medium flex justify-between pr-2 transition-colors">
                    <span>🚓 CICPC (Denuncias)</span>
                    <span className="text-slate-400 font-mono text-[10px]">0800-242.7224</span>
                  </a>
                </li>
              </ul>
            </div>

            {/* Column 4: Civil Protection */}
            <div className="space-y-2">
              <h4 className="text-[10px] font-black uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                Protección y Auxilio
              </h4>
              <ul className="text-xs space-y-1">
                <li>
                  <a href="tel:08007248451" className="text-slate-300 hover:text-white font-semibold flex justify-between pr-2 transition-colors">
                    <span>🆘 Protección Civil (PC)</span>
                    <span className="text-slate-400 font-mono text-[10px]">0800-724.8451</span>
                  </a>
                </li>
                <li>
                  <a href="tel:02125782187" className="text-slate-400 hover:text-white font-medium flex justify-between pr-2 transition-colors">
                    <span>🚑 Cruz Roja Venezolana</span>
                    <span className="text-slate-400 font-mono text-[10px]">0212-578.2187</span>
                  </a>
                </li>
              </ul>
            </div>

          </div>

          {/* Copyright and system parameters */}
          <div className="flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-slate-500">
            <p>© 2026 SRS - Sistema de Gestión de Donaciones y Rescate Autónomo. Directorio Civil Integrado.</p>
            <div className="flex flex-wrap items-center gap-4 text-[10px]">
              <span>Base de Datos: <strong className="text-indigo-400">Supabase</strong></span>
              <span>Geolocalización: <strong className="text-indigo-400">PostGIS ({postgisVersion})</strong></span>
              <span>Ping: <strong className="text-indigo-400">{pingTimeMs}ms</strong></span>
            </div>
          </div>

        </div>
      </footer>
    </div>
  );
}
