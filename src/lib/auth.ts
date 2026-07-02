import { scryptSync, randomBytes, timingSafeEqual } from "crypto";
import { prisma } from "./prisma";
import { cookies } from "next/headers";

// Hashing algorithms
export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hashedPassword = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hashedPassword}`;
}

export function verifyPassword(password: string, storedValue: string): boolean {
  if (!storedValue || !storedValue.includes(":")) return false;
  const [salt, key] = storedValue.split(":");
  const hashedPassword = scryptSync(password, salt, 64).toString("hex");
  
  const keyBuf = Buffer.from(key, "hex");
  const hashBuf = Buffer.from(hashedPassword, "hex");
  
  if (keyBuf.length !== hashBuf.length) return false;
  return timingSafeEqual(keyBuf, hashBuf);
}

// Session management
export async function createSession(userId: string) {
  const sessionToken = randomBytes(32).toString("hex");
  const expires = new Date();
  expires.setDate(expires.getDate() + 30); // 30 days

  const session = await prisma.session.create({
    data: {
      sessionToken,
      userId,
      expires,
    },
  });

  const cookieStore = await cookies();
  cookieStore.set("session-token", sessionToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    expires,
    path: "/",
    sameSite: "lax",
  });

  return session;
}

export async function getSessionUser() {
  try {
    const cookieStore = await cookies();
    const sessionToken = cookieStore.get("session-token")?.value;
    if (!sessionToken) return null;

    const session = await prisma.session.findUnique({
      where: { sessionToken },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            validatedPhone: true,
            isCompany: true,
            companyName: true,
            taxId: true,
            parentId: true,
            role: true,
            approved: true,
            createdAt: true,
          },
        },
      },
    });

    if (!session) return null;

    // Check if session has expired
    if (new Date() > session.expires) {
      // Clean up expired session
      await prisma.session.delete({ where: { id: session.id } });
      return null;
    }

    return session.user;
  } catch (error) {
    console.error("Error retrieving session user:", error);
    return null;
  }
}

export async function deleteSession() {
  try {
    const cookieStore = await cookies();
    const sessionToken = cookieStore.get("session-token")?.value;
    if (sessionToken) {
      await prisma.session.deleteMany({
        where: { sessionToken },
      });
    }
    cookieStore.delete("session-token");
  } catch (error) {
    console.error("Error deleting session:", error);
  }
}
