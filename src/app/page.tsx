import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import DashboardView from "./DashboardView";

export const dynamic = "force-dynamic";

export default async function Home() {
  let dbConnected = false;
  let errorMsg = "";
  let reports: any[] = [];
  let stats = {
    users: 0,
    subcategories: 0,
    reports: 0,
    reportItems: 0,
  };
  let postgisVersion = "Not Installed / Error";
  let pingTimeMs = 0;
  
  // Get currently logged-in user from custom session cookie
  const user = await getSessionUser();

  try {
    const startTime = Date.now();
    
    // 1. Fetch active reports with GPS coordinates using raw SQL
    reports = await prisma.$queryRawUnsafe<any[]>(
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

    pingTimeMs = Date.now() - startTime;
    dbConnected = true;

    // 2. Fetch all items for active reports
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

    // 3. Attach items to reports
    reports = reports.map((report) => ({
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

    // 4. Fetch metrics stats
    stats.users = await prisma.user.count();
    stats.subcategories = await prisma.subcategory.count();
    stats.reports = reports.length;
    stats.reportItems = await prisma.reportItem.count({
      where: {
        report: { status: "active" },
      },
    });

    // 5. Check PostGIS version
    const postgisCheck = await prisma.$queryRawUnsafe<any[]>(
      "SELECT PostGIS_Lib_Version() as version"
    );
    if (postgisCheck && postgisCheck.length > 0) {
      postgisVersion = postgisCheck[0].version;
    }
  } catch (error: any) {
    dbConnected = false;
    errorMsg = error.message || String(error);
    console.error("Database connection error on Home:", error);
  }

  return (
    <DashboardView
      initialReports={reports}
      user={user}
      dbConnected={dbConnected}
      pingTimeMs={pingTimeMs}
      postgisVersion={postgisVersion}
      stats={stats}
    />
  );
}
