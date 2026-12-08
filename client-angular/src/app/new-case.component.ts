import { Component, OnInit, signal } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { Router, RouterLink } from "@angular/router";
import { TrpcService } from "./trpc.service";
import { matterTypeValues, provinceValues } from "@shared/matters";

@Component({
  selector: "app-new-case",
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <main class="page-container" style="max-width:820px">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:1rem">
        <div>
          <h1 style="margin:0;font-size:1.6rem">Register New Teacher Matter</h1>
          <p style="margin:.2rem 0 0;color:var(--muted);font-size:.9rem">
            Generates a unique reference (PM / Province / Year / Seq) and logs intake (§1, §9, §17).
          </p>
        </div>
        <a routerLink="/cases" class="btn btn-secondary">Back to Register</a>
      </div>

      <section class="card">
        <form (ngSubmit)="submit()">
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:1rem">
            <div class="form-field">
              <label>Date Received *</label>
              <input [(ngModel)]="dateReceived" name="dateReceived" type="date" required />
            </div>
            <div class="form-field">
              <label>Province *</label>
              <select [(ngModel)]="province" name="province" required>
                @for (p of provinces; track p) {
                  <option [value]="p">{{ p }}</option>
                }
              </select>
            </div>
            <div class="form-field">
              <label>Matter Category (§3) *</label>
              <select [(ngModel)]="matterType" name="matterType" required>
                @for (m of matterTypes; track m) {
                  <option [value]="m">{{ m }}</option>
                }
              </select>
            </div>
          </div>

          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:1rem">
            <div class="form-field">
              <label>Teacher Name *</label>
              <input [(ngModel)]="teacherName" name="teacherName" required minlength="2" placeholder="e.g. Mary Kila" />
            </div>
            <div class="form-field">
              <label>Employee Reference</label>
              <input [(ngModel)]="employeeReference" name="employeeReference" placeholder="e.g. EMP-10429" />
            </div>
            <div class="form-field">
              <label>Priority</label>
              <select [(ngModel)]="priority" name="priority">
                <option value="normal">Normal</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>
          </div>

          <div class="form-field">
            <label>Matter Summary *</label>
            <textarea [(ngModel)]="matterSummary" name="matterSummary" required minlength="8" rows="4" placeholder="Describe the teacher's application, complaint, query, or request (min 8 characters)…"></textarea>
          </div>

          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:1rem">
            <div class="form-field">
              <label>Assigned Officer</label>
              <input [(ngModel)]="assignedOfficerName" name="assignedOfficerName" list="officerList" placeholder="Select or type officer name" />
              <datalist id="officerList">
                @for (o of officers(); track o) {
                  <option [value]="o"></option>
                }
              </datalist>
            </div>
            <div class="form-field">
              <label>Due Date</label>
              <input [(ngModel)]="dueDate" name="dueDate" type="date" />
            </div>
          </div>

          <div class="form-field">
            <label>Initial Action Required (§17 Golden Rule)</label>
            <textarea [(ngModel)]="actionRequired" name="actionRequired" rows="2" placeholder="Record the next concrete action required before progressing beyond NEW…"></textarea>
          </div>

          @if (error()) { <div class="alert-error">{{ error() }}</div> }

          <div style="display:flex;gap:.75rem;align-items:center;margin-top:1rem">
            <button type="submit" class="btn btn-primary" [disabled]="submitting()">
              {{ submitting() ? "Registering…" : "Register Matter" }}
            </button>
            <a routerLink="/cases" class="btn btn-secondary">Cancel</a>
          </div>
        </form>
      </section>
    </main>
  `,
})
export class NewCaseComponent implements OnInit {
  dateReceived = new Date().toISOString().slice(0, 10);
  province: string = provinceValues[0];
  matterType: string = matterTypeValues[0];
  teacherName = "";
  employeeReference = "";
  matterSummary = "";
  assignedOfficerName = "";
  actionRequired = "";
  dueDate = "";
  priority: "normal" | "urgent" = "normal";

  provinces = provinceValues;
  matterTypes = matterTypeValues;
  officers = signal<string[]>([]);
  submitting = signal(false);
  error = signal<string | null>(null);

  constructor(private trpc: TrpcService, private router: Router) {}

  async ngOnInit() {
    try {
      const list = await (this.trpc.client as any).caseManagement.officerNames.query();
      if (Array.isArray(list)) this.officers.set(list);
    } catch {
      // Optional autocomplete list
    }
  }

  async submit() {
    this.error.set(null);
    this.submitting.set(true);
    try {
      const created: any = await (this.trpc.client as any).caseManagement.create.mutate({
        dateReceived: this.dateReceived,
        province: this.province,
        teacherName: this.teacherName.trim(),
        employeeReference: this.employeeReference.trim() || undefined,
        matterType: this.matterType,
        matterSummary: this.matterSummary.trim(),
        assignedOfficerName: this.assignedOfficerName.trim() || undefined,
        actionRequired: this.actionRequired.trim() || undefined,
        dueDate: this.dueDate || undefined,
        priority: this.priority,
      });
      if (created?.id) {
        this.router.navigate(["/cases", created.id]);
      } else {
        this.router.navigate(["/cases"]);
      }
    } catch (e: any) {
      this.error.set(e?.message ?? "Failed to register matter");
    } finally {
      this.submitting.set(false);
    }
  }
}
