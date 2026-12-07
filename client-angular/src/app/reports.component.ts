import { Component, OnInit, signal } from "@angular/core";
import { JsonPipe } from "@angular/common";
import { TrpcService } from "./trpc.service";

@Component({
  selector: "app-reports",
  standalone: true,
  imports: [JsonPipe],
  template: `
    <main style="padding:2rem;font-family:system-ui,sans-serif;max-width:960px;margin:auto">
      <h1>Reports</h1>
      @if (loading()) { <p>Loading…</p> }
      @if (error()) { <p style="color:#dc2626">{{ error() }}</p> }
      @if (data()) { <pre style="background:#f3f4f6;padding:1rem;border-radius:8px;overflow:auto">{{ data() | json }}</pre> }
    </main>
  `,
})
export class ReportsComponent implements OnInit {
  loading = signal(true);
  error = signal<string | null>(null);
  data = signal<any>(null);
  constructor(private trpc: TrpcService) {}
  async ngOnInit() {
    try { this.data.set(await (this.trpc.client as any).reports.weeklyBrief.query()); }
    catch (e: any) { this.error.set(e?.message ?? "Failed to load reports"); }
    finally { this.loading.set(false); }
  }
}
