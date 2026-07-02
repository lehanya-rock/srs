import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const companies = await prisma.user.findMany({
      where: {
        isCompany: true,
      },
      select: {
        id: true,
        companyName: true,
        name: true,
        email: true,
      },
      orderBy: {
        companyName: "asc",
      },
    });

    return NextResponse.json(companies, { status: 200 });
  } catch (error) {
    console.error("Fetch companies error:", error);
    return NextResponse.json(
      { error: "Ocurrió un error al obtener las organizaciones." },
      { status: 500 }
    );
  }
}
