import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

export async function GET() {
  try {
    // Auto-release adoptions older than 3 hours
    await prisma.$executeRawUnsafe(
      `UPDATE report_items 
       SET status = 'active', volunteer_id = NULL, adopted_at = NULL 
       WHERE status = 'on_the_way' AND adopted_at < NOW() - INTERVAL '3 hours'`
    );

    // Fetch reports with coordinates using raw SQL to bypass Prisma Unsupported Point type
    const reports = await prisma.$queryRawUnsafe<any[]>(
      `SELECT r.id, r.user_id as "userId", r.category, r.description, r.contact_phone as "contactPhone",
              r.confidence, r.status, r.created_at as "createdAt",
              ST_X(r.location::geometry) as longitude,
              ST_Y(r.location::geometry) as latitude,
              u.name as "userName", u.company_name as "companyName", u.is_company as "isCompany"
       FROM reports r
       LEFT JOIN users u ON r.user_id = u.id
       WHERE r.status = 'active'
       ORDER BY r.created_at DESC`
    );

    // Fetch all items for active reports
    const reportIds = reports.map((r) => r.id);
    let items: any[] = [];
    if (reportIds.length > 0) {
      items = await prisma.reportItem.findMany({
        where: {
          reportId: { in: reportIds },
        },
        include: {
          subcategory: {
            select: {
              subcategoryName: true,
            },
          },
          volunteer: {
            select: {
              name: true,
              companyName: true,
              isCompany: true,
            },
          },
        },
      });
    }

    // Attach items to their respective reports
    const reportsWithItems = reports.map((report) => ({
      ...report,
      items: items
        .filter((item) => item.reportId === report.id)
        .map((item) => ({
          id: item.id,
          subcategoryId: item.subcategoryId,
          subcategoryName: item.subcategory.subcategoryName,
          specificDescription: item.specificDescription,
          requestedQuantity: item.requestedQuantity,
          status: item.status,
          volunteerId: item.volunteerId,
          volunteerName: item.volunteer
            ? item.volunteer.isCompany
              ? item.volunteer.companyName
              : item.volunteer.name
            : null,
          adoptedAt: item.adoptedAt,
        })),
    }));

    return NextResponse.json(reportsWithItems, { status: 200 });
  } catch (error: any) {
    console.error("Error fetching reports:", error);
    return NextResponse.json(
      { error: "Error al obtener los reportes del servidor." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json(
        { error: "Debes iniciar sesión para crear un reporte." },
        { status: 401 }
      );
    }

    const body = await request.json();
    const { category, description, contactPhone, longitude, latitude, items } = body;

    // Validate main report details
    if (!category || !description || longitude === undefined || latitude === undefined) {
      return NextResponse.json(
        { error: "Categoría, descripción y coordenadas son campos obligatorios." },
        { status: 400 }
      );
    }

    // Validate that there is at least one item
    if (!items || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        { error: "Debes agregar al menos un ítem al reporte." },
        { status: 400 }
      );
    }

    // Step 1: Insert the report using Raw SQL for PostGIS integration
    // We get a random UUID on the server, insert, and return the ID.
    const reportInsert = await prisma.$queryRawUnsafe<any[]>(
      `INSERT INTO reports (id, user_id, category, description, contact_phone, location, confidence, status, created_at)
       VALUES (gen_random_uuid(), $1::uuid, $2, $3, $4, ST_SetSRID(ST_MakePoint($5, $6), 4326), 'low', 'active', NOW())
       RETURNING id`,
      user.id,
      category,
      description,
      contactPhone || null,
      parseFloat(longitude),
      parseFloat(latitude)
    );

    if (!reportInsert || reportInsert.length === 0) {
      throw new Error("No se pudo crear el registro del reporte.");
    }

    const reportId = reportInsert[0].id;

    // Step 2: Insert items using standard Prisma
    const itemsData = items.map((item: any) => ({
      reportId,
      subcategoryId: parseInt(item.subcategoryId),
      specificDescription: item.specificDescription || "",
      requestedQuantity: parseInt(item.requestedQuantity) || 1,
      status: "active",
    }));

    await prisma.reportItem.createMany({
      data: itemsData,
    });

    // Step 3: Run the trigger action to recalculate confidence levels.
    // In our DB, we created a trigger that runs automatically on report insertion,
    // but we can also trigger a manual confidence calculation for safety.
    try {
      await prisma.$queryRawUnsafe(
        `SELECT public.update_reports_confidence_trigger() FROM reports WHERE id = $1::uuid`,
        reportId
      );
    } catch (triggerError) {
      console.warn("Trigger warning (non-fatal):", triggerError);
    }

    return NextResponse.json(
      {
        message: "Reporte creado exitosamente.",
        reportId,
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error("Error creating report:", error);
    return NextResponse.json(
      { error: "Ocurrió un error al intentar registrar el reporte." },
      { status: 500 }
    );
  }
}
