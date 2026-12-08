import { Component, OnInit, signal } from "@angular/core";
import { DatePipe } from "@angular/common";
import { FormsModule } from "@angular/forms";
import { RouterLink } from "@angular/router";
import { TrpcService } from "./trpc.service";
import { ROLE_VALUES, ROLE_LABELS, type Role } from "@shared/roles";
import { can } from "@shared/access";
import { STATUS_VALUES } from "@shared/statuses";

type AdminTab = "users" | "oversight" | "audit";

@Component({
  selector: "app-admin",
  standalone: true,
  imports: [FormsModule, DatePipe, RouterLink],
  template: `
    <main class="page-container">
      <h1 style="margin:0 0 .25rem;font-size:1.6rem">Administration & Oversight</h1>
      <p style="margin:0 0 1rem;color:var(--muted);font-size:.9rem">
        Manage officer accounts and roles, oversee all matters, and inspect the audit trail.
      </p>

      @if (error()) { <div class="alert-error">{{ error() }}</div> }
      @if (notice()) { <div class="alert-success">{{ notice() }}</div> }

      @if (stats()) {
        <div class="grid-stats" style="margin-bottom:1rem">
          <div class="card"><div class="stat-label">Total Users</div><div class="stat-value">{{ stats().users ?? stats().totalUsers ?? 0 }}</div></div>
          <div class="card"><div class="stat-label">Total Cases</div><div class="stat-value">{{ stats().cases ?? stats().totalCases ?? 0 }}</div></div>
          <div class="card"><div class="stat-label">Audit Events</div><div class="stat-value">{{ stats().events ?? stats().totalEvents ?? 0 }}</div></div>
        </div>
      }

      <div class="tabs">
        @if (hasCap('platform:users')) {
          <button class="tab-btn" [class.active]="tab() === 'users'" (click)="selectTab('users')">Users & Roles</button>
        }
        @if (hasCap('platform:oversight')) {
          <button class="tab-btn" [class.active]="tab() === 'oversight'" (click)="selectTab('oversight')">Case Oversight</button>
        }
        @if (hasCap('platform:audit')) {
          <button class="tab-btn" [class.active]="tab() === 'audit'" (click)="selectTab('audit')">Audit Trail</button>
        }
      </div>

      <!-- USERS TAB -->
      @if (tab() === 'users' && hasCap('platform:users')) {
        <div style="display:grid;grid-template-columns:1fr 340px;gap:1rem;align-items:start">
          <section class="card" style="padding:0;overflow-x:auto">
            <table class="data-table">
              <thead><tr><th>Officer</th><th>Role</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>
                @for (u of users(); track u.id) {
                  <tr>
                    <td>
                      <div style="font-weight:600">{{ u.name }}</div>
                      <div style="font-size:.8rem;color:var(--muted)">{{ u.email }}</div>
                    </td>
                    <td>
                      <select [ngModel]="u.role" (ngModelChange)="changeRole(u.id, $event)" style="padding:.35rem;border:1px solid #d1d5db;border-radius:6px">
                        @for (r of roles; track r) { <option [value]="r">{{ roleLabel(r) }}</option> }
                      </select>
                    </td>
                    <td>
                      <span class="badge" [class.badge-ok]="u.isActive" [class.badge-overdue]="!u.isActive">
                        {{ u.isActive ? 'Active' : 'Inactive' }}
                      </span>
                    </td>
                    <td style="display:flex;gap:.4rem;flex-wrap:wrap">
                      <button class="btn btn-secondary btn-sm" (click)="toggleActive(u)">{{ u.isActive ? 'Deactivate' : 'Activate' }}</button>
                      <button class="btn btn-secondary btn-sm" (click)="sendReset(u.id)">Reset Link</button>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </section>

          <section class="card">
            <h2 style="margin:0 0 .75rem;font-size:1.05rem">Provision Officer Account</h2>
            <form (ngSubmit)="createUser()">
              <div class="form-field"><label>Full Name *</label><input [(ngModel)]="newUser.name" name="uName" required /></div>
              <div class="form-field"><label>Email *</label><input [(ngModel)]="newUser.email" name="uEmail" type="email" required /></div>
              <div class="form-field"><label>Username (optional)</label><input [(ngModel)]="newUser.username" name="uUsername" /></div>
              <div class="form-field">
                <label>Role *</label>
                <select [(ngModel)]="newUser.role" name="uRole">
                  @for (r of roles; track r) { <option [value]="r">{{ roleLabel(r) }}</option> }
                </select>
              </div>
              <div class="form-field"><label>Password (min 10 chars, optional)</label><input [(ngModel)]="newUser.password" name="uPassword" type="password" /></div>
              <button type="submit" class="btn btn-primary">Create Account</button>
            </form>
          </section>
        </div>
      }

      <!-- OVERSIGHT TAB -->
      @if (tab() === 'oversight' && hasCap('platform:oversight')) {
        <section class="card" style="padding:0;overflow-x:auto">
          <table class="data-table">
            <thead><tr><th>Case No.</th><th>Teacher</th><th>Assigned Officer</th><th>Status</th></tr></thead>
            <tbody>
              @for (c of oversightCases(); track c.id) {
                <tr>
                  <td><a [routerLink]="['/cases', c.id]" style="color:var(--primary);font-weight:600">{{ c.caseNumber }}</a></td>
                  <td>{{ c.teacherName }}</td>
                  <td>
                    <select [ngModel]="c.assignedOfficerId" (ngModelChange)="reassignCase(c.id, $event)" style="padding:.35rem;border:1px solid #d1d5db;border-radius:6px">
                      @for (o of officers(); track o.id) { <option [ngValue]="o.id">{{ o.name }}</option> }
                    </select>
                  </td>
                  <td>
                    <select [ngModel]="c.status" (ngModelChange)="setCaseStatus(c.id, $event)" style="padding:.35rem;border:1px solid #d1d5db;border-radius:6px">
                      @for (s of statuses; track s) { <option [value]="s">{{ s }}</option> }
                    </select>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </section>
      }

      <!-- AUDIT TAB -->
      @if (tab() === 'audit' && hasCap('platform:audit')) {
        <section class="card" style="padding:0;overflow-x:auto">
          <table class="data-table">
            <thead><tr><th>When</th><th>Actor</th><th>Event</th><th>Case</th><th>Note</th></tr></thead>
            <tbody>
              @for (ev of auditRows(); track ev.id) {
                <tr>
                  <td style="white-space:nowrap;font-size:.82rem">{{ ev.createdAt | date:'dd MMM yyyy HH:mm' }}</td>
                  <td>{{ ev.actorName }}</td>
                  <td><span class="badge">{{ ev.eventType }}</span></td>
                  <td>{{ ev.caseNumber || ev.caseId }}</td>
                  <td style="font-size:.86rem">{{ ev.note }}</td>
                </tr>
              }
            </tbody>
          </table>
        </section>
      }
    </main>
  `,
})
export class AdminComponent implements OnInit {
  tab = signal<AdminTab>("users");
  me = signal<any>(null);
  stats = signal<any>(null);
  users = signal<any[]>([]);
  oversightCases = signal<any[]>([]);
  officers = signal<any[]>([]);
  auditRows = signal<any[]>([]);
  error = signal<string | null>(null);
  notice = signal<string | null>(null);

