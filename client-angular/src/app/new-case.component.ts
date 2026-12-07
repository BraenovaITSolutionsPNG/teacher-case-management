import { Component, signal } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { Router } from "@angular/router";
import { TrpcService } from "./trpc.service";

@Component({
  selector: "app-new-case",
  standalone: true,
  imports: [FormsModule],
  template: `
    <main style="padding:2rem;font-family:system-ui,sans-serif;max-width:720px;margin:auto">
      <h1>New case</h1>
      <form (ngSubmit)="submit()">
        <label>Teacher name<input [(ngModel)]="teacherName" name="teacherName" required /></label>
        <label>Province
          <select [(ngModel)]="province" name="province" required>
            <option value="NCD">NCD</option>
            <option value="Central">Central</option>
          </select>
        </label>
        <label>Matter type
          <select [(ngModel)]="matterType" name="matterType" required>
            <option value="DISCIPLINE">Discipline</option>
            <option value="PAY">Pay</option>
          </select>
        </label>
        <label>Summary<textarea [(ngModel)]="summary" name="summary" required rows="4"></textarea></label>
        <label>Due date<input [(ngModel)]="dueDate" name="dueDate" type="date" /></label>
        <button type="submit">Register</button>
      </form>
      @if (error()) { <p style="color:#dc2626">{{ error() }}</p> }
      @if (success()) { <p style="color:#16a34a">Case registered.</p> }
    </main>
  `,
  styles: [`label{display:block;margin:.75rem 0 .25rem} input,select,textarea{width:100%;padding:.6rem;border:1px solid #d1d5db;border-radius:8px;box-sizing:border-box} button{margin-top:1rem;padding:.7rem 1.2rem;border:none;border-radius:8px;background:#2563eb;color:#fff;cursor:pointer}`],
})
export class NewCaseComponent {
  teacherName = "";
  province = "NCD";
  matterType = "DISCIPLINE";
  summary = "";
  dueDate = "";
  error = signal<string | null>(null);
  success = signal(false);

  constructor(private trpc: TrpcService, private router: Router) {}

  async submit() {
    this.error.set(null);
    this.success.set(false);
    try {
      await (this.trpc.client as any).caseManagement.create.mutate({
        dateReceived: new Date().toISOString().slice(0, 10),
        province: this.province,
        teacherName: this.teacherName,
        matterType: this.matterType,
        matterSummary: this.summary,
        dueDate: this.dueDate || undefined,
      });
      this.success.set(true);
    } catch (e: any) {
      this.error.set(e?.message ?? "Failed to register case");
    }
  }
}