import { Component } from "@angular/core";
import { Router } from "@angular/router";
import { SupabaseService } from "./supabase.service";

@Component({
  selector: "app-root",
  standalone: true,
  template: `
    <main style="padding:2rem;font-family:system-ui,sans-serif;max-width:720px;margin:auto">
      <h1>Welcome</h1>
      <p>You are signed in to Teacher Case Management.</p>
      <button (click)="signOut()" style="padding:.6rem 1.2rem;border:none;border-radius:8px;background:#dc2626;color:#fff;cursor:pointer">Sign out</button>
    </main>
  `,
})
export class AppComponent {
  constructor(private supabase: SupabaseService, private router: Router) {}
  async signOut() {
    await this.supabase.client.auth.signOut();
    this.router.navigate(["/"]);
  }
}