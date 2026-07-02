import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import NewReportForm from "./NewReportForm";

export const dynamic = "force-dynamic";

export default async function NewReportPage() {
  const user = await getSessionUser();
  if (!user) {
    redirect("/login");
  }

  // Load subcategories to build the items selector dynamically
  const subcategories = await prisma.subcategory.findMany({
    orderBy: [
      { parentCategory: "asc" },
      { subcategoryName: "asc" },
    ],
  });

  return <NewReportForm subcategories={subcategories} user={user} />;
}
