import { Component, OnInit, signal } from "@angular/core";
import { DatePipe } from "@angular/common";
import { RouterLink } from "@angular/router";
import { TrpcService } from "./trpc.service";
import { STATUS_VALUES, STATUS_SHORT, isOverdue } from "@shared/statuses";
import { ROLE_LABELS, ROLE_TITLES, type Role } from "@shared/roles";
import { MATTER_CATEGORIES } from "@shared/delegation";

@Component({
  selector: "app-home",
  standalone: true,
  imports: [RouterLink, DatePipe],
  template: `
    <main class="page-container">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:1rem;flex-wrap:wrap;margin-bottom:1.25rem">
        <div>
          <h1 style="margin:0;font-size:1.65rem">Provincial Matters Overview</h1>
          @if (me()) {
            <p style="margin:.25rem 0 0;color:var(--muted);font-size:.92rem">
              Signed in as <strong>{{ me().name }}</strong> — {{ roleTitle(me().role) }}
            </p>
          }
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
        </div>

        <!-- §3 Matter Categories & §10 Status Breakdown -->
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:1rem;margin-top:1rem">
          <section class="card">
            <h2 style="margin:0 0 .75rem;font-size:1.05rem">Matters by Category (§3)</h2>
            <div style="display:flex;flex-direction:column;gap:.5rem">
              @for (cat of categories; track cat) {
                <div style="display:flex;justify-content:space-between;align-items:center;padding:.45rem .6rem;background:#f9fafb;border-radius:8px">
                  <span style="font-weight:500">{{ cat }}</span>
                  <span class="badge">{{ data().matterCounts?.[cat] ?? 0 }}</span>
                </div>
              }
            </div>
          </section>

          <section class="card">
            <h2 style="margin:0 0 .75rem;font-size:1.05rem">Standard Status Codes (§10)</h2>
            <div style="display:flex;flex-wrap:wrap;gap:.5rem">
              @for (st of statuses; track st) {
                <a
                  [routerLink]="['/cases']"
                  [queryParams]="{ status: st }"
                  class="badge"
                  style="text-decoration:none;padding:.3rem .65rem"
                >
                  <strong>{{ st }}</strong> · {{ statusShort(st) }} ({{ data().statusCounts?.[st] ?? 0 }})
                </a>
              }
            </div>
          </section>
        </div>

        <!-- §12B PA Monitoring & Director's Desk -->
        @if (data().monitoring) {
          <section class="card" style="margin-top:1rem">
            <h2 style="margin:0 0 .75rem;font-size:1.05rem">Case Monitoring Queues (§12B)</h2>
            <div class="grid-stats">
              <div style="padding:.6rem;background:#f9fafb;border-radius:8px">
                <div class="stat-label">New (NEW)</div>
                <div style="font-size:1.3rem;font-weight:700">{{ queueLen(data().monitoring.newMatters) }}</div>
              </div>
              <div style="padding:.6rem;background:#f9fafb;border-radius:8px">
                <div class="stat-label">Delayed / Escalated</div>
                <div style="font-size:1.3rem;font-weight:700;color:var(--danger)">{{ queueLen(data().monitoring.delayed) }}</div>
              </div>
              <div style="padding:.6rem;background:#f9fafb;border-radius:8px">
                <div class="stat-label">Legal Section</div>
                <div style="font-size:1.3rem;font-weight:700">{{ queueLen(data().monitoring.legal) }}</div>
              </div>
              <div style="padding:.6rem;background:#f9fafb;border-radius:8px">
                <div class="stat-label">Awaiting HQ Response</div>
                <div style="font-size:1.3rem;font-weight:700">{{ queueLen(data().monitoring.awaitingResponse) }}</div>
              </div>
              <div style="padding:.6rem;background:#f9fafb;border-radius:8px">
                <div class="stat-label">Director Attention</div>
                <div style="font-size:1.3rem;font-weight:700;color:var(--primary)">{{ queueLen(data().monitoring.directorAttention) }}</div>
              </div>
            </div>
          </section>
        }

        <!-- Overdue & Recent Matters -->
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(380px,1fr));gap:1rem;margin-top:1rem">
          <section class="card">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:.75rem">
              <h2 style="margin:0;font-size:1.05rem;color:var(--danger)">Overdue Matters</h2>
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

  statusShort(st: string): string {
    return STATUS_SHORT[st as keyof typeof STATUS_SHORT] ?? st;
  }

  roleTitle(role: string): string {
    return ROLE_TITLES[role as Role] ?? ROLE_LABELS[role as Role] ?? role;
  }

  overdueCheck(status: string, dueDate: any): boolean {
    return isOverdue(status, dueDate);
  }

  queueLen(val: unknown): number {
    if (Array.isArray(val)) return val.length;
    if (typeof val === "number") return val;
    return 0;
  }
}
