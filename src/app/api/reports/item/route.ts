import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json(
        { error: "Debes iniciar sesión para realizar esta acción." },
        { status: 401 }
      );
    }

    const body = await request.json();
    const { itemId, action } = body; // action: 'adopt' | 'resolve' | 'release'

    if (!itemId || !action) {
      return NextResponse.json(
        { error: "El ID del ítem y la acción son obligatorios." },
        { status: 400 }
      );
    }

    const item = await prisma.reportItem.findUnique({
      where: { id: itemId },
      include: {
        report: true,
      },
    });

    if (!item) {
      return NextResponse.json(
        { error: "El ítem solicitado no existe." },
        { status: 404 }
      );
    }

    if (action === "adopt") {
      if (item.status !== "active") {
        return NextResponse.json(
          { error: "Este ítem ya está siendo atendido o ya fue resuelto." },
          { status: 400 }
        );
      }

      const updated = await prisma.reportItem.update({
        where: { id: itemId },
        data: {
          status: "on_the_way",
          volunteerId: user.id,
          adoptedAt: new Date(),
        },
      });

      return NextResponse.json(
        { message: "¡Has adoptado este ítem! Está en camino.", item: updated },
        { status: 200 }
      );
    }

    if (action === "resolve") {
      if (item.status !== "on_the_way") {
        return NextResponse.json(
          { error: "El ítem debe estar 'en camino' para ser marcado como entregado/resuelto." },
          { status: 400 }
        );
      }

      // Allow either the volunteer who adopted it, or the creator of the report to resolve it.
      if (item.volunteerId !== user.id && item.report.userId !== user.id) {
        return NextResponse.json(
          { error: "No tienes autorización para marcar este ítem como resuelto." },
          { status: 403 }
        );
      }

      const updated = await prisma.reportItem.update({
        where: { id: itemId },
        data: {
          status: "resolved",
          resolvedAt: new Date(),
        },
      });

      // Optional: Check if all items in this report are resolved. If so, we could archive/resolve the report.
      const activeItemsCount = await prisma.reportItem.count({
        where: {
          reportId: item.reportId,
          status: { in: ["active", "on_the_way"] },
        },
      });

      if (activeItemsCount === 0) {
        await prisma.report.update({
          where: { id: item.reportId },
          data: { status: "archived" },
        });
      }

      return NextResponse.json(
        { message: "Ítem entregado con éxito.", item: updated, reportClosed: activeItemsCount === 0 },
        { status: 200 }
      );
    }

    if (action === "release") {
      if (item.status !== "on_the_way") {
        return NextResponse.json(
          { error: "Solo puedes liberar un ítem que está 'en camino'." },
          { status: 400 }
        );
      }

      if (item.volunteerId !== user.id) {
        return NextResponse.json(
          { error: "No puedes liberar un ítem adoptado por otro voluntario." },
          { status: 403 }
        );
      }

      const updated = await prisma.reportItem.update({
        where: { id: itemId },
        data: {
          status: "active",
          volunteerId: null,
          adoptedAt: null,
        },
      });

      return NextResponse.json(
        { message: "Has liberado el ítem. Vuelve a estar disponible.", item: updated },
        { status: 200 }
      );
    }

    return NextResponse.json(
      { error: "Acción no válida." },
      { status: 400 }
    );
  } catch (error) {
    console.error("Error performing item action:", error);
    return NextResponse.json(
      { error: "Ocurrió un error al procesar la acción." },
      { status: 500 }
    );
  }
}
