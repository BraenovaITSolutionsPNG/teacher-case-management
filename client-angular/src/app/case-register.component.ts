import { Component, OnInit, signal } from "@angular/core";
import { RouterLink } from "@angular/router";
import { TrpcService } from "./trpc.service";

@Component({
  selector: "app-case-register",
  standalone: true,
  imports: [RouterLink],
  template: `
    <main style="padding:2rem;font-family:system-ui,sans-serif;max-width:1100px;margin:auto">
      <h1>Case register</h1>
      @if (loading()) { <p>Loading…</p> }
      @if (error()) { <p style="color:#dc2626">{{ error() }}</p> }
      @if (rows().length) {
        <table style="width:100%;border-collapse:collapse;margin-top:1rem;background:#fff;border-radius:12px;overflow:hidden">
          <thead style="background:#f3f4f6">
            <tr>
              <th style="text-align:left;padding:.75rem">Case no.</th>
              <th style="text-align:left;padding:.75rem">Title</th>
              <th style="text-align:left;padding:.75rem">Status</th>
              <th style="text-align:left;padding:.75rem">Province</th>
            </tr>
          </thead>
          <tbody>
            @for (r of rows(); track r.id) {
              <tr style="border-top:1px solid #e5e7eb">
                <td style="padding:.75rem"><a [routerLink]="['/cases', r.id]" style="color:#2563eb">{{ r.caseNumber }}</a></td>
                <td style="padding:.75rem">{{ r.title }}</td>
                <td style="padding:.75rem">{{ r.status }}</td>
                <td style="padding:.75rem">{{ r.province }}</td>
              </tr>
            }
          </tbody>
        </table>
      }
      @if (!loading() && !rows().length && !error()) { <p>No cases found.</p> }
    </main>
  `,
})
export class CaseRegisterComponent implements OnInit {
  loading = signal(true);
  error = signal<string | null>(null);
  rows = signal<any[]>([]);

  constructor(private trpc: TrpcService) {}

  async ngOnInit() {
    try {
      const page: any = await (this.trpc.client as any).caseManagement.list.query({});
      this.rows.set(page?.rows ?? page ?? []);
    } catch (e: any) {
      this.error.set(e?.message ?? "Failed to load cases");
    } finally {
      this.loading.set(false);
    }
  }
}