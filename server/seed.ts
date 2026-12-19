/**
 * Seed the register with the accounts the application cannot create itself:
 * the first account (a platform super_admin) and one staff account with a
 * known password, so the sign-in form has something to accept.
 *
 * Run with the same MONGODB_URI as the deployment:
 *
 *   pnpm db:seed
 */
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { createUser, findUserByEmail, listUsers } from "./db";
import { User } from "./models";

const ADMIN_EMAIL = "admin@example.com";
const STAFF_EMAIL = "officer@example.com";
const PASSWORD = "tsc@case2027";

async function ensureUser(
  email: string,
  name: string,
  username: string,
  role: "super_admin" | "staff",
  password?: string
) {
  const existing = await findUserByEmail(email);
  if (existing) {
    if (password) {
      const bcrypt = await import("bcryptjs");
      await User.updateOne(
        { email },
        { passwordHash: bcrypt.hashSync(password, 10) }
      );
    }
    return;
  }

  return createUser({
    openId: `${email}-${Date.now()}`,
    name,
    email,
    username,
    role,
    passwordHash: password ? bcrypt.hashSync(password, 10) : null,
  });
}

async function main() {
  const uri = process.env.MONGODB_URI ?? "mongodb://localhost:27017/teacher_case_management";
  await mongoose.connect(uri);

  await ensureUser(ADMIN_EMAIL, "Platform Administrator", "admin", "super_admin", PASSWORD);
  await ensureUser(STAFF_EMAIL, "Example Officer", "officer", "staff", PASSWORD);

  const users = await listUsers();
  console.log(`Seeded ${users.length} account(s):`);
  for (const user of users) {
    console.log(
      `  ${user.email ?? user.username} (${user.role}) provisioned=${user.isProvisioned}`
    );
  }
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
