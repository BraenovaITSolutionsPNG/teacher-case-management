import "dotenv/config";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { appRouter } from "./routers";
import { createContextFromUser } from "./_core/context";
import { applyCookies, toTrpcRequest } from "./_core/http";
import { authenticateSupabaseRequest } from "./_core/supabaseSession";
import { readStoredObject } from "./_core/storageProxyHandlers";
import { storageGetSignedUrl } from "./storage";
import { ENV } from "./_core/env";
import { serializeCookie } from "./_core/cookies";
import { nodeHTTPRequestHandler } from "@trpc/server/adapters/node-http";
import path from "node:path";

const app = express();
app.use(cors({ origin: true, credentials: true }));
app.use(cookieParser());
app.use(express.json({ limit: "25mb" }));

// tRPC
app.use("/api/trpc", async (req, res) => {
  const captured: { context: any } = { context: null };
  const trpcReq = { protocol: req.protocol, headers: req.headers as any };
  // Use node handler
  await nodeHTTPRequestHandler({
    req: req as any,
    res: res as any,
    path: (req.originalUrl || req.url || "").replace(/^\/api\/trpc\/?/, "").split("?")[0],
    router: appRouter,
    createContext: async () => {
      let user: any = null;
      let refusal: string | null = null;
      try {
        user = await authenticateSupabaseRequest(req as any, res as any);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        refusal = /^(This account has not been set up|This account has been deactivated|The platform cannot reach its database)/.test(message) ? message : null;
        user = null;
      }
      const ctx = createContextFromUser(trpcReq, user);
      ctx.refusal = refusal;
      captured.context = ctx;
      return ctx;
    },
    onError({ error, path }: { error: any; path?: string }) {
      if (error.code === "INTERNAL_SERVER_ERROR") {
        console.error(`[trpc] ${path ?? "<no path>"} failed:`, error);
      }
    },
  });
  if (captured.context) {
    for (const mutation of captured.context.cookies ?? []) {
      res.append("Set-Cookie", serializeCookie(mutation.name, mutation.value, mutation.options));
    }
  }
});

// files
app.get("/files/*path", async (req, res) => {
  const key = (req.params as any).path ?? req.path.replace(/^\/files\//, "");
  if (!key) return res.status(400).send("Missing storage key");
  try {
    const user = await authenticateSupabaseRequest(req as any, res as any);
    if (!user) return res.status(404).send("Not found");
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (/^The platform cannot reach its database/.test(message)) {
      console.error("[Files] storage request could not be authorised:", message);
      return res.status(503).send("Service unavailable");
    }
    console.warn("[Files] refusing a stored object:", message);
    return res.status(403).send("Forbidden");
  }
  if (ENV.useLocalStorage) {
    const bytes = await readStoredObject(key);
    if (!bytes) return res.status(404).send("Not found");
    res.setHeader("content-type", contentTypeForKey(key));
    res.setHeader("x-content-type-options", "nosniff");
    return res.send(Buffer.from(bytes));
  }
  try {
    const url = await storageGetSignedUrl(key);
    return res.redirect(307, url);
  } catch (err) {
    console.error("[StorageProxy] failed:", err);
    return res.status(502).send("Storage proxy error");
  }
});

function contentTypeForKey(key: string): string {
  const extension = key.slice(key.lastIndexOf(".") + 1).toLowerCase();
  switch (extension) {
    case "png": return "image/png";
    case "jpg":
    case "jpeg": return "image/jpeg";
    case "webp": return "image/webp";
    case "pdf": return "application/pdf";
    case "txt": return "text/plain; charset=utf-8";
    default: return "application/octet-stream";
  }
}

// health
app.get("/health", (_req, res) => res.json({ ok: true }));

// Serve Angular client (SPA)
const clientDist = path.resolve(process.cwd(), "client-angular", "dist", "client-angular", "browser");
app.use(express.static(clientDist));
app.get("/*path", (req, res, next) => {
  if (req.path.startsWith("/api") || req.path.startsWith("/files")) return next();
  res.sendFile(path.join(clientDist, "index.html"));
});

const port = Number(process.env.PORT ?? 3001);
app.listen(port, () => console.log(`Express server listening on ${port}`));