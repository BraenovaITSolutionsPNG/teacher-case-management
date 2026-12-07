import { Component, OnInit, signal } from "@angular/core";
import { RouterLink } from "@angular/router";
import { TrpcService } from "./trpc.service";

@Component({
  selector: "app-home",
  standalone: true,
  imports: [RouterLink],
  styles: [`
    .wrap { max-width:1180px; margin:2rem auto; padding:0 1rem; font-family:system-ui,sans-serif; }
    h1 { margin:0 0 .25rem; }
    .sub { color:#6b7280; margin-bottom:1.5rem; }
    .grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(160px,1fr)); gap:1rem; }
    .card { background:#fff; border:1px solid #e5e7eb; border-radius:12px; padding:1rem; }
    .num { font-size:2rem; font-weight:700; }
    .label { font-size:.85rem; color:#6b7280; }
    .section { margin-top:2rem; }
    .section h2 { font-size:1.1rem; margin-bottom:.75rem; }
    table { width:100%; border-collapse:collapse; background:#fff; border:1px solid #e5e7eb; border-radius:12px; overflow:hidden; }
    th,td { text-align:left; padding:.6rem .75rem; border-bottom:1px solid #e5e7eb; font-size:.9rem; }
    th { background:#f3f4f6; color:#6b7280; font-size:.8rem; text-transform:uppercase; }
    .nav { display:flex; gap:1rem; flex-wrap:wrap; margin-top:1.5rem; }
    .nav a { color:#2563eb; text-decoration:none; }
    .err { color:#dc2626; }
  `],
  template: `
    <div class="wrap">
      <h1>Overview</h1>
      <p class="sub">Matters on your desk and what is falling due.</p>
      @if (loading()) { <p>Loading…</p> }
      @if (error()) { <p class="err">{{ error() }}</p> }
      @if (data()) {
        <div class="grid">
          <div class="card"><div class="label">Total cases</div><div class="num">{{ data().total }}</div></div>
          <div class="card"><div class="label">Active</div><div class="num">{{ data().active }}</div></div>
          <div class="card"><div class="label">Overdue</div><div class="num" style="color:#dc2626">{{ data().overdue }}</div></div>
          <div class="card"><div class="label">Due this week</div><div class="num">{{ data().dueSoon }}</div></div>
        </div>

        <div class="section">
          <h2>Status counts</h2>
          <table>
            <thead><tr><th>Status</th><th>Count</th></tr></thead>
            <tbody>
              @for (e of statusEntries(); track e[0]) {
                <tr><td>{{ e[0] }}</td><td>{{ e[1] }}</td></tr>
              }
            </tbody>
          </table>
        </div>

        <div class="section">
          <h2>Matter types</h2>
          <table>
            <thead><tr><th>Matter type</th><th>Count</th></tr></thead>
            <tbody>
              @for (e of matterEntries(); track e[0]) {
                <tr><td>{{ e[0] }}</td><td>{{ e[1] }}</td></tr>
              }
            </tbody>
          </table>
        </div>

        <div class="section">
          <h2>Overdue by province</h2>
          <table>
            <thead><tr><th>Province</th><th>Count</th><th>Longest overdue (days)</th></tr></thead>
            <tbody>
              @for (e of overdueEntries(); track e[0]) {
                <tr><td>{{ e[0] }}</td><td>{{ e[1].count }}</td><td>{{ e[1].longest }}</td></tr>
              }
            </tbody>
          </table>
        </div>

        <nav class="nav">
          <a routerLink="/cases">Case register</a>
          <a routerLink="/new-case">New case</a>
          <a routerLink="/reports">Reports</a>
          <a routerLink="/admin">Admin</a>
          <a routerLink="/settings">Settings</a>
          <a routerLink="/guide">Guide</a>
        </nav>
      }
    </div>
  `,
})
export class HomeComponent implements OnInit {
  loading = signal(true);
  error = signal<string | null>(null);
  data = signal<any>(null);
  statusEntries = signal<[string, number][]>([]);
  matterEntries = signal<[string, number][]>([]);
  overdueEntries = signal<[string, any][]>([]);

  constructor(private trpc: TrpcService) {}

  async ngOnInit() {
    try {
      const d: any = await (this.trpc.client as any).caseManagement.dashboard.query();
      const all = d?.allCases ?? [];
      const overdue = all.filter((c: any) => c.dueDate && new Date(c.dueDate) < new Date() && !["RES", "CLS"].includes(c.status));
      const dueSoon = all.filter((c: any) => {
        if (!c.dueDate || ["RES", "CLS"].includes(c.status)) return false;
        const diff = new Date(c.dueDate).getTime() - Date.now();
        return diff >= 0 && diff <= 7 * 24 * 60 * 60 * 1000;
      });
      this.data.set({
        total: all.length,
        active: all.filter((c: any) => !["RES", "CLS"].includes(c.status)).length,
        overdue: overdue.length,
        dueSoon: dueSoon.length,
      });
      this.statusEntries.set(Object.entries(d?.statusCounts ?? {}) as [string, number][]);
      this.matterEntries.set(Object.entries(d?.matterCounts ?? {}) as [string, number][]);
      this.overdueEntries.set(Object.entries(d?.overdueByProvince ?? {}) as [string, any][]);
    } catch (e: any) {
      this.error.set(e?.message ?? "Failed to load dashboard");
    } finally {
      this.loading.set(false);
    }
  }
}
