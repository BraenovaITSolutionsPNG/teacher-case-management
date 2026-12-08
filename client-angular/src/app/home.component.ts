import { Component, OnInit, computed, signal } from "@angular/core";
import { DatePipe } from "@angular/common";
import { RouterLink } from "@angular/router";
import { TrpcService } from "./trpc.service";
import { STATUS_VALUES, STATUS_SHORT, isOverdue } from "@shared/statuses";
import { ROLE_LABELS, ROLE_TITLES, type Role } from "@shared/roles";
import { MATTER_CATEGORIES } from "@shared/delegation";

interface DonutSegment {
  label: string;
  count: number;
  percent: number;
  color: string;
  dashArray: string;
  dashOffset: number;
}

@Component({
  selector: "app-home",
  standalone: true,
  imports: [RouterLink, DatePipe],
  styles: [`
    .dash-grid-2 { display:grid; grid-template-columns:repeat(auto-fit,minmax(360px,1fr)); gap:1rem; margin-top:1rem; }
    .dash-grid-3 { display:grid; grid-template-columns:repeat(auto-fit,minmax(280px,1fr)); gap:1rem; margin-top:1rem; }
    .chart-title { margin:0 0 .25rem; font-size:1.05rem; font-weight:700; }
    .chart-sub { margin:0 0 1rem; font-size:.82rem; color:var(--muted); }
    .bar-row { display:grid; grid-template-columns:125px 1fr 44px; align-items:center; gap:.6rem; margin-bottom:.5rem; font-size:.84rem; text-decoration:none; color:inherit; }
    .bar-row:hover .bar-label { color:var(--primary); }
    .bar-track { height:10px; background:#f1f5f9; border-radius:999px; overflow:hidden; }
    .bar-fill { height:100%; border-radius:999px; transition:width .3s ease; }
    .month-cols { display:grid; grid-template-columns:repeat(6,1fr); gap:.65rem; align-items:end; height:170px; padding-top:1.25rem; border-bottom:1px solid var(--border); }
    .month-col { display:flex; flex-direction:column; align-items:center; height:100%; justify-content:flex-end; }
    .month-bars { display:flex; align-items:flex-end; gap:4px; height:130px; }
    .m-bar { width:16px; border-radius:4px 4px 0 0; position:relative; transition:height .3s ease; min-height:2px; }
    .m-bar-val { position:absolute; top:-16px; left:50%; transform:translateX(-50%); font-size:.7rem; font-weight:600; color:var(--muted); }
    .month-lbl { font-size:.78rem; color:var(--muted); margin-top:.4rem; font-weight:600; }
    .legend { display:flex; gap:1rem; font-size:.8rem; color:var(--muted); margin-top:.75rem; flex-wrap:wrap; }
    .legend-dot { width:10px; height:10px; border-radius:3px; display:inline-block; margin-right:.35rem; }
  `],
  template: `
    <main class="page-container">
      <!-- Header -->
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:1rem;flex-wrap:wrap;margin-bottom:1.25rem">
        <div>
          <h1 style="margin:0;font-size:1.65rem">Overview</h1>
          <p style="margin:.2rem 0 0;color:var(--muted);font-size:.92rem">
            Matters on your desk and what is falling due.
            @if (me()) {
              <span> · Signed in as <strong>{{ me().name }}</strong> ({{ roleTitle(me().role) }})</span>
            }
          </p>
        </div>
        <div style="display:flex;gap:.5rem;flex-wrap:wrap">
          <a routerLink="/new-case" class="btn btn-primary">+ Register Matter</a>
          <a routerLink="/cases" class="btn btn-secondary">Case Register</a>
          <a routerLink="/reports" class="btn btn-secondary">Reports</a>
        </div>
      </div>

      @if (loading()) {
        <div class="card"><p style="margin:0;color:var(--muted)">Loading dashboard…</p></div>
      }
      @if (error()) {
        <div class="alert-error">{{ error() }}</div>
      }

      @if (data()) {
        <!-- Top KPI Cards -->
        <div class="grid-stats">
          <div class="card">
            <div class="stat-label">Total Matters</div>
            <div class="stat-value">{{ data().totals?.all ?? 0 }}</div>
          </div>
          <div class="card">
            <div class="stat-label">Active / Open</div>
            <div class="stat-value" style="color:var(--primary)">{{ data().totals?.active ?? 0 }}</div>
          </div>
          <div class="card">
            <div class="stat-label">Overdue</div>
            <div class="stat-value" style="color:var(--danger)">{{ data().totals?.overdue ?? 0 }}</div>
          </div>
          <div class="card">
            <div class="stat-label">Due Within 7 Days</div>
            <div class="stat-value" style="color:var(--warning)">{{ data().totals?.dueSoon ?? 0 }}</div>
          </div>
          <div class="card">
            <div class="stat-label">Closure Rate</div>
            <div class="stat-value" style="color:var(--success)">{{ data().closure?.closureRate ?? 0 }}%</div>
            <div style="font-size:.76rem;color:var(--muted);margin-top:.2rem">
              Median {{ data().closure?.medianDays ?? '—' }}d · Oldest open {{ data().closure?.oldestOpenDays ?? 0 }}d
            </div>
          </div>
        </div>

        <!-- Row 1: 6-Month Intake vs Closure Chart + Matter Category Donut -->
        <div class="dash-grid-2">
          <section class="card">
            <h2 class="chart-title">6-Month Intake vs. Closure Trend</h2>
            <p class="chart-sub">Matters received and closed per month over the trailing 6 months</p>
            <div class="month-cols">
              @for (m of intakeSeries(); track m.key) {
                <div class="month-col">
                  <div class="month-bars">
                    <div class="m-bar" [style.height.px]="barPx(m.received, maxIntake(), 116)" style="background:#2563eb" [title]="'Received: ' + m.received">
                      @if (m.received > 0) { <span class="m-bar-val">{{ m.received }}</span> }
                    </div>
                    <div class="m-bar" [style.height.px]="barPx(m.closed, maxIntake(), 116)" style="background:#16a34a" [title]="'Closed: ' + m.closed">
                      @if (m.closed > 0) { <span class="m-bar-val">{{ m.closed }}</span> }
                    </div>
                  </div>
                  <div class="month-lbl">{{ m.label }}</div>
                </div>
              }
            </div>
            <div class="legend">
              <span><span class="legend-dot" style="background:#2563eb"></span>Received</span>
              <span><span class="legend-dot" style="background:#16a34a"></span>Closed</span>
            </div>
          </section>

          <section class="card">
            <h2 class="chart-title">Matters by Category (§3)</h2>
            <p class="chart-sub">Distribution across Appointments, Industrial & General, and Legal</p>
            <div style="display:flex;align-items:center;gap:1.5rem;flex-wrap:wrap">
              <svg viewBox="0 0 120 120" width="145" height="145" style="flex-shrink:0">
                <circle cx="60" cy="60" r="46" fill="none" stroke="#f1f5f9" stroke-width="18"></circle>
                @for (seg of categoryDonut(); track seg.label) {
                  <circle
                    cx="60" cy="60" r="46"
                    fill="none"
                    [attr.stroke]="seg.color"
                    stroke-width="18"
                    [attr.stroke-dasharray]="seg.dashArray"
                    [attr.stroke-dashoffset]="seg.dashOffset"
                    transform="rotate(-90 60 60)"
                  ></circle>
                }
                <text x="60" y="57" text-anchor="middle" font-size="18" font-weight="700" fill="#111827">{{ data().totals?.all ?? 0 }}</text>
                <text x="60" y="72" text-anchor="middle" font-size="9" fill="#6b7280">TOTAL</text>
              </svg>

              <div style="flex:1;min-width:180px;display:flex;flex-direction:column;gap:.6rem">
                @for (seg of categoryDonut(); track seg.label) {
                  <div style="display:flex;justify-content:space-between;align-items:center;font-size:.88rem">
                    <span><span class="legend-dot" [style.background]="seg.color"></span>{{ seg.label }}</span>
                    <strong>{{ seg.count }} <span style="color:var(--muted);font-weight:400">({{ seg.percent }}%)</span></strong>
                  </div>
                }
              </div>
            </div>
          </section>
        </div>

        <!-- Row 2: Status Distribution + Province Volume + Officer Caseload -->
        <div class="dash-grid-3">
          <section class="card">
            <h2 class="chart-title">Status Breakdown (§10)</h2>
            <p class="chart-sub">Click any status to filter the Case Register</p>
            @for (st of statuses; track st) {
              <a [routerLink]="['/cases']" [queryParams]="{ status: st }" class="bar-row">
                <span class="bar-label"><strong>{{ st }}</strong> · {{ statusShort(st) }}</span>
                <div class="bar-track">
                  <div class="bar-fill" [style.width.%]="barPct(data().statusCounts?.[st] ?? 0, maxStatus())" [style.background]="statusColor(st)"></div>
                </div>
                <strong style="text-align:right">{{ data().statusCounts?.[st] ?? 0 }}</strong>
              </a>
            }
          </section>

          <section class="card">
            <h2 class="chart-title">Top Provinces & Overdue Hotspots</h2>
            <p class="chart-sub">Highest matter volume and overdue counts by province</p>
            @if (!topProvinces().length) {
              <p style="color:var(--muted);font-size:.88rem;margin:0">No provincial data yet.</p>
            } @else {
              @for (p of topProvinces(); track p.province) {
                <div class="bar-row">
                  <span class="bar-label" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">{{ p.province }}</span>
                  <div class="bar-track">
                    <div class="bar-fill" [style.width.%]="barPct(p.count, maxProvince())" style="background:#1d4ed8"></div>
                  </div>
                  <strong style="text-align:right">{{ p.count }}</strong>
                </div>
              }
            }
            @if (data().overdueByProvince?.length) {
              <div style="margin-top:1rem;padding-top:.75rem;border-top:1px solid var(--border)">
                <div style="font-size:.82rem;font-weight:700;color:var(--danger);margin-bottom:.4rem">Overdue by Province</div>
                @for (op of data().overdueByProvince.slice(0, 5); track op.province) {
                  <div style="display:flex;justify-content:space-between;font-size:.84rem;margin-bottom:.25rem">
                    <span>{{ op.province }}</span>
                    <span><strong>{{ op.count }}</strong> overdue (max {{ op.longest }}d)</span>
                  </div>
                }
              </div>
            }
          </section>

          <section class="card">
            <h2 class="chart-title">Open Caseload by Officer (§15)</h2>
            <p class="chart-sub">Active matters currently held per officer</p>
            @if (!officerLoad().length) {
              <p style="color:var(--muted);font-size:.88rem;margin:0">No open caseload.</p>
            } @else {
              @for (o of officerLoad(); track o.name) {
                <div class="bar-row">
                  <span class="bar-label" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">{{ o.name }}</span>
                  <div class="bar-track">
                    <div class="bar-fill" [style.width.%]="barPct(o.open, maxOfficerLoad())" style="background:#0f766e"></div>
                  </div>
                  <strong style="text-align:right">{{ o.open }}</strong>
                </div>
              }
            }
          </section>
        </div>

        <!-- Row 3: Matters on Your Desk (§12B/C) & What Is Falling Due -->
        <div class="dash-grid-2">
          <section class="card">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:.75rem">
              <h2 style="margin:0;font-size:1.05rem;color:var(--danger)">What Is Falling Due / Overdue</h2>
              <a routerLink="/cases" [queryParams]="{ overdueOnly: true }" style="font-size:.85rem;color:var(--primary)">View all</a>
            </div>
            @if (!data().overdueCases?.length) {
              <p style="color:var(--muted);margin:0;font-size:.9rem">No overdue matters.</p>
            } @else {
              <table class="data-table">
                <thead>
                  <tr><th>Case No.</th><th>Teacher</th><th>Due</th><th>Status</th></tr>
                </thead>
                <tbody>
                  @for (c of data().overdueCases; track c.id) {
                    <tr>
                      <td><a [routerLink]="['/cases', c.id]" style="color:var(--primary);font-weight:600">{{ c.caseNumber }}</a></td>
                      <td>{{ c.teacherName }}<div style="font-size:.78rem;color:var(--muted)">{{ c.province }}</div></td>
                      <td style="color:var(--danger);font-size:.85rem">{{ c.dueDate | date:'dd MMM yyyy' }}</td>
                      <td><span class="badge badge-overdue">{{ c.status }}</span></td>
                    </tr>
                  }
                </tbody>
              </table>
            }
          </section>

          <section class="card">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:.75rem">
              <h2 style="margin:0;font-size:1.05rem">Awaiting National Section Response (§12D)</h2>
              <a routerLink="/reports" style="font-size:.85rem;color:var(--primary)">Weekly brief</a>
            </div>
            @if (!data().monitoring?.awaitingResponse?.length) {
              <p style="color:var(--muted);margin:0;font-size:.9rem">No pending National Section referrals.</p>
            } @else {
              <table class="data-table">
                <thead>
                  <tr><th>Case No.</th><th>Section</th><th>Waiting</th></tr>
                </thead>
                <tbody>
                  @for (r of data().monitoring.awaitingResponse.slice(0, 6); track r.id) {
                    <tr>
                      <td><a [routerLink]="['/cases', r.id]" style="color:var(--primary);font-weight:600">{{ r.caseNumber }}</a></td>
                      <td style="font-size:.85rem">{{ r.destination }}</td>
                      <td>
                        <span class="badge" [class.badge-overdue]="r.overdueOnFollowUp">{{ r.daysWaiting }}d</span>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            }
          </section>
        </div>

        <!-- Row 4: Director Attention & Recent Matters -->
        <div class="dash-grid-2">
          <section class="card">
            <h2 style="margin:0 0 .75rem;font-size:1.05rem">Director's Attention & Decisions (§12B/C)</h2>
            @if (!data().director?.awaitingDecision?.length) {
              <p style="color:var(--muted);margin:0;font-size:.9rem">No matters currently awaiting Director decision.</p>
            } @else {
              <table class="data-table">
                <thead><tr><th>Case No.</th><th>Teacher</th><th>Issue Requiring Decision</th></tr></thead>
                <tbody>
                  @for (d of data().director.awaitingDecision.slice(0, 6); track d.id) {
                    <tr>
                      <td><a [routerLink]="['/cases', d.id]" style="color:var(--primary);font-weight:600">{{ d.caseNumber }}</a></td>
                      <td>{{ d.teacherName }}</td>
                      <td style="font-size:.85rem">{{ d.issueRequiringDecision || 'Decision required' }}</td>
                    </tr>
                  }
                </tbody>
              </table>
            }
          </section>

          <section class="card">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:.75rem">
              <h2 style="margin:0;font-size:1.05rem">Recent Matters</h2>
              <a routerLink="/cases" style="font-size:.85rem;color:var(--primary)">Full register</a>
            </div>
            @if (!data().recent?.length) {
              <p style="color:var(--muted);margin:0;font-size:.9rem">No matters registered yet.</p>
            } @else {
              <table class="data-table">
                <thead>
                  <tr><th>Case No.</th><th>Teacher</th><th>Category</th><th>Status</th></tr>
                </thead>
                <tbody>
                  @for (c of data().recent; track c.id) {
                    <tr>
                      <td><a [routerLink]="['/cases', c.id]" style="color:var(--primary);font-weight:600">{{ c.caseNumber }}</a></td>
                      <td>{{ c.teacherName }}<div style="font-size:.78rem;color:var(--muted)">{{ c.province }}</div></td>
                      <td style="font-size:.85rem">{{ c.matterType }}</td>
                      <td>
                        <span class="badge" [class.badge-overdue]="overdueCheck(c.status, c.dueDate)">{{ c.status }}</span>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            }
          </section>
        </div>
      }
    </main>
  `,
})
export class HomeComponent implements OnInit {
  loading = signal(true);
  error = signal<string | null>(null);
  data = signal<any>(null);
  me = signal<any>(null);

