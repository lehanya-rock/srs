import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashPassword, createSession } from "@/lib/auth";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      name,
      email,
      password,
      validatedPhone,
      isCompany,
      companyName,
      taxId,
      parentId,
    } = body;

    // Validation
    if (!email || !password || !name) {
      return NextResponse.json(
        { error: "El nombre, correo y contraseña son obligatorios." },
        { status: 400 }
      );
    }

    if (isCompany && (!companyName || !taxId)) {
      return NextResponse.json(
        { error: "El nombre de la empresa y el RIF/Tax ID son obligatorios para empresas." },
        { status: 400 }
      );
    }

    // Check if email already exists
    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      return NextResponse.json(
        { error: "El correo electrónico ya está registrado." },
        { status: 400 }
      );
    }

    // Check if parent organization exists if parentId is provided
    if (parentId) {
      const parentUser = await prisma.user.findUnique({
        where: { id: parentId },
      });
      if (!parentUser) {
        return NextResponse.json(
          { error: "La organización padre especificada no existe." },
          { status: 400 }
        );
      }
      if (!parentUser.isCompany) {
        return NextResponse.json(
          { error: "El contacto padre debe ser una organización/empresa." },
          { status: 400 }
        );
      }
    }

    // Hash password and create user
    const passwordHash = hashPassword(password);

    // If this is the first registered user (or there are no ADMINs), make them ADMIN (Superadmin)
    const adminCount = await prisma.user.count({
      where: { role: "ADMIN" },
    });
    const assignedRole = adminCount === 0 ? "ADMIN" : "USER";

    const newUser = await prisma.user.create({
      data: {
        name,
        email,
        password: passwordHash,
        validatedPhone,
        isCompany: !!isCompany,
        companyName: isCompany ? companyName : null,
        taxId: isCompany ? taxId : null,
        parentId: parentId || null,
        role: assignedRole,
        approved: true,
      },
    });

    // Create session cookie automatically upon registration
    await createSession(newUser.id);

    return NextResponse.json(
      {
        message: "Usuario registrado con éxito.",
        user: {
          id: newUser.id,
          name: newUser.name,
          email: newUser.email,
          isCompany: newUser.isCompany,
        },
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error("Registration error:", error);
    return NextResponse.json(
      { error: "Ocurrió un error al procesar el registro." },
      { status: 500 }
    );
  }
}
