import { Component, OnInit, signal, computed } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { RouterLink } from "@angular/router";
import { TrpcService } from "./trpc.service";
import { STATUS_VALUES, STATUS_LABELS } from "@shared/statuses";
import { matterTypeValues, provinceValues } from "@shared/matters";

const PAGE_SIZE = 25;

@Component({
  selector: "app-case-register",
  standalone: true,
  imports: [FormsModule, RouterLink],
  styles: [`
    .wrap { max-width:1280px; margin:0 auto; padding:1.5rem; font-family:system-ui,sans-serif; }
    .header { display:flex; justify-content:space-between; align-items:center; gap:1rem; flex-wrap:wrap; margin-bottom:1.5rem; }
    .header h1 { margin:0; font-size:1.6rem; }
    .header p { margin:.25rem 0 0; color:#6b7280; font-size:.9rem; }
    .btn-primary { background:#2563eb; color:#fff; border:none; padding:.6rem 1.2rem; border-radius:8px; font-weight:600; cursor:pointer; text-decoration:none; display:inline-block; }
    .btn-primary:hover { background:#1d4ed8; }
    .stats { display:grid; grid-template-columns:repeat(auto-fit,minmax(150px,1fr)); gap:1rem; margin-bottom:1.5rem; }
    .stat { background:#fff; border:1px solid #e5e7eb; border-radius:12px; padding:1rem; box-shadow:0 4px 12px rgba(15,23,42,.04); }
    .stat .l { font-size:.8rem; color:#6b7280; text-transform:uppercase; letter-spacing:.04em; }
    .stat .v { font-size:1.7rem; font-weight:700; margin-top:.25rem; }
    .filters { background:#fff; border:1px solid #e5e7eb; border-radius:12px; padding:1.25rem; margin-bottom:1.5rem; box-shadow:0 4px 12px rgba(15,23,42,.04); }
    .filters form { display:grid; grid-template-columns:repeat(auto-fit,minmax(180px,1fr)); gap:1rem; align-items:end; }
    .field label { display:block; font-size:.85rem; color:#374151; font-weight:500; margin-bottom:.3rem; }
    .field input,.field select { width:100%; padding:.6rem .75rem; border:1px solid #d1d5db; border-radius:8px; font-size:.95rem; box-sizing:border-box; }
    .field input:focus,.field select:focus { outline:none; border-color:#2563eb; box-shadow:0 0 0 3px rgba(37,99,235,.15); }
    .checkbox { display:flex; align-items:center; gap:.5rem; padding:.6rem .75rem; border:1px solid #d1d5db; border-radius:8px; background:#fff; cursor:pointer; }
    .checkbox input { width:16px; height:16px; accent-color:#dc2626; }
    table { width:100%; border-collapse:collapse; background:#fff; border:1px solid #e5e7eb; border-radius:12px; overflow:hidden; box-shadow:0 4px 12px rgba(15,23,42,.04); }
    th,td { text-align:left; padding:.75rem 1rem; border-bottom:1px solid #e5e7eb; font-size:.9rem; }
    th { background:#f3f4f6; color:#6b7280; font-size:.75rem; text-transform:uppercase; letter-spacing:.04em; }
    tr:hover td { background:#f9fafb; }
    .link { color:#2563eb; text-decoration:none; font-weight:500; }
    .link:hover { text-decoration:underline; }
    .pager { display:flex; gap:.75rem; align-items:center; margin-top:1rem; }
    .btn { padding:.45rem .9rem; border:1px solid #d1d5db; border-radius:8px; background:#fff; cursor:pointer; font-size:.9rem; }
    .btn:disabled { opacity:.4; cursor:not-allowed; }
    .err { color:#dc2626; margin-top:.75rem; }
    .empty { text-align:center; padding:2rem; color:#9ca3af; }
  `],
  template: `
    <div class="wrap">
      <div class="header">
        <div>
          <h1>Provincial Matters Case Register</h1>
          <p>Central register of all teacher matters</p>
        </div>
        <a routerLink="/new-case" class="btn-primary">+ Register New Matter</a>
      </div>

      @if (summary()) {
        <div class="stats">
          <div class="stat"><div class="l">Total</div><div class="v">{{ summary()?.total }}</div></div>
          <div class="stat"><div class="l">Open</div><div class="v" style="color:#2563eb">{{ summary()?.open }}</div></div>
          <div class="stat"><div class="l">Overdue</div><div class="v" style="color:#dc2626">{{ summary()?.overdue }}</div></div>
          <div class="stat"><div class="l">Unassigned</div><div class="v">{{ summary()?.unassigned }}</div></div>
          <div class="stat"><div class="l">Without Action</div><div class="v" style="color:#d97706">{{ summary()?.withoutAction }}</div></div>
        </div>
      }

      <div class="filters">
        <form (ngSubmit)="applyFilters()">
          <div class="field">
            <label>Search</label>
            <input [(ngModel)]="search" name="search" placeholder="Case no., teacher, ref" />
          </div>
          <div class="field">
            <label>Status</label>
            <select [(ngModel)]="status" name="status">
              <option value="">All statuses</option>
              @for (s of statusValues; track s) { <option [value]="s">{{ statusLabel(s) }}</option> }
            </select>
          </div>
          <div class="field">
            <label>Category</label>
            <select [(ngModel)]="matterType" name="matterType">
              <option value="">All categories</option>
              @for (m of matterTypes; track m) { <option [value]="m">{{ m }}</option> }
            </select>
          </div>
          <div class="field">
            <label>Province</label>
            <select [(ngModel)]="province" name="province">
              <option value="">All provinces</option>
              @for (p of provinces; track p) { <option [value]="p">{{ p }}</option> }
            </select>
          </div>
          <div class="field">
            <label>Overdue only</label>
            <div class="checkbox"><input type="checkbox" [(ngModel)]="overdueOnly" name="overdueOnly" /> <span>Yes</span></div>
          </div>
        </form>
      </div>

      @if (loading()) { <p>Loading…</p> }
      @if (error()) { <p class="err">{{ error() }}</p> }
      @if (rows().length) {
        <table>
          <thead><tr><th>Case no.</th><th>Title</th><th>Status</th><th>Province</th><th>Matter</th></tr></thead>
          <tbody>
            @for (r of rows(); track r.id) {
              <tr>
                <td><a [routerLink]="['/cases', r.id]" class="link">{{ r.caseNumber }}</a></td>
                <td>{{ r.title }}</td>
                <td>{{ statusLabel(r.status) }}</td>
                <td>{{ r.province }}</td>
                <td>{{ r.matterType }}</td>
              </tr>
            }
          </tbody>
        </table>
        <div class="pager">
          <button class="btn" (click)="prev()" [disabled]="page() <= 1">Prev</button>
          <span>Page {{ page() }} of {{ totalPages() }}</span>
          <button class="btn" (click)="next()" [disabled]="page() >= totalPages()">Next</button>
          <span style="color:#6b7280">({{ total() }} total)</span>
        </div>
      }
      @if (!loading() && !rows().length && !error()) { <p class="empty">No cases found.</p> }
    </div>
  `,
})
export class CaseRegisterComponent implements OnInit {
  statusValues = STATUS_VALUES;
  statusLabels = STATUS_LABELS;
  matterTypes = matterTypeValues;
  provinces = provinceValues;

