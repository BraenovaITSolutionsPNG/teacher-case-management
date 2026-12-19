import "dotenv/config";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { createApp } from "./express";
import "./routers";
import { findUserByEmail } from "./db";

async function ensureDevUser(
  email: string,
  name: string,
  username: string,
  role: "super_admin" | "staff",
  password: string
) {
  const existing = await findUserByEmail(email);
  if (existing) return;
  const { User } = await import("./models");
  await User.create({
    openId: `${email}-${Date.now()}`,
    name,
    email,
    loginMethod: "platform",
    username,
    authUserId: null,
    role,
    avatarKey: null,
    passwordHash: bcrypt.hashSync(password, 10),
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
  });
}

async function main() {
  let uri = process.env.MONGODB_URI;
  if (!uri && process.env.NODE_ENV !== "production") {
    const { MongoMemoryServer } = await import("mongodb-memory-server");
    const mongod = await MongoMemoryServer.create();
    uri = mongod.getUri("teacher_case_management");
    console.log(`[dev] Using in-memory MongoDB`);
  }

  if (uri) {
    await mongoose.connect(uri);
    if (process.env.NODE_ENV !== "production") {
      const password = "tsc@case2027";
      await ensureDevUser("admin@example.com", "Platform Administrator", "admin", "super_admin", password);
      await ensureDevUser("officer@example.com", "Example Officer", "officer", "staff", password);
    }
  } else {
    console.warn("[server] MONGODB_URI is not set; database features will not work.");
  }

  const port = Number(process.env.PORT) || 3000;
  const app = createApp("client/dist");
  app.listen(port, () => {
    console.log(`listening on http://localhost:${port}`);
  });
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
