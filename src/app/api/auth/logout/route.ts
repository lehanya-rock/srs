import { NextResponse } from "next/server";
import { deleteSession } from "@/lib/auth";

export async function POST() {
  try {
    await deleteSession();
    return NextResponse.json(
      { message: "Sesión cerrada con éxito." },
      { status: 200 }
    );
  } catch (error) {
    console.error("Logout error:", error);
    return NextResponse.json(
      { error: "Ocurrió un error al procesar el cierre de sesión." },
      { status: 500 }
    );
  }
}
