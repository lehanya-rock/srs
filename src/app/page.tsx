import { prisma } from "@/lib/prisma";
import Image from "next/image";

interface SubcategoryGroup {
  parentCategory: string;
  items: string[];
}

export const dynamic = "force-dynamic";

export default async function Home() {
  let dbConnected = false;
  let errorMsg = "";
  let subcategories: { parentCategory: string; subcategoryName: string }[] = [];
  let stats = {
    users: 0,
    subcategories: 0,
    reports: 0,
    reportItems: 0,
  };
  let postgisVersion = "Not Installed / Error";
  let pingTimeMs = 0;

  try {
    const startTime = Date.now();
    
    // 1. Fetch subcategories
    subcategories = await prisma.subcategory.findMany({
      orderBy: [
        { parentCategory: "asc" },
        { subcategoryName: "asc" },
      ],
    });

    pingTimeMs = Date.now() - startTime;
    dbConnected = true;

    // 2. Fetch stats
    stats.users = await prisma.user.count();
    stats.subcategories = subcategories.length;
    stats.reports = await prisma.report.count();
    stats.reportItems = await prisma.reportItem.count();

    // 3. Check PostGIS version
    const postgisCheck = await prisma.$queryRawUnsafe<any[]>(
      "SELECT PostGIS_Lib_Version() as version"
    );
    if (postgisCheck && postgisCheck.length > 0) {
      postgisVersion = postgisCheck[0].version;
    }
  } catch (error: any) {
    dbConnected = false;
    errorMsg = error.message || String(error);
    console.error("Database connection error:", error);
  }

  // Group subcategories by parent category for display
  const groupedSubcategories = subcategories.reduce((acc, curr) => {
    let group = acc.find((g) => g.parentCategory === curr.parentCategory);
    if (!group) {
      group = { parentCategory: curr.parentCategory, items: [] };
      acc.push(group);
    }
    group.items.push(curr.subcategoryName);
    return acc;
  }, [] as SubcategoryGroup[]);

  // Aesthetic mapping for categories
  const categoryConfig: Record<
    string,
    { title: string; gradient: string; text: string; bg: string; icon: string }
  > = {
    supplies: {
      title: "Suministros y Logística",
      gradient: "from-amber-500 to-orange-600",
      text: "text-amber-500",
      bg: "bg-amber-500/10",
      icon: "📦",
    },
    rescue: {
      title: "Rescate y Emergencia",
      gradient: "from-rose-500 to-red-600",
      text: "text-rose-500",
      bg: "bg-rose-500/10",
      icon: "🚨",
    },
    staff: {
      title: "Personal y Voluntariado",
      gradient: "from-indigo-500 to-violet-600",
      text: "text-indigo-500",
      bg: "bg-indigo-500/10",
      icon: "🦺",
    },
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-indigo-500 selection:text-white">
      {/* Background radial glow */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,_var(--tw-gradient-stops))] from-indigo-950/30 via-slate-950 to-slate-950 pointer-events-none" />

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

        <div className="flex items-center gap-2">
          {dbConnected ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              Supabase Conectado
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-rose-500/10 text-rose-400 border border-rose-500/20">
              <span className="w-1.5 h-1.5 rounded-full bg-rose-400 animate-ping" />
              Error de Conexión
            </span>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="relative flex-1 max-w-7xl w-full mx-auto p-6 md:p-8 flex flex-col gap-8 z-10">
        
        {/* Status Dashboard */}
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* DB Connection info */}
          <div className="lg:col-span-2 rounded-2xl border border-slate-800 bg-slate-900/40 backdrop-blur p-6 flex flex-col justify-between gap-6 shadow-xl">
            <div>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xl font-bold text-white flex items-center gap-2">
                  <span>⚡</span> Estado de la Base de Datos
                </h2>
                <span className="text-xs font-mono text-slate-500">Prisma ORM + Supabase</span>
              </div>

              {dbConnected ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <p className="text-xs text-slate-400">Latencia de Consulta</p>
                    <p className="text-2xl font-semibold font-mono text-emerald-400">
                      {pingTimeMs} <span className="text-sm font-normal text-slate-400">ms</span>
                    </p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs text-slate-400">Extensión PostGIS</p>
                    <p className="text-md font-semibold text-slate-200 truncate" title={postgisVersion}>
                      🟢 Activa ({postgisVersion})
                    </p>
                  </div>
                  <div className="space-y-1 md:col-span-2">
                    <p className="text-xs text-slate-400">Host Base de Datos (Pooler)</p>
                    <p className="text-sm font-mono text-slate-300 bg-slate-950/80 p-2 rounded-lg border border-slate-800 break-all select-all">
                      aws-0-us-east-1.pooler.supabase.com
                    </p>
                  </div>
                </div>
              ) : (
                <div className="bg-rose-500/10 border border-rose-500/20 rounded-xl p-4 text-sm text-rose-300">
                  <p className="font-semibold mb-1">No se pudo establecer la conexión:</p>
                  <pre className="text-xs font-mono bg-slate-950/80 p-3 rounded-lg border border-rose-500/10 overflow-x-auto text-rose-400 break-all whitespace-pre-wrap">
                    {errorMsg}
                  </pre>
                  <p className="mt-3 text-xs text-slate-400">
                    Asegúrate de que las variables <code className="text-slate-200">DATABASE_URL</code> y <code className="text-slate-200">DIRECT_URL</code> en el archivo <code className="text-slate-200">.env</code> de la raíz sean correctas y que la base de datos de Supabase esté activa.
                  </p>
                </div>
              )}
            </div>

            <div className="border-t border-slate-800/80 pt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400">
              <span>Modo: <strong className="text-slate-200">Transaction (6543) / Session (5432)</strong></span>
              <span>Proveedor: <strong className="text-slate-200">PostgreSQL (Supabase)</strong></span>
            </div>
          </div>

          {/* Quick Metrics */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/40 backdrop-blur p-6 flex flex-col justify-between shadow-xl">
            <h2 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
              <span>📊</span> Métricas de Entidades
            </h2>
            
            <div className="grid grid-cols-2 gap-4 my-auto">
              <div className="bg-slate-950/40 border border-slate-800/50 p-4 rounded-xl flex flex-col justify-center">
                <span className="text-2xl font-bold text-white font-mono">{stats.users}</span>
                <span className="text-xs text-slate-400 mt-1">Usuarios</span>
              </div>
              <div className="bg-slate-950/40 border border-slate-800/50 p-4 rounded-xl flex flex-col justify-center">
                <span className="text-2xl font-bold text-amber-400 font-mono">{stats.subcategories}</span>
                <span className="text-xs text-slate-400 mt-1">Subcategorías</span>
              </div>
              <div className="bg-slate-950/40 border border-slate-800/50 p-4 rounded-xl flex flex-col justify-center">
                <span className="text-2xl font-bold text-rose-400 font-mono">{stats.reports}</span>
                <span className="text-xs text-slate-400 mt-1">Reportes</span>
              </div>
              <div className="bg-slate-950/40 border border-slate-800/50 p-4 rounded-xl flex flex-col justify-center">
                <span className="text-2xl font-bold text-indigo-400 font-mono">{stats.reportItems}</span>
                <span className="text-xs text-slate-400 mt-1">Ítems Requeridos</span>
              </div>
            </div>

            <div className="border-t border-slate-800/80 pt-4 text-center">
              <span className="text-xs text-slate-500">Datos sincronizados en tiempo real</span>
            </div>
          </div>
        </section>

        {/* Categories Grid */}
        <section className="space-y-4">
          <div className="flex flex-col gap-1">
            <h2 className="text-2xl font-bold tracking-tight text-white">Catálogo de Subcategorías Activas</h2>
            <p className="text-slate-400 text-sm">
              Estas subcategorías están cargadas en la tabla <code className="text-slate-300 font-mono text-xs bg-slate-900 px-1 py-0.5 rounded">subcategories</code> y listas para ser asociadas a los reportes.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {groupedSubcategories.length > 0 ? (
              groupedSubcategories.map((group) => {
                const config = categoryConfig[group.parentCategory] || {
                  title: group.parentCategory,
                  gradient: "from-slate-500 to-slate-600",
                  text: "text-slate-400",
                  bg: "bg-slate-500/10",
                  icon: "📁",
                };

                return (
                  <div
                    key={group.parentCategory}
                    className="group relative rounded-2xl border border-slate-800 bg-slate-900/20 hover:bg-slate-900/40 hover:border-slate-700/60 transition-all duration-300 overflow-hidden shadow-lg flex flex-col"
                  >
                    {/* Top gradient strip */}
                    <div className={`h-1.5 w-full bg-gradient-to-r ${config.gradient}`} />

                    <div className="p-6 flex-1 flex flex-col gap-4">
                      <div className="flex items-center gap-3">
                        <span className="text-2xl">{config.icon}</span>
                        <div>
                          <h3 className="font-bold text-slate-200 group-hover:text-white transition-colors">
                            {config.title}
                          </h3>
                          <span className="text-[10px] uppercase font-mono tracking-wider text-slate-500">
                            ID: {group.parentCategory}
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2 mt-2">
                        {group.items.map((item) => (
                          <span
                            key={item}
                            className="px-2.5 py-1 rounded-lg text-xs bg-slate-950/60 text-slate-300 border border-slate-800/80 group-hover:border-slate-800 transition-colors"
                          >
                            {item}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="col-span-3 text-center py-12 border border-dashed border-slate-800 rounded-2xl bg-slate-900/10">
                <span className="text-3xl">🔍</span>
                <h3 className="font-bold text-slate-300 mt-2">No se encontraron subcategorías</h3>
                <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                  Asegúrate de haber ejecutado el script de precarga (seed) en la base de datos.
                </p>
              </div>
            )}
          </div>
        </section>

        {/* Database Tables and Structure Diagram */}
        <section className="rounded-2xl border border-slate-800 bg-slate-900/20 p-6 shadow-xl space-y-6">
          <div className="flex flex-col gap-1">
            <h2 className="text-xl font-bold text-white flex items-center gap-2">
              <span>🏗️</span> Estructura y Esquema de Datos
            </h2>
            <p className="text-slate-400 text-sm">
              Esquema físico e identidades implementadas para el sistema SRS.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="space-y-4">
              <h3 className="text-sm font-semibold text-slate-300 uppercase tracking-wider">Modelos Disponibles</h3>
              
              <div className="space-y-3">
                <div className="p-4 rounded-xl bg-slate-950/40 border border-slate-800/80 flex items-start justify-between">
                  <div>
                    <h4 className="font-bold text-white text-sm">User</h4>
                    <p className="text-xs text-slate-400 mt-0.5">Identidad, perfiles organizacionales y jerarquías</p>
                  </div>
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">UUID</span>
                </div>

                <div className="p-4 rounded-xl bg-slate-950/40 border border-slate-800/80 flex items-start justify-between">
                  <div>
                    <h4 className="font-bold text-white text-sm">Subcategory</h4>
                    <p className="text-xs text-slate-400 mt-0.5">Catálogo de categorías primarias y secundarias</p>
                  </div>
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">Autoincrement</span>
                </div>

                <div className="p-4 rounded-xl bg-slate-950/40 border border-slate-800/80 flex items-start justify-between">
                  <div>
                    <h4 className="font-bold text-white text-sm">Report</h4>
                    <p className="text-xs text-slate-400 mt-0.5">Reportes de emergencia con soporte PostGIS Point (Geometry)</p>
                  </div>
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">UUID</span>
                </div>

                <div className="p-4 rounded-xl bg-slate-950/40 border border-slate-800/80 flex items-start justify-between">
                  <div>
                    <h4 className="font-bold text-white text-sm">ReportItem</h4>
                    <p className="text-xs text-slate-400 mt-0.5">Detalle e ítems individuales solicitados por reporte</p>
                  </div>
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">UUID</span>
                </div>
              </div>
            </div>

            <div className="bg-slate-950/80 border border-slate-800 p-5 rounded-2xl flex flex-col justify-between">
              <div>
                <h3 className="text-sm font-semibold text-slate-300 uppercase tracking-wider mb-3">PostGIS & Triggers</h3>
                <p className="text-xs text-slate-400 leading-relaxed mb-4">
                  La base de datos de Supabase cuenta con el soporte de geolocalización indexada mediante un índice espacial <code className="text-slate-300 font-mono px-1 py-0.5 bg-slate-900 rounded">Gist</code> en la columna <code className="text-slate-300 font-mono px-1 py-0.5 bg-slate-900 rounded">location</code>.
                </p>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Además, se ha instalado un trigger automático <code className="text-slate-300 font-mono px-1 py-0.5 bg-slate-900 rounded">update_reports_confidence_trigger</code> que reevalúa el nivel de confianza de los reportes en un radio de 50 metros cada vez que se inserta un nuevo reporte.
                </p>
              </div>

              <div className="mt-6 p-4 rounded-xl bg-indigo-500/5 border border-indigo-500/10 flex items-center gap-3">
                <span className="text-xl">🚀</span>
                <p className="text-xs text-indigo-300 leading-normal">
                  ¡El repositorio está 100% conectado e integrado! Listo para continuar con la implementación de los formularios, flujos de autenticación e integraciones de mapa.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-900 bg-slate-950 py-6 text-center text-xs text-slate-600">
        <p>© 2026 SRS - Sistema de Gestión de Donaciones y Rescate Autónomo. Conectado con Supabase.</p>
      </footer>
    </div>
  );
}
