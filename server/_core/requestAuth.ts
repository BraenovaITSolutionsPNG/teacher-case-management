import { COOKIE_NAME } from "@shared/const";
import type { Role } from "@shared/roles";
import { Session } from "../models";
import { getUserById, touchLastSignedIn } from "../db";

/**
 * The identity `auth.me` returns-the signed-in officer, or nobody.
 *
 * The session is an opaque token minted at sign-in and stored in MongoDB.
 * The cookie carries the token; lookup resolves it to the account.
 */

export type AuthenticatedUser = {
  id: string;
  openId: string;
  name: string | null;
  email: string | null;
  loginMethod: string;
  username: string | null;
  authUserId: string | null;
  role: Role;
  avatarKey: string | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  lastSignedIn: Date;
  sessionId: string | null;
};

const LAST_SIGNED_IN_RESOLUTION_MS = 5 * 60 * 1000;

export function sessionTokenFromRequest(
  req: { headers: Record<string, string | string[] | undefined> }
): string | null {
  return cookieToken(req);
}

function cookieToken(req: { headers: Record<string, string | string[] | undefined> }): string | null {
  const cookieHeader = req.headers.cookie;
  if (!cookieHeader) return null;
  for (const part of String(cookieHeader).split(";")) {
    const [name, ...rest] = part.trim().split("=");
    if (name === COOKIE_NAME) return rest.join("=");
  }
  return null;
}

export async function authenticateRequest(
  req: { headers: Record<string, string | string[] | undefined> }
): Promise<AuthenticatedUser | null> {
  const token = cookieToken(req);
  if (!token) return null;

  const session = (await Session.findOne({ token }).lean()) as unknown as {
    token: string;
    userId: string | number;
    expiresAt?: Date;
  } | null;
  if (!session || !session.expiresAt || new Date(session.expiresAt).getTime() < Date.now()) return null;

  const user = await getUserById(String(session.userId));
  if (!user) {
    throw new Error(
      "This account has not been set up for the case management platform. Contact an administrator."
    );
  }
  if (!user.isActive) {
    throw new Error(
      "This account has been deactivated. Contact an administrator."
    );
  }

  const lastSignedIn = user.lastSignedIn;
  const stale =
    !lastSignedIn || Date.now() - lastSignedIn.getTime() >= LAST_SIGNED_IN_RESOLUTION_MS;
  if (stale) {
    await touchLastSignedIn(user.id, new Date());
  }

  return { ...user, sessionId: session.token };
}
