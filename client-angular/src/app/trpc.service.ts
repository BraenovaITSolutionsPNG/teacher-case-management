import { Injectable } from "@angular/core";
import { createTRPCProxyClient, httpBatchLink } from "@trpc/client";
import superjson from "superjson";
export type AppRouter = any;

@Injectable({ providedIn: "root" })
export class TrpcService {
  client = createTRPCProxyClient<AppRouter>({
    links: [
    httpBatchLink({
      url: window.location.hostname === "localhost"
        ? "http://localhost:3001/api/trpc"
        : "/api/trpc",
      transformer: superjson,
        fetch(url, options) {
          return fetch(url, { ...options, credentials: "include" });
        },
      }),
    ],
  });
}