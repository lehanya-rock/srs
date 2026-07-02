import { redirect } from "next/navigation";
import { getSessionUser, deleteSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const user = await getSessionUser();

  // If not logged in, redirect to login page
  if (!user) {
    redirect("/login");
  }

  // Fetch parent company if user is associated with one
  let parentCompany = null;
  if (user.parentId) {
    parentCompany = await prisma.user.findUnique({
      where: { id: user.parentId },
      select: {
        id: true,
        companyName: true,
        name: true,
        email: true,
      },
    });
  }

  // Fetch children (linked team members/subsidiaries) if user is a company
  let linkedMembers: any[] = [];
  if (user.isCompany) {
    linkedMembers = await prisma.user.findMany({
      where: { parentId: user.id },
      select: {
        id: true,
        name: true,
        email: true,
        validatedPhone: true,
        role: true,
        createdAt: true,
      },
      orderBy: { name: "asc" },
    });
  }

  // Server action to log out
  async function logoutAction() {
    "use server";
    await deleteSession();
    redirect("/login");
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans relative selection:bg-indigo-500 selection:text-white">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,_var(--tw-gradient-stops))] from-indigo-950/20 via-slate-950 to-slate-950 pointer-events-none" />

      {/* Header */}
      <header className="relative border-b border-slate-800/80 bg-slate-950/60 backdrop-blur-md px-6 py-4 flex items-center justify-between z-10">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-500 to-purple-600 flex items-center justify-center font-bold text-lg tracking-wider text-white shadow-lg shadow-indigo-500/25"
          >
            SRS
          </Link>
          <div>
            <h1 className="text-lg font-bold tracking-tight bg-gradient-to-r from-white to-slate-300 bg-clip-text text-transparent">
              Mi Perfil
            </h1>
            <p className="text-xs text-slate-400">Panel de Control de Usuario</p>
          </div>
        </div>

        <form action={logoutAction}>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-rose-500/10 text-rose-400 border border-rose-500/20 hover:bg-rose-500/20 transition-all cursor-pointer"
          >
            ❌ Cerrar Sesión
          </button>
        </form>
      </header>

      {/* Main Container */}
      <main className="relative flex-1 max-w-4xl w-full mx-auto p-6 md:p-8 flex flex-col gap-8 z-10">
        
        {/* User Card */}
        <section className="rounded-2xl border border-slate-800 bg-slate-900/40 backdrop-blur p-6 md:p-8 shadow-xl flex flex-col md:flex-row gap-6 justify-between items-start md:items-center">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-indigo-500/20 to-purple-500/20 border border-indigo-500/30 flex items-center justify-center text-3xl">
              {user.isCompany ? "🏢" : "👤"}
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-2xl font-bold text-white">
                  {user.isCompany ? user.companyName : user.name}
                </h2>
                <span className="px-2 py-0.5 rounded text-[10px] uppercase font-mono tracking-wider font-semibold bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                  {user.role}
                </span>
                {user.isCompany && (
                  <span className="px-2 py-0.5 rounded text-[10px] uppercase font-mono tracking-wider font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/20">
                    Organización
                  </span>
                )}
              </div>
              <p className="text-slate-400 text-sm mt-0.5">{user.email}</p>
              <p className="text-xs text-slate-500 mt-1">
                Registrado el: {new Date(user.createdAt).toLocaleDateString("es-ES")}
              </p>
            </div>
          </div>
          
          <div className="flex gap-2">
            {user.role === "ADMIN" && (
              <Link
                href="/admin"
                className="px-4 py-2 bg-rose-500/10 border border-rose-500/25 rounded-xl text-xs font-bold text-rose-400 hover:text-rose-300 hover:bg-rose-500/20 transition-all flex items-center gap-1"
              >
                👑 Panel Admin
              </Link>
            )}
            <Link
              href="/"
              className="px-4 py-2 border border-slate-800 hover:border-slate-700 bg-slate-950/40 rounded-xl text-xs font-semibold text-slate-300 hover:text-white transition-all"
            >
              Ir al Inicio
            </Link>
          </div>
        </section>

        {/* Profile details */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="md:col-span-2 space-y-6">
            {/* Information Card */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/20 p-6 shadow-lg space-y-4">
              <h3 className="text-md font-semibold text-slate-300 uppercase tracking-wider">
                Detalles del Perfil
              </h3>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <span className="text-[10px] text-slate-500 uppercase tracking-wider block">Contacto Autorizado</span>
                  <span className="text-sm text-slate-200">{user.name}</span>
                </div>
                <div className="space-y-1">
                  <span className="text-[10px] text-slate-500 uppercase tracking-wider block">Teléfono Validado</span>
                  <span className="text-sm text-slate-200">{user.validatedPhone || "No especificado"}</span>
                </div>
                {user.isCompany && (
                  <>
                    <div className="space-y-1">
                      <span className="text-[10px] text-slate-500 uppercase tracking-wider block">Nombre de Empresa</span>
                      <span className="text-sm text-slate-200">{user.companyName}</span>
                    </div>
                    <div className="space-y-1">
                      <span className="text-[10px] text-slate-500 uppercase tracking-wider block">RIF / Tax ID</span>
                      <span className="text-sm text-slate-200 font-mono">{user.taxId}</span>
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Hierarchies / Associations */}
            {user.isCompany ? (
              <div className="rounded-2xl border border-slate-800 bg-slate-900/20 p-6 shadow-lg space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-md font-semibold text-slate-300 uppercase tracking-wider">
                    Miembros y Equipos Asociados ({linkedMembers.length})
                  </h3>
                  <span className="text-[10px] text-slate-500">Jerarquía Organizacional</span>
                </div>

                {linkedMembers.length > 0 ? (
                  <div className="divide-y divide-slate-900">
                    {linkedMembers.map((member) => (
                      <div key={member.id} className="py-3 flex items-center justify-between first:pt-0 last:pb-0">
                        <div>
                          <p className="text-sm font-bold text-slate-200">{member.name}</p>
                          <p className="text-xs text-slate-500">{member.email}</p>
                        </div>
                        <div className="text-right">
                          <p className="text-xs text-slate-300">{member.validatedPhone}</p>
                          <p className="text-[10px] text-slate-500">
                            Asociado: {new Date(member.createdAt).toLocaleDateString("es-ES")}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8 border border-dashed border-slate-800 rounded-xl bg-slate-950/20">
                    <span className="text-2xl">🤝</span>
                    <p className="text-sm text-slate-400 mt-2 font-semibold">Sin miembros vinculados</p>
                    <p className="text-xs text-slate-500 mt-1 max-w-xs mx-auto">
                      Los miembros del equipo pueden seleccionarte en el registro para vincularse a tu organización.
                    </p>
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-2xl border border-slate-800 bg-slate-900/20 p-6 shadow-lg space-y-4">
                <h3 className="text-md font-semibold text-slate-300 uppercase tracking-wider">
                  Organización Matriz
                </h3>

                {parentCompany ? (
                  <div className="p-4 rounded-xl bg-slate-950/40 border border-slate-800/80 flex items-center gap-4">
                    <div className="text-2xl">🏢</div>
                    <div>
                      <h4 className="font-bold text-white text-sm">
                        {parentCompany.companyName || parentCompany.name}
                      </h4>
                      <p className="text-xs text-slate-400 mt-0.5">Correo: {parentCompany.email}</p>
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-6 border border-dashed border-slate-800 rounded-xl bg-slate-950/20 text-xs text-slate-500">
                    No estás asociado a ninguna organización. Eres un Voluntario Independiente.
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Quick info / help column */}
          <div className="space-y-6">
            <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-6 shadow-lg space-y-4">
              <h4 className="font-bold text-white text-sm">💡 ¿Qué puedes hacer aquí?</h4>
              <ul className="text-xs text-slate-400 space-y-2.5 leading-relaxed">
                <li className="flex items-start gap-2">
                  <span className="text-indigo-400">•</span>
                  <span>Verificar los datos de contacto y RIF de tu cuenta.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-indigo-400">•</span>
                  <span>Visualizar la jerarquía y los miembros vinculados a tu empresa u organización.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-indigo-400">•</span>
                  <span>Confirmar tu rol en la plataforma de Gestión de Crisis.</span>
                </li>
              </ul>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-900 bg-slate-950 py-6 text-center text-xs text-slate-600">
        <p>© 2026 SRS - Sistema de Gestión de Donaciones y Rescate Autónomo.</p>
      </footer>
    </div>
  );
}
