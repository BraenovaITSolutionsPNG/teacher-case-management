import { Component, OnInit, signal } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { RouterLink } from "@angular/router";
import { TrpcService } from "./trpc.service";

type ReportTab = "weekly" | "monthly" | "quarterly" | "officers" | "golden";

@Component({
  selector: "app-reports",
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <main class="page-container">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:1rem;flex-wrap:wrap;margin-bottom:1rem">
        <div>
          <h1 style="margin:0;font-size:1.6rem">Director's Reporting Suite (§12E, §13, §17, §18)</h1>
          <p style="margin:.2rem 0 0;color:var(--muted);font-size:.9rem">
            Weekly Brief, Monthly Provincial Report, Quarterly Performance, Officer Performance & Golden Rule Compliance.
          </p>
        </div>
        <button class="btn btn-secondary" (click)="printReport()">Print Current View</button>
      </div>

      <div class="tabs">
        <button class="tab-btn" [class.active]="tab() === 'weekly'" (click)="selectTab('weekly')">Weekly Brief (§13)</button>
        <button class="tab-btn" [class.active]="tab() === 'monthly'" (click)="selectTab('monthly')">Monthly Report (§18.8)</button>
        <button class="tab-btn" [class.active]="tab() === 'quarterly'" (click)="selectTab('quarterly')">Quarterly Report (§12E)</button>
        <button class="tab-btn" [class.active]="tab() === 'officers'" (click)="selectTab('officers')">Officer Performance (§18.9)</button>
        <button class="tab-btn" [class.active]="tab() === 'golden'" (click)="selectTab('golden')">Golden Rule (§17)</button>
      </div>

      @if (loading()) { <div class="card"><p style="margin:0;color:var(--muted)">Loading report…</p></div> }
      @if (error()) { <div class="alert-error">{{ error() }}</div> }

      <!-- 1. WEEKLY BRIEF (§13) -->
      @if (!loading() && tab() === 'weekly' && weekly()) {
        <section class="card">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:1rem">
            <h2 style="margin:0;font-size:1.2rem">Director's One-Page Weekly Brief</h2>
            <span class="badge">Period: {{ weekly().period }}</span>
          </div>

          <div class="grid-stats" style="margin-bottom:1.25rem">
            <div class="card"><div class="stat-label">Open Matters</div><div class="stat-value">{{ weekly().totals?.open ?? 0 }}</div></div>
            <div class="card"><div class="stat-label">Urgent</div><div class="stat-value" style="color:var(--danger)">{{ weekly().totals?.urgent ?? 0 }}</div></div>
            <div class="card"><div class="stat-label">Overdue</div><div class="stat-value" style="color:var(--danger)">{{ weekly().totals?.overdue ?? 0 }}</div></div>
            <div class="card"><div class="stat-label">Decisions Required</div><div class="stat-value" style="color:var(--primary)">{{ weekly().totals?.decisions ?? 0 }}</div></div>
          </div>

          <h3 style="font-size:1rem;margin:1rem 0 .4rem">A. Urgent Matters</h3>
          @if (!weekly().urgent?.length) { <p style="color:var(--muted);font-size:.88rem">None.</p> } @else {
            <ul style="margin:0 0 1rem;padding-left:1.25rem;font-size:.9rem">
              @for (u of weekly().urgent; track u.id) {
                <li><a [routerLink]="['/cases', u.id]" style="color:var(--primary);font-weight:600">{{ u.caseNumber }}</a> — {{ u.province }} — {{ u.teacherName }}: {{ u.actionRequired || u.matterSummary }}</li>
              }
            </ul>
          }

          <h3 style="font-size:1rem;margin:1rem 0 .4rem">B. Legal Matters</h3>
          @if (!weekly().legal?.length) { <p style="color:var(--muted);font-size:.88rem">None.</p> } @else {
            <ul style="margin:0 0 1rem;padding-left:1.25rem;font-size:.9rem">
              @for (l of weekly().legal; track l.id) {
                <li><a [routerLink]="['/cases', l.id]" style="color:var(--primary);font-weight:600">{{ l.caseNumber }}</a> ({{ l.status }}) — {{ l.legalActionRequired || 'Legal Section action required' }}</li>
              }
            </ul>
          }

          <div style="display:grid;grid-template-columns:1fr 1fr;gap:1rem;margin:1rem 0">
            <div class="card" style="background:#f9fafb">
              <h3 style="margin:0 0 .5rem;font-size:1rem">C. Appointment</h3>
              <div>New: <strong>{{ weekly().appointment?.new?.length ?? 0 }}</strong></div>
              <div>Pending: <strong>{{ weekly().appointment?.pending?.length ?? 0 }}</strong></div>
              <div>Resolved: <strong>{{ weekly().appointment?.resolved?.length ?? 0 }}</strong></div>
            </div>
            <div class="card" style="background:#f9fafb">
              <h3 style="margin:0 0 .5rem;font-size:1rem">D. Industrial & General</h3>
              <div>New: <strong>{{ weekly().industrial?.new?.length ?? 0 }}</strong></div>
              <div>Pending: <strong>{{ weekly().industrial?.pending?.length ?? 0 }}</strong></div>
              <div>Resolved: <strong>{{ weekly().industrial?.resolved?.length ?? 0 }}</strong></div>
            </div>
          </div>

          <h3 style="font-size:1rem;margin:1rem 0 .4rem">E. Overdue Matters</h3>
          @if (!weekly().overdue?.length) { <p style="color:var(--muted);font-size:.88rem">None.</p> } @else {
            <table class="data-table">
              <thead><tr><th>Case</th><th>Teacher</th><th>Officer</th><th>Days Outstanding</th></tr></thead>
              <tbody>
                @for (o of weekly().overdue; track o.id) {
                  <tr>
                    <td><a [routerLink]="['/cases', o.id]" style="color:var(--primary);font-weight:600">{{ o.caseNumber }}</a></td>
                    <td>{{ o.teacherName }}</td>
                    <td>{{ o.assignedOfficerName || 'Unassigned' }}</td>
                    <td style="color:var(--danger);font-weight:600">{{ o.daysOutstanding }} days</td>
                  </tr>
                }
              </tbody>
            </table>
          }

          <h3 style="font-size:1rem;margin:1rem 0 .4rem">F. Decisions Required from Director</h3>
          @if (!weekly().decisionsRequired?.length) { <p style="color:var(--muted);font-size:.88rem">None.</p> } @else {
            <ul style="margin:0;padding-left:1.25rem;font-size:.9rem">
              @for (d of weekly().decisionsRequired; track d.id) {
                <li><a [routerLink]="['/cases', d.id]" style="color:var(--primary);font-weight:600">{{ d.caseNumber }}</a> ({{ d.teacherName }}) — {{ d.issueRequiringDecision || 'Decision required' }}</li>
              }
            </ul>
          }
        </section>
      }

      <!-- 2. MONTHLY REPORT -->
      @if (!loading() && tab() === 'monthly' && monthly()) {
        <section class="card">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:1rem;flex-wrap:wrap;gap:.75rem">
            <h2 style="margin:0;font-size:1.2rem">Monthly Provincial Matters Report — {{ monthly().label }}</h2>
            <div style="display:flex;gap:.5rem;align-items:center">
              <input type="month" [(ngModel)]="selectedMonth" name="selectedMonth" style="padding:.4rem .6rem;border:1px solid #d1d5db;border-radius:6px" />
              <button class="btn btn-primary btn-sm" (click)="loadMonthly()">Load</button>
            </div>
          </div>

          <div class="grid-stats" style="margin-bottom:1rem">
            <div class="card"><div class="stat-label">Received</div><div class="stat-value">{{ monthly().totals?.received ?? 0 }}</div></div>
            <div class="card"><div class="stat-label">Closed</div><div class="stat-value" style="color:var(--success)">{{ monthly().totals?.closed ?? 0 }}</div></div>
            <div class="card"><div class="stat-label">Outstanding</div><div class="stat-value" style="color:var(--primary)">{{ monthly().totals?.outstanding ?? 0 }}</div></div>
            <div class="card"><div class="stat-label">Escalated</div><div class="stat-value" style="color:var(--danger)">{{ monthly().totals?.escalated ?? 0 }}</div></div>
          </div>

          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:1rem">
            <div class="card">
              <h3 style="margin:0 0 .5rem;font-size:1rem">By Province</h3>
              @for (p of monthly().byProvince; track p.province) {
                <div style="display:flex;justify-content:space-between;padding:.25rem 0;font-size:.88rem"><span>{{ p.province }}</span><strong>{{ p.count }}</strong></div>
              }
            </div>
            <div class="card">
              <h3 style="margin:0 0 .5rem;font-size:1rem">By Category</h3>
              @for (c of monthly().byCategory; track c.matterType) {
                <div style="display:flex;justify-content:space-between;padding:.25rem 0;font-size:.88rem"><span>{{ c.matterType }}</span><strong>{{ c.count }}</strong></div>
              }
            </div>
            <div class="card">
              <h3 style="margin:0 0 .5rem;font-size:1rem">By Status</h3>
              @for (s of monthly().byStatus; track s.status) {
                <div style="display:flex;justify-content:space-between;padding:.25rem 0;font-size:.88rem"><span>{{ s.status }}</span><strong>{{ s.count }}</strong></div>
              }
            </div>
          </div>
        </section>
      }

      <!-- 3. QUARTERLY REPORT -->
      @if (!loading() && tab() === 'quarterly' && quarterly()) {
        <section class="card">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:1rem;flex-wrap:wrap;gap:.75rem">
            <div>
              <h2 style="margin:0;font-size:1.2rem">Quarterly Performance Report — {{ quarterly().label }}</h2>
              <div style="font-size:.85rem;color:var(--muted)">{{ quarterly().range }} (vs {{ quarterly().comparedWith }})</div>
            </div>
            <div style="display:flex;gap:.5rem;align-items:center">
              <select [(ngModel)]="selectedQuarter" name="selectedQuarter" (change)="loadQuarterly()" style="padding:.45rem .65rem;border:1px solid #d1d5db;border-radius:6px">
                @for (q of quarters(); track q.key) {
                  <option [value]="q.key">{{ q.label }} ({{ q.range }})</option>
                }
              </select>
            </div>
          </div>

          <div class="grid-stats" style="margin-bottom:1rem">
            <div class="card"><div class="stat-label">Received (Prev: {{ quarterly().previous?.received ?? 0 }})</div><div class="stat-value">{{ quarterly().totals?.received ?? 0 }}</div></div>
            <div class="card"><div class="stat-label">Closed (Prev: {{ quarterly().previous?.closed ?? 0 }})</div><div class="stat-value" style="color:var(--success)">{{ quarterly().totals?.closed ?? 0 }}</div></div>
            <div class="card"><div class="stat-label">Closure Rate</div><div class="stat-value">{{ quarterly().totals?.closureRate ?? 0 }}%</div></div>
            <div class="card"><div class="stat-label">Median Days to Close</div><div class="stat-value">{{ quarterly().totals?.medianDaysToClose ?? '—' }}</div></div>
          </div>

          <h3 style="margin:1rem 0 .5rem;font-size:1rem">Officer Activity in Quarter</h3>
          <table class="data-table">
            <thead><tr><th>Officer</th><th>Received</th><th>Closed</th><th>Open</th><th>Overdue</th><th>Escalations</th><th>Median Days</th></tr></thead>
            <tbody>
              @for (o of quarterly().officers; track o.officer) {
                <tr>
                  <td><strong>{{ o.officer }}</strong></td>
                  <td>{{ o.received }}</td>
                  <td>{{ o.closed }}</td>
                  <td>{{ o.open }}</td>
                  <td style="color:var(--danger)">{{ o.overdue }}</td>
                  <td>{{ o.escalations }}</td>
                  <td>{{ o.medianTurnaroundDays ?? '—' }}</td>
                </tr>
              }
            </tbody>
          </table>
        </section>
      }

      <!-- 4. OFFICER PERFORMANCE -->
      @if (!loading() && tab() === 'officers') {
        <section class="card" style="padding:0;overflow-x:auto">
          <table class="data-table">
            <thead>
              <tr>
                <th>Officer (§15)</th>
                <th>Held</th>
                <th>Open</th>
                <th>Overdue</th>
                <th>Overdue Rate</th>
                <th>Closed</th>
                <th>Escalations</th>
                <th>Without Action (§17)</th>
                <th>Avg Turnaround</th>
              </tr>
            </thead>
            <tbody>
              @for (o of officers(); track o.officer) {
                <tr>
                  <td><strong>{{ o.officer }}</strong></td>
                  <td>{{ o.held }}</td>
                  <td>{{ o.open }}</td>
                  <td style="color:var(--danger)">{{ o.overdue }}</td>
                  <td>{{ o.overdueRate }}%</td>
                  <td style="color:var(--success)">{{ o.closed }}</td>
                  <td>{{ o.escalations }}</td>
                  <td style="color:var(--warning)">{{ o.withoutAction }}</td>
                  <td>{{ o.avgTurnaroundDays !== null ? o.avgTurnaroundDays + ' d' : '—' }}</td>
                </tr>
              }
            </tbody>
          </table>
        </section>
      }

      <!-- 5. GOLDEN RULE COMPLIANCE (§17) -->
      @if (!loading() && tab() === 'golden' && golden()) {
        <section class="card">
          <h2 style="margin:0 0 .5rem;font-size:1.2rem">Golden Rule Compliance (§17)</h2>
          <p style="margin:0 0 1rem;color:var(--muted);font-size:.9rem">
            "No teacher matter should be received without being registered, no registered matter should remain without an assigned action, no referred matter should remain without follow up and no matter should be closed without a recorded outcome."
          </p>
          <div class="grid-stats" style="margin-bottom:1rem">
            <div class="card"><div class="stat-label">Compliant</div><div class="stat-value" style="color:var(--success)">{{ golden().compliant }}</div></div>
            <div class="card"><div class="stat-label">Breaches</div><div class="stat-value" style="color:var(--danger)">{{ golden().breaches?.length ?? 0 }}</div></div>
            <div class="card"><div class="stat-label">Total Register</div><div class="stat-value">{{ golden().total }}</div></div>
          </div>

          @if (golden().breaches?.length) {
            <table class="data-table">
              <thead><tr><th>Case No.</th><th>Breached Clauses</th></tr></thead>
              <tbody>
                @for (b of golden().breaches; track b.id) {
                  <tr>
                    <td><a [routerLink]="['/cases', b.id]" style="color:var(--primary);font-weight:600">{{ b.caseNumber }}</a></td>
                    <td>{{ b.parts.join(', ') }}</td>
                  </tr>
                }
              </tbody>
            </table>
          }
        </section>
      }
    </main>
  `,
})
export class ReportsComponent implements OnInit {
  tab = signal<ReportTab>("weekly");
  loading = signal(true);
  error = signal<string | null>(null);

  weekly = signal<any>(null);
  monthly = signal<any>(null);
  quarterly = signal<any>(null);
  quarters = signal<any[]>([]);
  officers = signal<any[]>([]);
  golden = signal<any>(null);

  selectedMonth = new Date().toISOString().slice(0, 7);
  selectedQuarter = "";

  constructor(private trpc: TrpcService) {}

  async ngOnInit() {
    await this.loadTab("weekly");
  }

  selectTab(t: ReportTab) {
    this.tab.set(t);
    this.loadTab(t);
  }

  async loadTab(t: ReportTab) {
    this.loading.set(true);
    this.error.set(null);
    try {
      if (t === "weekly") {
        this.weekly.set(await (this.trpc.client as any).reports.weeklyBrief.query());
      } else if (t === "monthly") {
        await this.loadMonthly();
      } else if (t === "quarterly") {
        const qs: any[] = await (this.trpc.client as any).reports.quarters.query();
        this.quarters.set(qs ?? []);
        if (!this.selectedQuarter && qs?.length) this.selectedQuarter = qs[0].key;
        await this.loadQuarterly();
      } else if (t === "officers") {
        this.officers.set(await (this.trpc.client as any).reports.officerPerformance.query());
      } else if (t === "golden") {
        this.golden.set(await (this.trpc.client as any).reports.goldenRule.query());
      }
    } catch (e: any) {
      this.error.set(e?.message ?? "Failed to load report");
    } finally {
      this.loading.set(false);
    }
  }

  async loadMonthly() {
    this.monthly.set(
      await (this.trpc.client as any).reports.monthly.query({ month: this.selectedMonth })
    );
  }

  async loadQuarterly() {
    this.quarterly.set(
      await (this.trpc.client as any).reports.quarterly.query(
        this.selectedQuarter ? { quarter: this.selectedQuarter } : undefined
      )
    );
  }

  printReport() {
    window.print();
  }
}
