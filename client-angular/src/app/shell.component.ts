import { Component } from "@angular/core";
import { RouterLink, RouterOutlet } from "@angular/router";

@Component({
  selector: "app-shell",
  standalone: true,
  imports: [RouterLink, RouterOutlet],
  styles: [`
    .shell { display:grid; grid-template-columns:240px 1fr; min-height:100vh; font-family:system-ui,sans-serif; }
    .side { background:#0f172a; color:#e2e8f0; padding:1.5rem 1rem; display:flex; flex-direction:column; gap:.25rem; }
    .brand { font-size:1.1rem; font-weight:700; color:#fff; margin-bottom:1.5rem; padding-left:.5rem; }
    .side a { color:#cbd5e1; text-decoration:none; padding:.6rem .75rem; border-radius:8px; font-size:.95rem; }
    .side a:hover { background:#1e293b; color:#fff; }
    .side a.active { background:#2563eb; color:#fff; }
    .main { background:#f5f7fb; padding:2rem; overflow:auto; }
    @media (max-width:768px){ .shell{grid-template-columns:1fr;} .side{flex-direction:row;flex-wrap:wrap;} }
  `],
  template: `
    <div class="shell">
      <aside class="side">
        <div class="brand">TSC Case Mgmt</div>
        <a routerLink="/home" routerLinkActive="active">Home</a>
        <a routerLink="/cases" routerLinkActive="active">Case register</a>
        <a routerLink="/new-case" routerLinkActive="active">New case</a>
        <a routerLink="/reports" routerLinkActive="active">Reports</a>
        <a routerLink="/admin" routerLinkActive="active">Admin</a>
        <a routerLink="/settings" routerLinkActive="active">Settings</a>
        <a routerLink="/guide" routerLinkActive="active">Guide</a>
        <a routerLink="/" style="margin-top:auto;color:#94a3b8">Sign out</a>
      </aside>
      <main class="main"><router-outlet /></main>
    </div>
  `,
})
export class ShellComponent {}
