import { Component } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { Router } from "@angular/router";
import { SupabaseService } from "./supabase.service";

@Component({
  selector: "app-login",
  standalone: true,
  imports: [FormsModule],
  styles: [`
    :host { display:block; }
    .page { min-height:100vh; display:grid; grid-template-columns:1fr 1fr; background:linear-gradient(135deg,#1e3a8a,#1d4ed8 50%,#2563eb); color:#fff; font-family:system-ui,sans-serif; }
    .panel { padding:3rem; display:flex; flex-direction:column; justify-content:space-between; }
    .brand { font-size:2rem; font-weight:700; letter-spacing:-.02em; }
    .promise { max-width:28rem; font-size:1.1rem; line-height:1.6; opacity:.9; }
    .cardwrap { display:flex; align-items:center; justify-content:center; padding:2rem; background:#f5f7fb; }
    .card { width:100%; max-width:400px; background:#fff; border-radius:16px; padding:2rem; color:#111827; box-shadow:0 20px 50px rgba(0,0,0,.12); }
    .card h1 { margin:0 0 1.5rem; font-size:1.5rem; }
    label { display:block; margin:.75rem 0 .25rem; font-size:.9rem; color:#374151; font-weight:500; }
    input { width:100%; padding:.65rem .8rem; border:1px solid #d1d5db; border-radius:10px; font-size:1rem; box-sizing:border-box; }
    input:focus { outline:none; border-color:#2563eb; box-shadow:0 0 0 3px rgba(37,99,235,.15); }
    button { margin-top:1.5rem; width:100%; padding:.75rem; border:none; border-radius:10px; background:#2563eb; color:#fff; font-size:1rem; font-weight:600; cursor:pointer; }
    button:hover { background:#1d4ed8; }
    .err { color:#dc2626; margin-top:.75rem; font-size:.9rem; }
    .foot { font-size:.8rem; opacity:.7; }
    @media (max-width:768px){ .page{grid-template-columns:1fr;} .panel{display:none;} }
  `],
  template: `
    <div class="page">
      <section class="panel">
        <div class="brand">TSC</div>
        <p class="promise">Provincial Matters case management for the Teachers Service Commission.</p>
        <div class="foot">© PNG-Teachers Service Commission 2026</div>
      </section>
      <section class="cardwrap">
        <div class="card">
          <h1>Sign in</h1>
          <form (ngSubmit)="signIn()">
            <label>Email<input [(ngModel)]="email" name="email" type="email" required placeholder="j.kumul@education.gov.pg" /></label>
            <label>Password<input [(ngModel)]="password" name="password" type="password" required /></label>
            <button type="submit">Sign in</button>
          </form>
          @if (error) { <p class="err">{{ error }}</p> }
        </div>
      </section>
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