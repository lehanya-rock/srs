import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json(
        { error: "Debes iniciar sesión para activar el botón de pánico." },
        { status: 401 }
      );
    }

    const body = await request.json();
    const { longitude, latitude } = body;

    if (longitude === undefined || latitude === undefined) {
      return NextResponse.json(
        { error: "Se requieren las coordenadas GPS actuales para activar la alerta." },
        { status: 400 }
      );
    }

    // Find the 'medical_evacuation' subcategory under 'rescue' category
    const subcategory = await prisma.subcategory.findFirst({
      where: {
        parentCategory: "rescue",
        subcategoryName: "medical_evacuation",
      },
    });

    if (!subcategory) {
      return NextResponse.json(
        { error: "Subcategoría de evacuación médica no configurada en el sistema." },
        { status: 500 }
      );
    }

    // 1. Insert critical report using Raw SQL for PostGIS
    const reportInsert = await prisma.$queryRawUnsafe<any[]>(
      `INSERT INTO reports (id, user_id, category, description, contact_phone, location, confidence, status, created_at)
       VALUES (gen_random_uuid(), $1::uuid, 'rescue', '🚨 ALERTA CRÍTICA - BOTÓN DE PÁNICO ACTIVADO (Máxima Prioridad)', $2, ST_SetSRID(ST_MakePoint($3, $4), 4326), 'high', 'active', NOW())
       RETURNING id`,
      user.id,
      user.validatedPhone || null,
      parseFloat(longitude),
      parseFloat(latitude)
    );

    if (!reportInsert || reportInsert.length === 0) {
      throw new Error("Fallo al registrar reporte de pánico.");
    }

    const reportId = reportInsert[0].id;

    // 2. Add the medical evacuation item
    await prisma.reportItem.create({
      data: {
        reportId,
        subcategoryId: subcategory.id,
        specificDescription: "Evacuación médica urgente y rescate inmediato.",
        requestedQuantity: 1,
        status: "active",
      },
    });

    // 3. Trigger confidence check trigger
    try {
      await prisma.$queryRawUnsafe(
        `SELECT public.update_reports_confidence_trigger() FROM reports WHERE id = $1::uuid`,
        reportId
      );
    } catch (triggerError) {
      console.warn("Trigger warning:", triggerError);
    }

    return NextResponse.json(
      {
        message: "¡ALERTA DE PÁNICO REGISTRADA CON ÉXITO! Los equipos de rescate han sido notificados.",
        reportId,
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error("Panic button error:", error);
    return NextResponse.json(
      { error: "Ocurrió un error al activar el botón de pánico." },
      { status: 500 }
    );
  }
}
