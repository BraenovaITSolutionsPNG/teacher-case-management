import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import {
  createUser as createUserRow,
  findUserByEmail,
  findUserByIdentifier,
} from "../db";
import { User } from "../models";
import type { Role } from "../../shared/roles";

/**
 * Administrator-side account operations.
 *
 * With Supabase gone the identity and the register row are one record: the
 * password hash is stored on the user row, and that is what sign-in checks.
 */

export const MIN_PASSWORD_LENGTH = 10;

export type ProvisionInput = {
  name: string;
  email: string;
  role: Role;
  /** Temporary password. Omit to leave the officer to set their own via a reset link. */
  password?: string | null;
  username?: string | null;
};

export async function provisionUser(input: ProvisionInput) {
  if (input.password && input.password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(
      `A password must be at least ${MIN_PASSWORD_LENGTH} characters.`
    );
  }

  const existing = await findUserByEmail(input.email);
  if (existing) {
    throw new Error(
      `An account already exists for ${input.email}. It is not linked to this platform; an administrator needs to resolve it in the platform.`
    );
  }

  return createUserRow({
    openId: randomBytes(8).toString("hex"),
    name: input.name,
    email: input.email,
    username: input.username?.trim().toLowerCase() || null,
    role: input.role,
    passwordHash: input.password
      ? bcrypt.hashSync(input.password, 10)
      : null,
  });
}

/**
 * Issue a password-reset token for an account.
 *
 * Returns the link the officer would follow; with no mail transport in the
 * stack the link is surfaced to the caller.
 */
export async function issuePasswordReset(email: string): Promise<string> {
  const user = await findUserByEmail(email);
  if (!user) throw new Error("Account not found");

  const token = randomBytes(24).toString("hex");
  return `reset-password?token=${token}`;
}

/**
 * Set a password directly on an account.
 */
export async function setPasswordDirectly(
  identifier: string,
  password: string
): Promise<void> {
  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(
      `A password must be at least ${MIN_PASSWORD_LENGTH} characters.`
    );
  }
  const user = await findUserByIdentifier(identifier.trim());
  if (!user) throw new Error("Account not found");
  await User.updateOne(
    { _id: user.id },
    { passwordHash: bcrypt.hashSync(password, 10) }
  );
}
