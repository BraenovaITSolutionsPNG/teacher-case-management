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
    .page { min-height:100vh; display:grid; grid-template-columns:1.1fr 1fr; font-family:system-ui,sans-serif; }
    .panel { position:relative; overflow:hidden; color:#fff; display:flex; flex-direction:column; justify-content:space-between; padding:3rem; background:linear-gradient(140deg,#0b2a6f,#1d4ed8 55%,#2563eb); }
    .panel::before { content:""; position:absolute; inset:0; background:url('/login-bg/added-img.webp') center/cover; opacity:.18; mix-blend-mode:overlay; }
    .panel > * { position:relative; z-index:1; }
    .marks { display:flex; gap:1rem; align-items:center; }
    .marks img { height:56px; width:auto; filter:drop-shadow(0 4px 12px rgba(0,0,0,.3)); }
    .brand { font-size:2.2rem; font-weight:800; letter-spacing:-.03em; margin-top:.5rem; }
    .promise { max-width:30rem; font-size:1.15rem; line-height:1.6; opacity:.92; margin-top:1.5rem; }
    .promise strong { color:#93c5fd; }
    .foot { font-size:.85rem; opacity:.7; }
    .cardwrap { display:flex; align-items:center; justify-content:center; padding:2rem; background:#f5f7fb; }
    .card { width:100%; max-width:420px; background:#fff; border-radius:20px; padding:2.25rem; color:#111827; box-shadow:0 24px 60px rgba(15,23,42,.12); }
    .cardhead { display:flex; align-items:center; gap:.75rem; margin-bottom:1.5rem; }
    .cardhead img { height:44px; width:auto; }
    .cardhead h1 { margin:0; font-size:1.5rem; }
    label { display:block; margin:.9rem 0 .3rem; font-size:.9rem; color:#374151; font-weight:500; }
    input { width:100%; padding:.7rem .85rem; border:1px solid #d1d5db; border-radius:10px; font-size:1rem; box-sizing:border-box; transition:border-color .15s,box-shadow .15s; }
    input:focus { outline:none; border-color:#2563eb; box-shadow:0 0 0 3px rgba(37,99,235,.15); }
    button { margin-top:1.5rem; width:100%; padding:.75rem; border:none; border-radius:10px; background:#2563eb; color:#fff; font-size:1rem; font-weight:600; cursor:pointer; transition:background .15s; }
    button:hover { background:#1d4ed8; }
    .err { color:#dc2626; margin-top:.75rem; font-size:.9rem; }
    .meta { margin-top:1rem; font-size:.8rem; color:#6b7280; text-align:center; }
    @media (max-width:820px){ .page{grid-template-columns:1fr;} .panel{min-height:220px;padding:2rem;} .promise{font-size:1rem;} }
  `],
  template: `
    <div class="page">
      <section class="panel">
        <div class="marks">
          <img src="/logos/National_emblem_of_Papua_New_Guinea.png" alt="National emblem" />
          <img src="/logos/tsc-logo.png" alt="TSC logo" />
        </div>
        <div>
          <div class="brand">Teacher Case Management</div>
          <p class="promise">
            The <strong>Provincial Matters</strong> register for the Teachers Service Commission —
            track every matter from receipt to closure, with the manual's rules enforced on the server.
          </p>
        </div>
        <div class="foot">© PNG-Teachers Service Commission 2026</div>
      </section>
      <section class="cardwrap">
        <div class="card">
          <div class="cardhead">
            <img src="/app-logo.webp" alt="TSC" />
            <h1>Sign in</h1>
          </div>
          <form (ngSubmit)="signIn()">
            <label>Email<input [(ngModel)]="email" name="email" type="email" required placeholder="j.kumul@education.gov.pg" /></label>
            <label>Password<input [(ngModel)]="password" name="password" type="password" required /></label>
            <button type="submit">Sign in</button>
          </form>
          @if (error) { <p class="err">{{ error }}</p> }
          <p class="meta">Accounts are issued by the platform administrator.</p>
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