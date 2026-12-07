import { Component } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { Router } from "@angular/router";
import { SupabaseService } from "./supabase.service";

@Component({
  selector: "app-login",
  standalone: true,
  imports: [FormsModule],
  styles: [`
    .wrap { min-height:100vh; display:flex; align-items:center; justify-content:center; background:#f5f7fb; font-family:system-ui,sans-serif; }
    .card { width:100%; max-width:420px; background:#fff; border:1px solid #e5e7eb; border-radius:12px; padding:2rem; box-shadow:0 10px 30px rgba(0,0,0,.06); }
    h1 { margin:0 0 1.25rem; font-size:1.5rem; color:#111827; }
    label { display:block; margin:.75rem 0 .25rem; font-size:.9rem; color:#374151; }
    input { width:100%; padding:.6rem .75rem; border:1px solid #d1d5db; border-radius:8px; font-size:1rem; }
    input:focus { outline:none; border-color:#2563eb; box-shadow:0 0 0 3px rgba(37,99,235,.15); }
    button { margin-top:1.25rem; width:100%; padding:.7rem; border:none; border-radius:8px; background:#2563eb; color:#fff; font-size:1rem; font-weight:600; cursor:pointer; }
    button:hover { background:#1d4ed8; }
    .err { color:#dc2626; margin-top:.75rem; font-size:.9rem; }
  `],
  template: `
    <div class="wrap">
      <div class="card">
        <h1>Sign in</h1>
        <form (ngSubmit)="signIn()">
          <label>Email<input [(ngModel)]="email" name="email" type="email" required /></label>
          <label>Password<input [(ngModel)]="password" name="password" type="password" required /></label>
          <button type="submit">Sign in</button>
        </form>
        @if (error) { <p class="err">{{ error }}</p> }
      </div>
    </div>
  `,
})
export class LoginComponent {
  email = "";
  password = "";
  error = "";
  constructor(private supabase: SupabaseService, private router: Router) {}
  async signIn() {
    this.error = "";
    const { error } = await this.supabase.client.auth.signInWithPassword({
      email: this.email,
      password: this.password,
    });
    if (error) {
      this.error = error.message;
      return;
    }
    this.router.navigate(["/home"]);
  }
}