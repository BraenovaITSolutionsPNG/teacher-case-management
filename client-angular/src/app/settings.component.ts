import { Component, OnInit, signal } from "@angular/core";
import { DatePipe } from "@angular/common";
import { TrpcService } from "./trpc.service";
import { ROLE_DESCRIPTIONS, ROLE_TITLES, type Role } from "@shared/roles";
import { capabilitiesFor, capabilityLabel } from "@shared/access";

@Component({
  selector: "app-settings",
  standalone: true,
  imports: [DatePipe],
  template: `
    <main class="page-container" style="max-width:860px">
      <h1 style="margin:0 0 1rem;font-size:1.6rem">Account & Sessions</h1>

      @if (loading()) { <div class="card"><p style="margin:0;color:var(--muted)">Loading…</p></div> }
      @if (error()) { <div class="alert-error">{{ error() }}</div> }
      @if (notice()) { <div class="alert-success">{{ notice() }}</div> }

      @if (user()) {
        <section class="card" style="margin-bottom:1rem">
          <h2 style="margin:0 0 .5rem;font-size:1.1rem">Profile & Role</h2>
          <div style="font-size:1rem;font-weight:700">{{ user().name }}</div>
          <div style="color:var(--muted);font-size:.9rem">{{ user().email }}</div>
          <div style="margin-top:.6rem">
            <span class="badge">{{ roleTitle(user().role) }}</span>
          </div>
          <p style="margin:.6rem 0 0;font-size:.88rem;color:var(--muted)">{{ roleDescription(user().role) }}</p>

          <h3 style="margin:1rem 0 .4rem;font-size:.95rem">Permitted Actions</h3>
          <div style="display:flex;flex-wrap:wrap;gap:.4rem">
            @for (cap of userCaps(user().role); track cap) {
              <span class="badge">{{ capLabel(cap) }}</span>
            }
          </div>
        </section>

        <section class="card">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:.75rem">
            <h2 style="margin:0;font-size:1.1rem">Active Sessions</h2>
            <button class="btn btn-secondary btn-sm" (click)="revokeOthers()">Sign out other sessions</button>
          </div>
          @if (!sessions().length) {
            <p style="color:var(--muted);margin:0;font-size:.9rem">No active sessions listed.</p>
          } @else {
            <table class="data-table">
              <thead><tr><th>Created</th><th>User Agent</th><th></th></tr></thead>
              <tbody>
                @for (s of sessions(); track s.id) {
                  <tr>
                    <td style="font-size:.85rem">{{ s.createdAt | date:'dd MMM yyyy HH:mm' }}</td>
                    <td style="font-size:.82rem;color:var(--muted)">{{ s.userAgent || 'Browser session' }}</td>
                    <td><button class="btn btn-danger btn-sm" (click)="revoke(s.id)">Revoke</button></td>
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
export class SettingsComponent implements OnInit {
  loading = signal(true);
  user = signal<any>(null);
  sessions = signal<any[]>([]);
  error = signal<string | null>(null);
  notice = signal<string | null>(null);

  constructor(private trpc: TrpcService) {}

  async ngOnInit() {
    try {
      const [me, sess] = await Promise.all([
        (this.trpc.client as any).auth.me.query(),
        (this.trpc.client as any).auth.sessions.query().catch(() => []),
      ]);
      this.user.set(me);
      this.sessions.set(Array.isArray(sess) ? sess : []);
    } catch (e: any) {
      this.error.set(e?.message ?? "Failed to load profile");
    } finally {
      this.loading.set(false);
    }
  }

  roleTitle(r: string): string {
    return ROLE_TITLES[r as Role] ?? r;
  }

  roleDescription(r: string): string {
    return ROLE_DESCRIPTIONS[r as Role] ?? "";
  }

  userCaps(r: string) {
    return capabilitiesFor(r as Role);
  }

  capLabel(c: any): string {
    return capabilityLabel(c);
  }

  async revoke(id: string) {
    try {
      await (this.trpc.client as any).auth.revokeSession.mutate({ sessionId: id });
      this.sessions.set(this.sessions().filter((s) => s.id !== id));
      this.notice.set("Session revoked.");
    } catch (e: any) {
      this.error.set(e?.message ?? "Failed to revoke session");
    }
  }

  async revokeOthers() {
    try {
      await (this.trpc.client as any).auth.revokeOtherSessions.mutate();
      this.notice.set("Other sessions signed out.");
      const sess = await (this.trpc.client as any).auth.sessions.query().catch(() => []);
      this.sessions.set(Array.isArray(sess) ? sess : []);
    } catch (e: any) {
      this.error.set(e?.message ?? "Failed to revoke sessions");
    }
  }
}
