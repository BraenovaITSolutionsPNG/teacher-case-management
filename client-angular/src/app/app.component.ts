import { Component } from "@angular/core";
import { RouterOutlet } from "@angular/router";

@Component({
  selector: "app-root",
  standalone: true,
  imports: [RouterOutlet],
  template: `
    <main style="padding:1rem">
      <h1>Teacher Case Management (MEAN)</h1>
      <router-outlet />
    </main>
  `,
})
export class AppComponent {}