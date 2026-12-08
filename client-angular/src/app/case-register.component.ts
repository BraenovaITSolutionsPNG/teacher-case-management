import { Component, OnInit, signal } from "@angular/core";
import { DatePipe } from "@angular/common";
import { FormsModule } from "@angular/forms";
import { ActivatedRoute, RouterLink } from "@angular/router";
import { TrpcService } from "./trpc.service";
import { matterTypeValues, provinceValues } from "@shared/matters";
import { STATUS_VALUES, STATUS_SHORT, isOverdue } from "@shared/statuses";
import { escalationLabel } from "@shared/delegation";

@Component({
  selector: "app-case-register",
  standalone: true,
  imports: [RouterLink, FormsModule, DatePipe],
  template: `
    <main class="page-container">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:1rem;flex-wrap:wrap;margin-bottom:1rem">
        <div>
          <h1 style="margin:0;font-size:1.6rem">Provincial Matters Case Register</h1>
          <p style="margin:.2rem 0 0;color:var(--muted);font-size:.9rem">Central register of all teacher matters (§1, §9, §17)</p>
        </div>
        <a routerLink="/new-case" class="btn btn-primary">+ Register New Matter</a>
      </div>

      <!-- Summary Strip -->
      @if (summary()) {
        <div class="grid-stats" style="margin-bottom:1rem">
          <div class="card"><div class="stat-label">Total</div><div class="stat-value">{{ summary().total }}</div></div>
          <div class="card"><div class="stat-label">Open</div><div class="stat-value" style="color:var(--primary)">{{ summary().open }}</div></div>
          <div class="card"><div class="stat-label">Overdue</div><div class="stat-value" style="color:var(--danger)">{{ summary().overdue }}</div></div>
          <div class="card"><div class="stat-label">Unassigned</div><div class="stat-value">{{ summary().unassigned }}</div></div>
          <div class="card"><div class="stat-label">Without Action (§17)</div><div class="stat-value" style="color:var(--warning)">{{ summary().withoutAction }}</div></div>
        </div>
      }

      <!-- Filters -->
      <section class="card" style="margin-bottom:1rem">
        <form (ngSubmit)="applyFilters()" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:.75rem;align-items:end">
          <div class="form-field" style="margin:0">
            <label>Search</label>
            <input [(ngModel)]="search" name="search" placeholder="Case no., teacher, ref…" />
          </div>
          <div class="form-field" style="margin:0">
            <label>Status (§10)</label>
            <select [(ngModel)]="status" name="status">
              <option value="">All statuses</option>
              @for (st of statuses; track st) {
                <option [value]="st">{{ st }} — {{ statusShort(st) }}</option>
              }
            </select>
          </div>
          <div class="form-field" style="margin:0">
            <label>Category (§3)</label>
            <select [(ngModel)]="matterType" name="matterType">
              <option value="">All categories</option>
              @for (m of matterTypes; track m) {
                <option [value]="m">{{ m }}</option>
              }
            </select>
          </div>
          <div class="form-field" style="margin:0">
            <label>Province</label>
            <select [(ngModel)]="province" name="province">
              <option value="">All provinces</option>
              @for (p of provinces; track p) {
                <option [value]="p">{{ p }}</option>
              }
            </select>
          </div>
          <div style="display:flex;align-items:center;gap:.5rem;padding-bottom:.45rem">
            <input type="checkbox" id="overdueOnly" [(ngModel)]="overdueOnly" name="overdueOnly" style="width:auto" />
            <label for="overdueOnly" style="margin:0;font-size:.88rem;font-weight:600">Overdue only</label>
          </div>
          <div style="display:flex;gap:.5rem">
            <button type="submit" class="btn btn-primary">Filter</button>
            <button type="button" class="btn btn-secondary" (click)="resetFilters()">Reset</button>
          </div>
        </form>
      </section>

      @if (loading()) { <div class="card"><p style="margin:0;color:var(--muted)">Loading cases…</p></div> }
      @if (error()) { <div class="alert-error">{{ error() }}</div> }

      @if (!loading() && !rows().length) {
        <div class="card"><p style="margin:0;color:var(--muted)">No matching matters found.</p></div>
      }

      @if (rows().length) {
        <div class="card" style="padding:0;overflow-x:auto">
          <table class="data-table">
            <thead>
              <tr>
                <th>Case No.</th>
                <th>Received</th>
                <th>Teacher</th>
                <th>Category</th>
                <th>Province</th>
                <th>Officer</th>
                <th>Status</th>
                <th>Due Date</th>
                <th>Escalation</th>
              </tr>
            </thead>
            <tbody>
              @for (r of rows(); track r.id) {
                <tr>
                  <td>
                    <a [routerLink]="['/cases', r.id]" style="color:var(--primary);font-weight:700;text-decoration:none">{{ r.caseNumber }}</a>
                    @if (r.priority === 'urgent') {
                      <div><span class="badge badge-urgent">URGENT</span></div>
                    }
                    @if (r.decisionRequired) {
                      <div><span class="badge" style="background:#fef3c7;color:#92400e;border-color:#fde68a">Director Decision</span></div>
                    }
                  </td>
                  <td style="white-space:nowrap;font-size:.85rem">{{ r.dateReceived | date:'dd MMM yyyy' }}</td>
                  <td>
                    <div style="font-weight:600">{{ r.teacherName }}</div>
                    @if (r.employeeReference) {
                      <div style="font-size:.78rem;color:var(--muted)">Ref: {{ r.employeeReference }}</div>
                    }
                  </td>
                  <td style="font-size:.85rem">{{ r.matterType }}</td>
                  <td style="font-size:.85rem">{{ r.province }}</td>
                  <td style="font-size:.85rem">{{ r.assignedOfficerName || 'Unassigned' }}</td>
                  <td>
                    <span class="badge">{{ r.status }} · {{ statusShort(r.status) }}</span>
                  </td>
                  <td style="white-space:nowrap;font-size:.85rem">
                    @if (r.dueDate) {
                      <span [style.color]="isCaseOverdue(r.status, r.dueDate) ? 'var(--danger)' : 'inherit'">
                        {{ r.dueDate | date:'dd MMM yyyy' }}
                      </span>
                      @if (isCaseOverdue(r.status, r.dueDate)) {
                        <div><span class="badge badge-overdue">OVERDUE</span></div>
                      }
                    } @else {
                      <span style="color:var(--muted)">—</span>
                    }
                  </td>
                  <td style="font-size:.82rem">{{ escalationText(r.escalationLevel) }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>

        <!-- Pagination -->
        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:1rem;font-size:.9rem">
          <span style="color:var(--muted)">
            Showing {{ offset + 1 }}–{{ Math.min(offset + limit, total()) }} of {{ total() }} matters
          </span>
          <div style="display:flex;gap:.5rem">
            <button class="btn btn-secondary btn-sm" [disabled]="offset === 0" (click)="prevPage()">Previous</button>
            <button class="btn btn-secondary btn-sm" [disabled]="offset + limit >= total()" (click)="nextPage()">Next</button>
          </div>
        </div>
      }
    </main>
  `,
})
export class CaseRegisterComponent implements OnInit {
  Math = Math;
  loading = signal(true);
  error = signal<string | null>(null);
  rows = signal<any[]>([]);
  total = signal(0);
  summary = signal<any>(null);

