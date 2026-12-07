import { Component, OnInit, signal } from "@angular/core";
import { RouterLink } from "@angular/router";
import { TrpcService } from "./trpc.service";

@Component({
  selector: "app-home",
  standalone: true,
  imports: [RouterLink],
  template: `
    <main style="padding:2rem;font-family:system-ui,sans-serif;max-width:960px;margin:auto">
      <h1>Overview</h1>
      @if (loading()) { <p>Loading…</p> }
      @if (error()) { <p style="color:#dc2626">{{ error() }}</p> }
      @if (data()) {
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:1rem;margin-top:1.5rem">
          <div style="background:#fff;border:1px solid #e5e7eb;border-radius:12px;padding:1rem">
            <div style="font-size:.85rem;color:#6b7280">Total cases</div>
            <div style="font-size:2rem;font-weight:700">{{ data().total }}</div>
          </div>
          <div style="background:#fff;border:1px solid #e5e7eb;border-radius:12px;padding:1rem">
            <div style="font-size:.85rem;color:#6b7280">Active</div>
            <div style="font-size:2rem;font-weight:700">{{ data().active }}</div>
          </div>
          <div style="background:#fff;border:1px solid #e5e7eb;border-radius:12px;padding:1rem">
            <div style="font-size:.85rem;color:#6b7280">Overdue</div>
            <div style="font-size:2rem;font-weight:700;color:#dc2626">{{ data().overdue }}</div>
          </div>
        </div>
      <nav style="margin-top:1rem;display:flex;gap:1rem;flex-wrap:wrap">
        <a routerLink="/cases" style="color:#2563eb">Cases</a>
        <a routerLink="/new-case" style="color:#2563eb">New case</a>
        <a routerLink="/reports" style="color:#2563eb">Reports</a>
        <a routerLink="/admin" style="color:#2563eb">Admin</a>
        <a routerLink="/settings" style="color:#2563eb">Settings</a>
        <a routerLink="/guide" style="color:#2563eb">Guide</a>
      </nav>
      }
    </main>
  `,
})
export class HomeComponent implements OnInit {
  loading = signal(true);
  error = signal<string | null>(null);
  data = signal<any>({ total: 0, active: 0, overdue: 0 });

  constructor(private trpc: TrpcService) {}

  async ngOnInit() {
    try {
      const d: any = await (this.trpc.client as any).caseManagement.dashboard.query();
      const all = d?.allCases ?? [];
      this.data.set({
        total: all.length,
        active: all.filter((c: any) => !["RES", "CLS"].includes(c.status)).length,
        overdue: all.filter((c: any) => c.dueDate && new Date(c.dueDate) < new Date() && !["RES", "CLS"].includes(c.status)).length,
      });
    } catch (e: any) {
      this.error.set(e?.message ?? "Failed to load dashboard");
    } finally {
      this.loading.set(false);
    }
  }
}