  roles = ROLE_VALUES;
  statuses = STATUS_VALUES;
  newUser = { name: "", email: "", username: "", role: "staff" as Role, password: "" };

  constructor(private trpc: TrpcService) {}

  async ngOnInit() {
    this.me.set(await (this.trpc.client as any).auth.me.query());
    if (this.hasCap("platform:stats")) {
      this.stats.set(await (this.trpc.client as any).admin.stats.query().catch(() => null));
    }
    if (this.hasCap("platform:users")) {
      this.selectTab("users");
    } else if (this.hasCap("platform:oversight")) {
      this.selectTab("oversight");
    } else if (this.hasCap("platform:audit")) {
      this.selectTab("audit");
    }
  }

  hasCap(cap: any): boolean {
    return can(this.me()?.role as Role, cap);
  }

  roleLabel(r: string): string {
    return ROLE_LABELS[r as Role] ?? r;
  }

  async selectTab(t: AdminTab) {
    this.tab.set(t);
    this.error.set(null);
    try {
      if (t === "users") {
        this.users.set(await (this.trpc.client as any).admin.users.list.query());
      } else if (t === "oversight") {
        const [casesRes, officerRes] = await Promise.all([
          (this.trpc.client as any).admin.cases.list.query({ limit: 50, offset: 0 }),
          (this.trpc.client as any).admin.officers.query(),
        ]);
        this.oversightCases.set(casesRes?.rows ?? casesRes ?? []);
        this.officers.set(officerRes ?? []);
      } else if (t === "audit") {
        const res = await (this.trpc.client as any).admin.audit.list.query({ limit: 50, offset: 0 });
        this.auditRows.set(res?.rows ?? res ?? []);
      }
    } catch (e: any) {
      this.error.set(e?.message ?? "Failed to load admin data");
    }
  }

  async createUser() {
    this.error.set(null);
    this.notice.set(null);
    try {
      await (this.trpc.client as any).admin.users.create.mutate({
        name: this.newUser.name.trim(),
        email: this.newUser.email.trim(),
        username: this.newUser.username.trim() || undefined,
        role: this.newUser.role,
        password: this.newUser.password.trim() || undefined,
      });
      this.newUser = { name: "", email: "", username: "", role: "staff", password: "" };
      this.notice.set("Account created.");
      await this.selectTab("users");
    } catch (e: any) {
      this.error.set(e?.message ?? "Failed to create account");
    }
  }

  async changeRole(id: number, role: Role) {
    try {
      await (this.trpc.client as any).admin.users.setRole.mutate({ id, role });
      this.notice.set("Role updated.");
      await this.selectTab("users");
    } catch (e: any) {
      this.error.set(e?.message ?? "Failed to update role");
    }
  }

  async toggleActive(u: any) {
    try {
      await (this.trpc.client as any).admin.users.setActive.mutate({ id: u.id, isActive: !u.isActive });
      this.notice.set("Account status updated.");
      await this.selectTab("users");
    } catch (e: any) {
      this.error.set(e?.message ?? "Failed to update status");
    }
  }

  async sendReset(id: number) {
    try {
      await (this.trpc.client as any).admin.users.sendResetLink.mutate({ id });
      this.notice.set("Password reset link generated.");
    } catch (e: any) {
      this.error.set(e?.message ?? "Failed to generate reset link");
    }
  }

  async reassignCase(caseId: number, officerId: number) {
    try {
      await (this.trpc.client as any).admin.cases.reassign.mutate({ caseId, officerId });
      this.notice.set("Case reassigned.");
    } catch (e: any) {
      this.error.set(e?.message ?? "Failed to reassign case");
    }
  }

  async setCaseStatus(caseId: number, status: string) {
    try {
      await (this.trpc.client as any).admin.cases.setStatus.mutate({ caseId, status });
      this.notice.set("Case status updated.");
    } catch (e: any) {
      this.error.set(e?.message ?? "Failed to update status");
    }
  }
}