  search = "";
  status = "";
  matterType = "";
  province = "";
  overdueOnly = false;

  loading = signal(true);
  error = signal<string | null>(null);
  rows = signal<any[]>([]);
  page = signal(1);
  total = signal(0);
  totalPages = computed(() => Math.max(1, Math.ceil(this.total() / 25)));
  summary = signal<any>(null);

  private debounceTimer: any;

  constructor(private trpc: TrpcService) {}

  ngOnInit() { this.load(); }

  onFilter() {
    clearTimeout(this.debounceTimer);
    this.debounceTimer = setTimeout(() => { this.page.set(1); this.load(); }, 250);
  }

  applyFilters() { this.page.set(1); this.load(); }

  statusLabel(s: string) { return (this.statusLabels as any)[s] ?? s; }

  prev() { if (this.page() > 1) { this.page.update(p => p - 1); this.load(); } }
  next() { if (this.page() < this.totalPages()) { this.page.update(p => p + 1); this.load(); } }

  async load() {
    this.loading.set(true);
    this.error.set(null);
    try {
      const filters: any = {};
      if (this.search.trim()) filters.search = this.search.trim();
      if (this.status) filters.status = this.status;
      if (this.matterType) filters.matterType = this.matterType;
      if (this.province) filters.province = this.province;
      if (this.overdueOnly) filters.overdueOnly = true;
      const page = this.page();
      const res: any = await (this.trpc.client as any).caseManagement.list.query({
        ...filters,
        limit: 25,
        offset: (page - 1) * 25,
      });
      this.rows.set(res?.rows ?? res ?? []);
      this.total.set(res?.total ?? this.rows().length);
      this.summary.set({ total: res?.total ?? 0, open: this.rows().filter((r: any) => !["RES", "CLS"].includes(r.status)).length, overdue: this.rows().filter((r: any) => r.dueDate && new Date(r.dueDate) < new Date() && !["RES", "CLS"].includes(r.status)).length, unassigned: this.rows().filter((r: any) => !r.assignedOfficerName).length, withoutAction: this.rows().filter((r: any) => !r.actionRequired).length });
    } catch (e: any) {
      this.error.set(e?.message ?? "Failed to load cases");
    } finally {
      this.loading.set(false);
    }
  }
}
