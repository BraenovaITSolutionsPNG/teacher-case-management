import { Component, OnInit, signal } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { TrpcService } from "./trpc.service";

@Component({
  selector: "app-admin",
  standalone: true,
  imports: [FormsModule],
  styles: [`
    :host { display:block; }
    .wrap { max-width:1100px; margin:2rem auto; padding:0 1rem; font-family:system-ui,sans-serif; }
    h1 { margin:0 0 1.5rem; }
    .card { background:#fff; border:1px solid #e5e7eb; border-radius:12px; padding:1.5rem; box-shadow:0 4px 12px rgba(0,0,0,.04); }
    table { width:100%; border-collapse:collapse; margin-top:1rem; }
    th,td { text-align:left; padding:.75rem; border-bottom:1px solid #e5e7eb; }
    th { background:#f3f4f6; font-size:.85rem; text-transform:uppercase; color:#6b7280; }
    .btn { padding:.5rem 1rem; border:none; border-radius:8px; background:#2563eb; color:#fff; cursor:pointer; font-weight:600; }
    .btn:hover { background:#1d4ed8; }
    .form { display:grid; gap:.75rem; margin-top:1.5rem; }
    .form input,.form select { padding:.6rem .75rem; border:1px solid #d1d5db; border-radius:8px; width:100%; box-sizing:border-box; }
    .err { color:#dc2626; margin-top:.75rem; }
    .ok { color:#16a34a; margin-top:.75rem; }
  `],
  template: `
    <div class="wrap">
      <h1>Admin — Users</h1>
      @if (loading()) { <p>Loading…</p> }
      @if (error()) { <p class="err">{{ error() }}</p> }
      <div class="card">
        <button class="btn" (click)="showForm.set(!showForm())">{{ showForm() ? 'Cancel' : 'New user' }}</button>
        @if (showForm()) {
          <form class="form" (ngSubmit)="createUser()">
            <input [(ngModel)]="name" name="name" placeholder="Full name" required />
            <input [(ngModel)]="email" name="email" type="email" placeholder="Email" required />
            <input [(ngModel)]="username" name="username" placeholder="Username (optional)" />
            <select [(ngModel)]="role" name="role">
              <option value="staff">staff</option>
              <option value="assistant">assistant</option>
              <option value="commissioner">commissioner</option>
              <option value="admin">admin</option>
              <option value="super_admin">super_admin</option>
            </select>
            <input [(ngModel)]="password" name="password" type="password" placeholder="Password (optional)" />
            <button class="btn" type="submit">Create</button>
          </form>
          @if (createMsg()) { <p class="ok">{{ createMsg() }}</p> }
          @if (createErr()) { <p class="err">{{ createErr() }}</p> }
        }
        @if (users().length) {
          <table>
            <thead><tr><th>Name</th><th>Email</th><th>Role</th></tr></thead>
            <tbody>
              @for (u of users(); track u.id) {
                <tr><td>{{ u.name }}</td><td>{{ u.email }}</td><td>{{ u.role }}</td></tr>
              }
            </tbody>
          </table>
        }
      </div>
    </div>
  `,
})
export class AdminComponent implements OnInit {
  loading = signal(true);
  error = signal<string | null>(null);
  users = signal<any[]>([]);
  showForm = signal(false);
  name = "";
  email = "";
  username = "";
  role = "staff";
  password = "";
  createMsg = signal<string | null>(null);
  createErr = signal<string | null>(null);

  constructor(private trpc: TrpcService) {}

  async ngOnInit() {
    await this.load();
  }

  async load() {
    this.loading.set(true);
    this.error.set(null);
    try { this.users.set(await (this.trpc.client as any).admin.users.list.query()); }
    catch (e: any) { this.error.set(e?.message ?? "Failed to load users"); }
    finally { this.loading.set(false); }
  }

  async createUser() {
    this.createMsg.set(null);
    this.createErr.set(null);
    try {
      await (this.trpc.client as any).admin.users.create.mutate({
        name: this.name,
        email: this.email,
        username: this.username || undefined,
        role: this.role,
        password: this.password || undefined,
      });
      this.createMsg.set("User created.");
      this.name = ""; this.email = ""; this.username = ""; this.password = "";
      await this.load();
    } catch (e: any) {
      this.createErr.set(e?.message ?? "Failed to create user");
    }
  }
}
