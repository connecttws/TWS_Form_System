import bcrypt from "bcryptjs";
import { jwtVerify, SignJWT } from "jose";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { assertRole, getDashboardPathForRole, TenantAuthorizationError } from "@/lib/tenant-scope";
import type { SessionPayload, UserRole } from "@/types/tenant";

const DEFAULT_COOKIE_NAME = "tws_forms_session";
const DEV_FALLBACK_SECRET = "dev-super-secret-change-in-production-min-32-chars";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

export function getSessionCookieName(): string {
  return process.env.SESSION_COOKIE_NAME?.trim() || DEFAULT_COOKIE_NAME;
}

export function getJwtSecret(): Uint8Array {
  const configured = process.env.JWT_SECRET?.trim();
  if (process.env.NODE_ENV === "production") {
    if (!configured || configured.length < 32 || configured === DEV_FALLBACK_SECRET) {
      throw new Error(
        "JWT_SECRET must be configured with at least 32 non-default characters in production."
      );
    }
  }
  const secret = configured || DEV_FALLBACK_SECRET;
  return new TextEncoder().encode(secret);
}

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, 12);
}

export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

export async function signSessionToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({
    email: payload.email,
    name: payload.name,
    role: payload.role,
    agencyId: payload.agencyId,
    accountId: payload.accountId,
    impersonatedBy: payload.impersonatedBy,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.userId)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(getJwtSecret());
}

export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret(), {
      algorithms: ["HS256"],
    });

    if (typeof payload.sub !== "string" || typeof payload.role !== "string") {
      return null;
    }

    return {
      userId: payload.sub,
      email: typeof payload.email === "string" ? payload.email : "",
      name: typeof payload.name === "string" ? payload.name : "",
      role: payload.role as UserRole,
      agencyId: typeof payload.agencyId === "string" ? payload.agencyId : null,
      accountId: typeof payload.accountId === "string" ? payload.accountId : null,
      impersonatedBy: typeof payload.impersonatedBy === "string" ? payload.impersonatedBy : null,
    };
  } catch {
    return null;
  }
}

/**
 * Verifies against the database that the session's user, agency, and customer account remain ACTIVE.
 */
export async function isSessionActorActive(session: SessionPayload): Promise<boolean> {
  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: {
      isActive: true,
      agency: { select: { status: true } },
      account: { select: { status: true } },
    },
  });

  if (!user || !user.isActive) return false;
  if (user.agency && user.agency.status !== "ACTIVE") return false;
  if (user.account && user.account.status !== "ACTIVE") return false;
  return true;
}

export async function getCurrentSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(getSessionCookieName())?.value;
  if (!token) return null;
  return verifySessionToken(token);
}

export async function setSessionCookie(payload: SessionPayload): Promise<void> {
  const token = await signSessionToken(payload);
  const cookieStore = await cookies();
  cookieStore.set(getSessionCookieName(), token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(getSessionCookieName());
}

/**
 * Server Component / Route Guard helper.
 * Redirects unauthenticated or suspended users to /login and wrong-role users to their own dashboard.
 */
export async function requirePageSession(allowedRoles?: UserRole[]): Promise<SessionPayload> {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/login");
  }

  const active = await isSessionActorActive(session);
  if (!active) {
    redirect("/login");
  }

  if (allowedRoles) {
    try {
      assertRole(session, allowedRoles);
    } catch {
      redirect(getDashboardPathForRole(session.role));
    }
  }

  return session;
}

export { TenantAuthorizationError };
