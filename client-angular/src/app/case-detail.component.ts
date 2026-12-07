import { Component, OnInit, signal } from "@angular/core";
import { ActivatedRoute } from "@angular/router";
import { TrpcService } from "./trpc.service";

@Component({
  selector: "app-case-detail",
  standalone: true,
  template: `
    <main style="padding:2rem;font-family:system-ui,sans-serif;max-width:900px;margin:auto">
      <h1>Case detail</h1>
      @if (loading()) { <p>Loading…</p> }
      @if (error()) { <p style="color:#dc2626">{{ error() }}</p> }
      @if (c()) {
        <div style="background:#fff;border:1px solid #e5e7eb;border-radius:12px;padding:1.5rem;margin-top:1rem">
          <div><strong>Case no.</strong> {{ c().caseNumber }}</div>
          <div><strong>Title</strong> {{ c().title }}</div>
          <div><strong>Status</strong> {{ c().status }}</div>
          <div><strong>Province</strong> {{ c().province }}</div>
          <div><strong>Teacher</strong> {{ c().teacherName }}</div>
          <div><strong>Matter type</strong> {{ c().matterType }}</div>
          <div><strong>Summary</strong> {{ c().matterSummary }}</div>
        </div>
      }
    </main>
  `,
})
export class CaseDetailComponent implements OnInit {
  loading = signal(true);
  error = signal<string | null>(null);
  c = signal<any>(null);

  constructor(private route: ActivatedRoute, private trpc: TrpcService) {}

  async ngOnInit() {
    const id = this.route.snapshot.paramMap.get("id");
    if (!id) { this.error.set("Missing case id"); this.loading.set(false); return; }
    try {
      const row: any = await (this.trpc.client as any).caseManagement.getById.query({ id });
      this.c.set(row);
    } catch (e: any) {
      this.error.set(e?.message ?? "Failed to load case");
    } finally {
      this.loading.set(false);
    }
  }
}