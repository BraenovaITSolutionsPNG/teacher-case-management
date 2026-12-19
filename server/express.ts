import express, { type Express, type Request, type Response, type NextFunction } from "express";
import path from "node:path";
import { trpcRequestHandler } from "./trpcHandler";
import { authenticateRequest } from "./_core/requestAuth";
import { readStoredObject, redirectToSignedUrl } from "./_core/storageProxyHandlers";

const SECURITY_HEADERS: Record<string, string> = {
  "X-Frame-Options": "DENY",
  "X-Content-Type-Options": "nosniff",
  "X-XSS-Protection": "1; mode=block",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy":
    "camera=(), microphone=(), geolocation=(), payment=()",
};

export function createApp(staticDir?: string): Express {
  const app = express();

  for (const [key, value] of Object.entries(SECURITY_HEADERS)) {
    app.use((req: Request, res: Response, next: NextFunction) => {
      res.setHeader(key, value);
      next();
    });
  }

  // tRPC endpoint. The fetch adapter speaks the web Request/Response API, so
  // the Node request is converted first.
  const handleTrpc = async (req: Request, res: Response) => {
    const chunks: Buffer[] = [];
    for await (const chunk of req) {
      chunks.push(chunk as Buffer);
    }
    const raw = Buffer.concat(chunks).toString("utf8");
    const headers = new Headers();
    for (const [key, value] of Object.entries(req.headers)) {
      if (value === undefined) continue;
      if (Array.isArray(value)) {
        for (const item of value) headers.append(key, item);
      } else if (typeof value === "string") {
        headers.set(key, value);
      }
    }
    const request = new Request(`http://localhost${req.originalUrl}`, {
      method: req.method,
      headers,
      body: raw.length > 0 ? raw : undefined,
    });
    const response = await trpcRequestHandler(request);
    response.headers.forEach((value, key) => {
      if (key === "set-cookie") {
        res.append("set-cookie", value);
      } else {
        res.set(key, value);
      }
    });
    res.status(response.status);
    const buffer = Buffer.from(await response.arrayBuffer());
    res.send(buffer);
  };
  app.use("/api/trpc", handleTrpc);

  // File storage: /files/{key} is session-guarded and serves (or redirects to
  // a presigned URL for) a stored object.
  app.use("/files", async (req: Request, res: Response, next: NextFunction) => {
    const segments = req.path.split("/").filter(Boolean);
    const key = segments.join("/");
    if (req.method !== "GET") {
      next();
      return;
    }
    if (!key) {
      res.status(400).send("Missing storage key");
      return;
    }
    try {
      const user = await authenticateRequest({
        headers: {
          cookie: (req.headers.cookie as string | undefined) ?? "",
        },
      });
      if (!user) {
        res.status(404).send("Not found");
        return;
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (/^The platform cannot reach its database/.test(message)) {
        console.error("[Files] storage request could not be authorised:", message);
        res.status(500).send("Server error");
        return;
      }
      console.error("[Files] storage request failed:", message);
      res.status(404).send("Not found");
      return;
    }
    try {
      const object = await readStoredObject(key);
      if (object) {
        res.setHeader("Content-Type", "application/octet-stream");
        res.send(object);
        return;
      }
      res.status(404).send("Not found");
    } catch (error) {
      console.error("[Files] storage read failed:", String(error));
      res.status(500).send("Server error");
    }
  });

  if (staticDir) {
    const staticDirPath = path.resolve(staticDir);
    app.use(express.static(staticDirPath));
    app.use((req: Request, res: Response, next: NextFunction) => {
      if (req.method !== "GET" || req.path.startsWith("/api/")) {
        next();
        return;
      }
      res.sendFile(path.join(staticDirPath, "index.html"));
    });
  }

  return app;
}