  search = "";
  status = "";
  matterType = "";
  province = "";
  overdueOnly = false;
  limit = 25;
  offset = 0;

  statuses = STATUS_VALUES;
  matterTypes = matterTypeValues;
  provinces = provinceValues;

  constructor(private trpc: TrpcService, private route: ActivatedRoute) {}

  async ngOnInit() {
    const qp = this.route.snapshot.queryParamMap;
    if (qp.get("status")) this.status = qp.get("status")!;
    if (qp.get("overdueOnly") === "true") this.overdueOnly = true;
    await Promise.all([this.loadSummary(), this.loadPage()]);
  }

  async loadSummary() {
    try {
      this.summary.set(await (this.trpc.client as any).caseManagement.summary.query());
    } catch {
      // summary is non-blocking
    }
  }

  async loadPage() {
    this.loading.set(true);
    this.error.set(null);
    try {
      const input: any = { limit: this.limit, offset: this.offset };
      if (this.search.trim()) input.search = this.search.trim();
      if (this.status) input.status = this.status;
      if (this.matterType) input.matterType = this.matterType;
      if (this.province) input.province = this.province;
      if (this.overdueOnly) input.overdueOnly = true;

      const res: any = await (this.trpc.client as any).caseManagement.list.query(input);
      this.rows.set(res?.rows ?? []);
      this.total.set(res?.total ?? 0);
    } catch (e: any) {
      this.error.set(e?.message ?? "Failed to load cases");
    } finally {
      this.loading.set(false);
    }
  }

  applyFilters() {
    this.offset = 0;
    this.loadPage();
  }

  resetFilters() {
    this.search = "";
    this.status = "";
    this.matterType = "";
    this.province = "";
    this.overdueOnly = false;
    this.offset = 0;
    this.loadPage();
  }

  prevPage() {
    this.offset = Math.max(0, this.offset - this.limit);
    this.loadPage();
  }

  nextPage() {
    if (this.offset + this.limit < this.total()) {
      this.offset += this.limit;
      this.loadPage();
    }
  }

  statusShort(st: string): string {
    return STATUS_SHORT[st as keyof typeof STATUS_SHORT] ?? st;
  }

  isCaseOverdue(status: string, dueDate: any): boolean {
    return isOverdue(status, dueDate);
  }

  escalationText(level: number | null | undefined): string {
    return escalationLabel(level);
  }
}
