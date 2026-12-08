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
    .wrap { max-width:1200px; margin:2rem auto; padding:0 1rem; font-family:system-ui,sans-serif; }
    .bar { display:flex; gap:.75rem; flex-wrap:wrap; margin-bottom:1rem; align-items:center; }
    input,select { padding:.6rem .75rem; border:1px solid #d1d5db; border-radius:8px; font-size:.95rem; }
    .search { flex:1; min-width:200px; }
    table { width:100%; border-collapse:collapse; background:#fff; border:1px solid #e5e7eb; border-radius:12px; overflow:hidden; }
    th,td { text-align:left; padding:.6rem .75rem; border-bottom:1px solid #e5e7eb; font-size:.9rem; }
    th { background:#f3f4f6; color:#6b7280; font-size:.8rem; text-transform:uppercase; }
    .pager { display:flex; gap:.5rem; align-items:center; margin-top:1rem; }
    .btn { padding:.4rem .8rem; border:1px solid #d1d5db; border-radius:6px; background:#fff; cursor:pointer; }
    .btn:disabled { opacity:.5; cursor:not-allowed; }
    .err { color:#dc2626; }
  `],
  template: `
    <div class="wrap">
      <h1>Case register</h1>
      <div class="bar">
        <input class="search" [(ngModel)]="search" (ngModelChange)="onFilter()" placeholder="Search…" />
        <select [(ngModel)]="status" (ngModelChange)="onFilter()"><option value="">All statuses</option>
          @for (s of statusValues; track s) { <option [value]="s">{{ statusLabel(s) }}</option> }
        </select>
        <select [(ngModel)]="matterType" (ngModelChange)="onFilter()"><option value="">All matters</option>
          @for (m of matterTypes; track m) { <option [value]="m">{{ m }}</option> }
        </select>
        <select [(ngModel)]="province" (ngModelChange)="onFilter()"><option value="">All provinces</option>
          @for (p of provinces; track p) { <option [value]="p">{{ p }}</option> }
        </select>
        <label style="display:flex;align-items:center;gap:.25rem"><input type="checkbox" [(ngModel)]="overdueOnly" (ngModelChange)="onFilter()" /> Overdue only</label>
      </div>
      @if (loading()) { <p>Loading…</p> }
      @if (error()) { <p class="err">{{ error() }}</p> }
      @if (rows().length) {
        <table>
          <thead><tr><th>Case no.</th><th>Title</th><th>Status</th><th>Province</th><th>Matter</th></tr></thead>
          <tbody>
            @for (r of rows(); track r.id) {
              <tr>
                <td><a [routerLink]="['/cases', r.id]" style="color:#2563eb">{{ r.caseNumber }}</a></td>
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
      @if (!loading() && !rows().length && !error()) { <p>No cases found.</p> }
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

  private debounceTimer: any;

  constructor(private trpc: TrpcService) {}

  ngOnInit() { this.load(); }

  onFilter() {
    clearTimeout(this.debounceTimer);
    this.debounceTimer = setTimeout(() => { this.page.set(1); this.load(); }, 250);
  }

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
    } catch (e: any) {
      this.error.set(e?.message ?? "Failed to load cases");
    } finally {
      this.loading.set(false);
    }
  }

  statusLabel(s: string) { return (this.statusLabels as any)[s] ?? s; }
  prev() { if (this.page() > 1) { this.page.update(p => p - 1); this.load(); } }
  next() { if (this.page() < this.totalPages()) { this.page.update(p => p + 1); this.load(); } }
}
