import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

// POST: Create immediate SOS/Panic incident. Supports anonymous users
export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    
    let userId: string;
    let contactPhone: string | null = null;

    if (user) {
      userId = user.id;
      contactPhone = user.validatedPhone || null;
    } else {
      // Find or create anonymous system user
      let anonUser = await prisma.user.findUnique({
        where: { email: "anonymous@srs.org" },
      });

      if (!anonUser) {
        anonUser = await prisma.user.create({
          data: {
            name: "Público Anónimo",
            email: "anonymous@srs.org",
            role: "USER",
            isCompany: false,
            approved: true,
          },
        });
      }
      userId = anonUser.id;
    }

    const headerList = await headers();
    const ip = headerList.get("x-forwarded-for")?.split(",")[0] || headerList.get("x-real-ip") || "127.0.0.1";
    const userAgent = headerList.get("user-agent") || "Navegador Desconocido";

    const body = await request.json();
    const { longitude, latitude } = body;

    if (longitude === undefined || latitude === undefined) {
      return NextResponse.json(
        { error: "Se requieren las coordenadas GPS actuales para activar la alerta." },
        { status: 400 }
      );
    }

    // Find the 'medical_evacuation' or any first subcategory under 'rescue' category
    let subcategory = await prisma.subcategory.findFirst({
      where: {
        parentCategory: "rescue",
        subcategoryName: "medical_evacuation",
      },
    });

    // Fallback if not found
    if (!subcategory) {
      subcategory = await prisma.subcategory.findFirst({
        where: { parentCategory: "rescue" },
      });
    }

    if (!subcategory) {
      return NextResponse.json(
        { error: "Categoría de rescate no configurada en la base de datos." },
        { status: 500 }
      );
    }

    const initialDescription = `🚨 SOS PÁNICO ACTIVADO (Rescate Inmediato) | IP: ${ip} | Dispositivo: ${userAgent}`;

    // 1. Insert critical report using Raw SQL for PostGIS
    const reportInsert = await prisma.$queryRawUnsafe<any[]>(
      `INSERT INTO reports (id, user_id, category, description, contact_phone, location, confidence, status, created_at)
       VALUES (gen_random_uuid(), $1::uuid, 'rescue', $2, $3, ST_SetSRID(ST_MakePoint($4, $5), 4326), 'high', 'active', NOW())
       RETURNING id`,
      userId,
      initialDescription,
      contactPhone,
      parseFloat(longitude),
      parseFloat(latitude)
    );

    if (!reportInsert || reportInsert.length === 0) {
      throw new Error("Fallo al registrar reporte de pánico.");
    }

    const reportId = reportInsert[0].id;

    // 2. Add the rescue item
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

// PUT: Update optional details of the panic report to prevent blocking rescue dispatches
export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const { reportId, description, contactPhone } = body;

    if (!reportId) {
      return NextResponse.json(
        { error: "El identificador del reporte (reportId) es obligatorio." },
        { status: 400 }
      );
    }

    // Fetch current report description first to preserve IP/browser audit metadata
    const currentReport = await prisma.report.findUnique({
      where: { id: reportId },
      select: { description: true },
    });

    const baseDescription = currentReport?.description || "🚨 ALERTA CRÍTICA";
    const finalDescription = description
      ? `${baseDescription} | Detalles: ${description}`
      : undefined;

    // Update description and phone
    await prisma.report.update({
      where: { id: reportId },
      data: {
        description: finalDescription,
        contactPhone: contactPhone || undefined,
      },
    });

    return NextResponse.json({
      message: "Detalles adicionales guardados con éxito en la solicitud de auxilio.",
    });
  } catch (error: any) {
    console.error("Panic details update error:", error);
    return NextResponse.json(
      { error: "Ocurrió un error al actualizar los datos opcionales de la alerta." },
      { status: 500 }
    );
  }
}