  statuses = STATUS_VALUES;
  categories = MATTER_CATEGORIES;

  intakeSeries = computed(() => this.data()?.intakeByMonth ?? []);
  maxIntake = computed(() =>
    Math.max(1, ...this.intakeSeries().flatMap((m: any) => [m.received ?? 0, m.closed ?? 0]))
  );

  maxStatus = computed(() => {
    const counts = this.data()?.statusCounts ?? {};
    return Math.max(1, ...this.statuses.map((s) => counts[s] ?? 0));
  });

  topProvinces = computed(() => {
    const counts: Record<string, number> = this.data()?.provinceCounts ?? {};
    return Object.entries(counts)
      .map(([province, count]) => ({ province, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 7);
  });
  maxProvince = computed(() => Math.max(1, ...this.topProvinces().map((p) => p.count)));

  officerLoad = computed(() => (this.data()?.closure?.openByOfficer ?? []).slice(0, 7));
  maxOfficerLoad = computed(() => Math.max(1, ...this.officerLoad().map((o: any) => o.open ?? 0)));

  categoryDonut = computed<DonutSegment[]>(() => {
    const counts: Record<string, number> = this.data()?.matterCounts ?? {};
    const total = this.categories.reduce((sum, cat) => sum + (counts[cat] ?? 0), 0);
    const colors: Record<string, string> = {
      Appointment: "#2563eb",
      "Industrial & General": "#0f766e",
      Legal: "#dc2626",
    };
    const circumference = 2 * Math.PI * 46;
    let offset = 0;

    return this.categories.map((cat) => {
      const count = counts[cat] ?? 0;
      const fraction = total > 0 ? count / total : 0;
      const len = fraction * circumference;
      const seg: DonutSegment = {
        label: cat,
        count,
        percent: total > 0 ? Math.round(fraction * 100) : 0,
        color: colors[cat] ?? "#64748b",
        dashArray: `${len} ${circumference - len}`,
        dashOffset: -offset,
      };
      offset += len;
      return seg;
    });
  });

  constructor(private trpc: TrpcService) {}

  async ngOnInit() {
    try {
      const [dashboard, user] = await Promise.all([
        (this.trpc.client as any).caseManagement.dashboard.query(),
        (this.trpc.client as any).auth.me.query(),
      ]);
      this.data.set(dashboard);
      this.me.set(user);
    } catch (e: any) {
      this.error.set(e?.message ?? "Failed to load dashboard");
    } finally {
      this.loading.set(false);
    }
  }

  barPct(value: number, max: number): number {
    if (!max || value <= 0) return 0;
    return Math.min(100, Math.round((value / max) * 100));
  }

  barPx(value: number, max: number, maxPx: number): number {
    if (!max || value <= 0) return 2;
    return Math.max(4, Math.round((value / max) * maxPx));
  }

  statusShort(st: string): string {
    return STATUS_SHORT[st as keyof typeof STATUS_SHORT] ?? st;
  }

  statusColor(st: string): string {
    if (st === "ESC") return "#dc2626";
    if (st === "LEG") return "#e11d48";
    if (st === "RES" || st === "CLS") return "#16a34a";
    if (st === "REF" || st === "ADV" || st === "DEC") return "#d97706";
    return "#2563eb";
  }

  roleTitle(role: string): string {
    return ROLE_TITLES[role as Role] ?? ROLE_LABELS[role as Role] ?? role;
  }

  overdueCheck(status: string, dueDate: any): boolean {
    return isOverdue(status, dueDate);
  }
}
