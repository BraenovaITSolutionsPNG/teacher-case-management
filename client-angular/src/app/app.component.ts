import { Component, signal } from "@angular/core";
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from "@angular/router";
import { filter } from "rxjs/operators";
import { SupabaseService } from "./supabase.service";

@Component({
  selector: "app-root",
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  styles: [`
    nav a.active { color: #fff !important; font-weight: 600; text-decoration: underline !important; }
  `],
  template: `
    @if (!isLoginRoute()) {
      <header style="display:flex;align-items:center;justify-content:space-between;gap:1rem;padding:.75rem 1.5rem;background:#0b2a6f;color:#fff;font-family:system-ui,sans-serif;flex-wrap:wrap">
        <div style="display:flex;align-items:center;gap:1.25rem;flex-wrap:wrap">
          <a routerLink="/home" style="color:#fff;font-weight:700;text-decoration:none;font-size:1.05rem">Teacher Case Management</a>
          <nav style="display:flex;gap:.9rem;flex-wrap:wrap;font-size:.92rem">
            <a routerLink="/home" routerLinkActive="active" style="color:#dbeafe;text-decoration:none">Overview</a>
            <a routerLink="/cases" routerLinkActive="active" style="color:#dbeafe;text-decoration:none">Cases</a>
            <a routerLink="/new-case" routerLinkActive="active" style="color:#dbeafe;text-decoration:none">New case</a>
            <a routerLink="/reports" routerLinkActive="active" style="color:#dbeafe;text-decoration:none">Reports</a>
            <a routerLink="/admin" routerLinkActive="active" style="color:#dbeafe;text-decoration:none">Admin</a>
            <a routerLink="/settings" routerLinkActive="active" style="color:#dbeafe;text-decoration:none">Settings</a>
            <a routerLink="/guide" routerLinkActive="active" style="color:#dbeafe;text-decoration:none">Guide</a>
          </nav>
        </div>
        <button (click)="signOut()" style="padding:.45rem .9rem;border:none;border-radius:6px;background:#dc2626;color:#fff;cursor:pointer;font-size:.875rem;font-weight:500">Sign out</button>
      </header>
    }
    <router-outlet />
  `,
})
export class AppComponent {
  isLoginRoute = signal(true);

  constructor(private supabase: SupabaseService, private router: Router) {
    this.updateRouteState(this.router.url);
    this.router.events
      .pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd))
      .subscribe((e) => this.updateRouteState(e.urlAfterRedirects));
  }

  private updateRouteState(url: string) {
    const path = url.split("?")[0];
    this.isLoginRoute.set(path === "" || path === "/" || path === "/login");
  }

  async signOut() {
    await this.supabase.client.auth.signOut();
    this.router.navigate(["/"]);
  }
}