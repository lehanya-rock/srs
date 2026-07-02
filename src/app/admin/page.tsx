import React from "react";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import AdminDashboardView from "./AdminDashboardView";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const currentUser = await getSessionUser();

  // Route security: restrict access to authenticated ADMIN role only
  if (!currentUser) {
    redirect("/login");
  }

  if (currentUser.role !== "ADMIN") {
    redirect("/");
  }

  // Query all users
  const users = await prisma.user.findMany({
    orderBy: { createdAt: "desc" },
  });

  const formattedUsers = users.map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    validatedPhone: u.validatedPhone,
    isCompany: u.isCompany,
    companyName: u.companyName,
    taxId: u.taxId,
    role: u.role,
    approved: u.approved,
    createdAt: u.createdAt.toISOString(),
  }));

  // Fetch all reports (active and archived) with coordinates using raw SQL to bypass Prisma Unsupported Point type
  const reports = await prisma.$queryRawUnsafe<any[]>(
    `SELECT r.id, r.user_id as "userId", r.category, r.description, r.contact_phone as "contactPhone",
            r.confidence, r.status, r.created_at as "createdAt",
            ST_X(r.location::geometry) as longitude,
            ST_Y(r.location::geometry) as latitude,
            u.name as "userName", u.company_name as "companyName", u.is_company as "isCompany"
     FROM reports r
     LEFT JOIN users u ON r.user_id = u.id
     ORDER BY r.created_at DESC`
  );

  // Fetch items for all reports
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
      },
    });
  }

  // Attach items to reports and format
  const formattedReports = reports.map((report) => ({
    id: report.id,
    userId: report.userId,
    category: report.category,
    description: report.description,
    contactPhone: report.contactPhone,
    confidence: report.confidence,
    status: report.status,
    createdAt: new Date(report.createdAt).toISOString(),
    longitude: Number(report.longitude),
    latitude: Number(report.latitude),
    userName: report.userName,
    companyName: report.companyName,
    items: items
      .filter((item) => item.reportId === report.id)
      .map((item) => ({
        id: item.id,
        subcategoryName: item.subcategory.subcategoryName,
        requestedQuantity: item.requestedQuantity,
        status: item.status,
      })),
  }));

  // Compute metrics stats
  const totalUsers = users.length;
  const totalReports = reports.length;
  const activeItems = items.filter((item) => item.status === "active").length;
  const pnbRegistered = users.filter((u) => u.isCompany).length;

  return (
    <AdminDashboardView
      initialUsers={formattedUsers}
      initialReports={formattedReports}
      currentUser={{
        id: currentUser.id,
        name: currentUser.name,
        email: currentUser.email,
        role: currentUser.role,
      }}
      stats={{
        totalUsers,
        totalReports,
        activeItems,
        pnbRegistered,
      }}
    />
  );
}
