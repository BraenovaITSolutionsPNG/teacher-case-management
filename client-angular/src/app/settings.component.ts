import { Component, OnInit, signal } from "@angular/core";
import { JsonPipe } from "@angular/common";
import { TrpcService } from "./trpc.service";

@Component({
  selector: "app-settings",
  standalone: true,
  imports: [JsonPipe],
  template: `
    <main style="padding:2rem;font-family:system-ui,sans-serif;max-width:720px;margin:auto">
      <h1>Settings</h1>
      @if (loading()) { <p>Loading…</p> }
      @if (user()) { <pre style="background:#f3f4f6;padding:1rem;border-radius:8px">{{ user() | json }}</pre> }
    </main>
  `,
})
export class SettingsComponent implements OnInit {
  loading = signal(true);
  user = signal<any>(null);
  constructor(private trpc: TrpcService) {}
  async ngOnInit() {
    try { this.user.set(await (this.trpc.client as any).auth.me.query()); }
    finally { this.loading.set(false); }
  }
}
