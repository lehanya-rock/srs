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
    const { reportId, action, value } = body;

    if (!reportId || !action) {
      return NextResponse.json(
        { error: "Parámetros insuficientes." },
        { status: 400 }
      );
    }

    if (action === "updateConfidence") {
      if (value !== "high" && value !== "medium" && value !== "low") {
        return NextResponse.json({ error: "Nivel de confianza no válido." }, { status: 400 });
      }
      const updatedReport = await prisma.report.update({
        where: { id: reportId },
        data: { confidence: value },
      });
      return NextResponse.json({
        message: `Confianza del reporte actualizada a: ${updatedReport.confidence}`,
      });
    }

    if (action === "updateStatus") {
      if (value !== "active" && value !== "archived") {
        return NextResponse.json({ error: "Estado no válido." }, { status: 400 });
      }
      const updatedReport = await prisma.report.update({
        where: { id: reportId },
        data: { status: value },
      });
      return NextResponse.json({
        message: `Estado del reporte actualizado a: ${updatedReport.status}`,
      });
    }

    if (action === "delete") {
      await prisma.report.delete({
        where: { id: reportId },
      });
      return NextResponse.json({
        message: "Reporte de emergencia eliminado del sistema con éxito.",
      });
    }

    return NextResponse.json({ error: "Acción no reconocida." }, { status: 400 });
  } catch (error: any) {
    console.error("Admin report action error:", error);
    return NextResponse.json(
      { error: "Ocurrió un error al procesar la acción administrativa." },
      { status: 500 }
    );
  }
}
