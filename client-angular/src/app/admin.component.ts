import { Component, OnInit, signal } from "@angular/core";
import { TrpcService } from "./trpc.service";

@Component({
  selector: "app-admin",
  standalone: true,
  template: `
    <main style="padding:2rem;font-family:system-ui,sans-serif;max-width:960px;margin:auto">
      <h1>Admin</h1>
      @if (loading()) { <p>Loading…</p> }
      @if (error()) { <p style="color:#dc2626">{{ error() }}</p> }
      @if (users().length) {
        <ul style="margin-top:1rem">
          @for (u of users(); track u.id) { <li>{{ u.name }} — {{ u.email }} ({{ u.role }})</li> }
        </ul>
      }
    </main>
  `,
})
export class AdminComponent implements OnInit {
  loading = signal(true);
  error = signal<string | null>(null);
  users = signal<any[]>([]);
  constructor(private trpc: TrpcService) {}
  async ngOnInit() {
    try { this.users.set(await (this.trpc.client as any).admin.users.list.query()); }
    catch (e: any) { this.error.set(e?.message ?? "Failed to load users"); }
    finally { this.loading.set(false); }
  }
}
