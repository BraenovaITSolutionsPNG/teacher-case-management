import { Component, OnInit, signal } from "@angular/core";
import { RouterLink } from "@angular/router";
import { TrpcService } from "./trpc.service";

@Component({
  selector: "app-home",
  standalone: true,
  imports: [RouterLink],
  styles: [`
    .wrap { max-width:1240px; margin:0 auto; padding:1.5rem; font-family:system-ui,sans-serif; }
    .hero { background:linear-gradient(135deg,#0f172a,#1e3a8a 50%,#2563eb); color:#fff; border-radius:20px; padding:2rem; display:flex; justify-content:space-between; align-items:center; gap:1rem; box-shadow:0 20px 40px rgba(15,23,42,.25); }
    .hero h1 { margin:0; font-size:2rem; }
    .hero p { margin:.5rem 0 0; opacity:.85; }
    .kpis { display:grid; grid-template-columns:repeat(auto-fit,minmax(180px,1fr)); gap:1rem; margin-top:1.5rem; }
    .kpi { background:#fff; border-radius:16px; padding:1.25rem; box-shadow:0 8px 24px rgba(15,23,42,.06); border:1px solid #e5e7eb; position:relative; overflow:hidden; }
    .kpi::after { content:""; position:absolute; top:0; left:0; right:0; height:4px; background:var(--accent,#2563eb); }
    .kpi .v { font-size:2.2rem; font-weight:800; margin-top:.25rem; }
    .kpi .l { font-size:.85rem; color:#6b7280; text-transform:uppercase; letter-spacing:.04em; }
    .grid2 { display:grid; grid-template-columns:1fr 1fr; gap:1.5rem; margin-top:1.5rem; }
    @media (max-width:900px){ .grid2{grid-template-columns:1fr;} }
    .panel { background:#fff; border:1px solid #e5e7eb; border-radius:16px; padding:1.25rem; box-shadow:0 8px 24px rgba(15,23,42,.05); }
    .panel h2 { margin:0 0 1rem; font-size:1.05rem; }
    .barrow { display:flex; align-items:center; gap:.75rem; margin-bottom:.5rem; }
    .barrow .name { width:140px; font-size:.85rem; color:#374151; }
    .bar { flex:1; height:10px; background:#e5e7eb; border-radius:999px; overflow:hidden; }
    .bar > div { height:100%; background:linear-gradient(90deg,#2563eb,#60a5fa); border-radius:999px; }
    .barrow .val { width:40px; text-align:right; font-weight:600; font-size:.85rem; }
    .prov { display:flex; justify-content:space-between; padding:.5rem 0; border-bottom:1px solid #f1f5f9; font-size:.9rem; }
    .prov:last-child { border-bottom:none; }
    .prov .n { color:#dc2626; font-weight:600; }
    .nav { display:flex; gap:.75rem; flex-wrap:wrap; margin-top:1.5rem; }
    .nav a { background:#fff; border:1px solid #e5e7eb; padding:.5rem .9rem; border-radius:999px; color:#1e293b; text-decoration:none; font-size:.9rem; }
    .nav a:hover { background:#2563eb; color:#fff; border-color:#2563eb; }
    .err { color:#dc2626; }
  `],
  template: `
    <div class="wrap">
      <div class="hero">
        <div>
          <h1>Overview</h1>
          <p>Matters on your desk and what is falling due.</p>
        </div>
        <div style="font-size:3rem;opacity:.15">📋</div>
      </div>

      @if (loading()) { <p style="margin-top:2rem">Loading…</p> }
      @if (error()) { <p class="err" style="margin-top:2rem">{{ error() }}</p> }

      @if (data()) {
        <div class="kpis">
          <div class="kpi" style="--accent:#2563eb">
            <div class="l">Total cases</div><div class="v">{{ data().total }}</div>
          </div>
          <div class="kpi" style="--accent:#16a34a">
            <div class="l">Active</div><div class="v">{{ data().active }}</div>
          </div>
          <div class="kpi" style="--accent:#dc2626">
            <div class="l">Overdue</div><div class="v">{{ data().overdue }}</div>
          </div>
          <div class="kpi" style="--accent:#d97706">
            <div class="l">Due this week</div><div class="v">{{ data().dueSoon }}</div>
          </div>
        </div>

        <div class="grid2">
          <div class="panel">
            <h2>Status distribution</h2>
            @for (e of statusEntries(); track e[0]) {
              <div class="barrow">
                <div class="name">{{ e[0] }}</div>
                <div class="bar"><div [style.width.%]="pct(e[1], maxStatus())"></div></div>
                <div class="val">{{ e[1] }}</div>
              </div>
            }
            @if (!statusEntries().length) { <p style="color:#9ca3af">No data</p> }
          </div>
          <div class="panel">
            <h2>Matter types</h2>
            @for (e of matterEntries(); track e[0]) {
              <div class="barrow">
                <div class="name">{{ e[0] }}</div>
                <div class="bar"><div [style.width.%]="pct(e[1], maxMatter())" style="background:linear-gradient(90deg,#059669,#34d399)"></div></div>
                <div class="val">{{ e[1] }}</div>
              </div>
            }
            @if (!matterEntries().length) { <p style="color:#9ca3af">No data</p> }
          </div>
        </div>

        <div class="panel" style="margin-top:1.5rem">
          <h2>Cases per month</h2>
          @for (e of monthlyEntries(); track e[0]) {
            <div class="barrow">
              <div class="name">{{ e[0] }}</div>
              <div class="bar"><div [style.width.%]="100" style="background:linear-gradient(90deg,#7c3aed,#a78bfa)"></div></div>
              <div class="val">{{ e[1] }}</div>
            </div>
          }
        </div>

        <div class="panel" style="margin-top:1.5rem">
          <h2>Overdue by province</h2>
          @for (e of overdueEntries(); track e[0]) {
            <div class="prov"><span>{{ e[0] }}</span><span class="n">{{ e[1].count }} ({{ e[1].longest }}d)</span></div>
          }
          @if (!overdueEntries().length) { <p style="color:#9ca3af">No overdue matters</p> }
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
  maxStatus = signal(1);
  maxMatter = signal(1);
  monthlyEntries = signal<[string, number][]>([]);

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
      this.data.set({ total: all.length, active: all.filter((c: any) => !["RES", "CLS"].includes(c.status)).length, overdue: overdue.length, dueSoon: dueSoon.length });
      const se = Object.entries(d?.statusCounts ?? {}) as [string, number][];
      const me = Object.entries(d?.matterCounts ?? {}) as [string, number][];
      this.statusEntries.set(se);
      this.matterEntries.set(me);
      const monthly: Record<string, number> = {};
      for (const c of all) {
        const d = c?.dateReceived ? new Date(c.dateReceived) : null;
        if (!d) continue;
        const key = d.getUTCFullYear() + "-" + String(d.getUTCMonth() + 1).padStart(2, "0");
        monthly[key] = (monthly[key] ?? 0) + 1;
      }
      this.monthlyEntries.set(Object.entries(monthly).sort());
      this.overdueEntries.set(Object.entries(d?.overdueByProvince ?? {}) as [string, any][]);
      this.maxStatus.set(Math.max(1, ...se.map(e => e[1])));
      this.maxMatter.set(Math.max(1, ...me.map(e => e[1])));
    } catch (e: any) {
      this.error.set(e?.message ?? "Failed to load dashboard");
    } finally {
      this.loading.set(false);
    }
  }

  pct(v: number, max: number) { return max ? (v / max) * 100 : 0; }
}
