import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

export async function POST(request: Request) {
  try {
    const adminUser = await getSessionUser();
    if (!adminUser || adminUser.role !== "ADMIN") {
      return NextResponse.json(
        { error: "No autorizado. Se requieren permisos de administrador." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { userId, action, value } = body;

    if (!userId || !action) {
      return NextResponse.json(
        { error: "Parámetros insuficientes." },
        { status: 400 }
      );
    }

    // Prevent admin from modifying their own role or deleting themselves to avoid lockout
    if (userId === adminUser.id && (action === "updateRole" || action === "delete")) {
      return NextResponse.json(
        { error: "No puedes modificar tus propios permisos de administrador." },
        { status: 400 }
      );
    }

    if (action === "toggleApproval") {
      const updatedUser = await prisma.user.update({
        where: { id: userId },
        data: { approved: !!value },
      });
      return NextResponse.json({
        message: `Estado de aprobación del usuario actualizado a: ${updatedUser.approved ? "Aprobado" : "Suspendido"}`,
      });
    }

    if (action === "updateRole") {
      if (value !== "ADMIN" && value !== "USER") {
        return NextResponse.json({ error: "Rol no válido." }, { status: 400 });
      }
      const updatedUser = await prisma.user.update({
        where: { id: userId },
        data: { role: value },
      });
      return NextResponse.json({
        message: `Rol del usuario actualizado a: ${updatedUser.role}`,
      });
    }

    if (action === "delete") {
      await prisma.user.delete({
        where: { id: userId },
      });
      return NextResponse.json({
        message: "Usuario eliminado del sistema con éxito.",
      });
    }

    return NextResponse.json({ error: "Acción no reconocida." }, { status: 400 });
  } catch (error: any) {
    console.error("Admin user action error:", error);
    return NextResponse.json(
      { error: "Ocurrió un error al procesar la acción administrativa." },
      { status: 500 }
    );
  }
}
