import { Injectable, inject } from "@angular/core";
import { SupabaseService } from "./supabase.service";
import { createTRPCProxyClient, httpBatchLink } from "@trpc/client";
import superjson from "superjson";
export type AppRouter = any;

@Injectable({ providedIn: "root" })
export class TrpcService {
  private supabase = inject(SupabaseService);
  client = (() => {
    const supabase = this.supabase;
    return createTRPCProxyClient<AppRouter>({
      links: [
        httpBatchLink({
          url: window.location.hostname === "localhost"
            ? "http://localhost:3001/api/trpc"
            : "/api/trpc",
          transformer: superjson,
          async fetch(url, options) {
            const { data } = await supabase.client.auth.getSession();
            const token = data.session?.access_token;
            const headers = new Headers(options?.headers ?? {});
            if (token) headers.set("Authorization", `Bearer ${token}`);
            return fetch(url, { ...options, headers, credentials: "include" });
          },
        }),
      ],
    });
  })();
}