import { Component, OnInit, signal } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { Router, RouterLink } from "@angular/router";
import { TrpcService } from "./trpc.service";
import { matterTypeValues, provinceValues } from "@shared/matters";

@Component({
  selector: "app-new-case",
  standalone: true,
  imports: [FormsModule, RouterLink],
  styles: [`
    .wrap { max-width:900px; margin:2rem auto; padding:0 1rem; font-family:system-ui,sans-serif; }
    .hero { background:linear-gradient(135deg,#0f172a,#1e3a8a 60%,#2563eb); color:#fff; border-radius:20px; padding:2rem; margin-bottom:1.5rem; box-shadow:0 20px 40px rgba(15,23,42,.25); }
    .hero h1 { margin:0; font-size:1.7rem; }
    .hero p { margin:.4rem 0 0; opacity:.85; font-size:.95rem; }
    .card { background:#fff; border:1px solid #e5e7eb; border-radius:16px; padding:2rem; box-shadow:0 8px 24px rgba(15,23,42,.06); }
    .grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(240px,1fr)); gap:1.25rem; }
    .field { margin-bottom:1.25rem; }
    .field label { display:block; font-size:.85rem; font-weight:600; color:#374151; margin-bottom:.4rem; }
    .field input,.field select,.field textarea { width:100%; padding:.7rem .85rem; border:1px solid #d1d5db; border-radius:10px; font-size:1rem; box-sizing:border-box; font-family:inherit; }
    .field input:focus,.field select:focus,.field textarea:focus { outline:none; border-color:#2563eb; box-shadow:0 0 0 3px rgba(37,99,235,.15); }
    .field textarea { resize:vertical; }
    .actions { display:flex; gap:.75rem; align-items:center; margin-top:1.5rem; }
    .btn { padding:.7rem 1.4rem; border:none; border-radius:10px; font-size:1rem; font-weight:600; cursor:pointer; text-decoration:none; display:inline-block; }
    .btn-primary { background:#2563eb; color:#fff; }
    .btn-primary:hover { background:#1d4ed8; }
    .btn-primary:disabled { opacity:.5; cursor:not-allowed; }
    .btn-secondary { background:#f1f5f9; color:#1e293b; }
    .err { color:#dc2626; margin-top:.75rem; font-size:.9rem; }
    .full { grid-column:1 / -1; }
  `],
  template: `
    <div class="wrap">
      <div class="hero">
        <div>
          <h1>Register New Teacher Matter</h1>
          <p>Generates a unique reference (PM / Province / Year / Seq) and logs intake.</p>
        </div>
        <a routerLink="/cases" class="btn btn-secondary">Back to Register</a>
      </div>

      <div class="card">
        <form (ngSubmit)="submit()">
          <div class="grid">
            <div class="field">
              <label>Date Received *</label>
              <input [(ngModel)]="dateReceived" name="dateReceived" type="date" required />
            </div>
            <div class="field">
              <label>Province *</label>
              <select [(ngModel)]="province" name="province" required>
                @for (p of provinces; track p) { <option [value]="p">{{ p }}</option> }
              </select>
            </div>
            <div class="field">
              <label>Matter Category *</label>
              <select [(ngModel)]="matterType" name="matterType" required>
                @for (m of matterTypes; track m) { <option [value]="m">{{ m }}</option> }
              </select>
            </div>
            <div class="field">
              <label>Priority</label>
              <select [(ngModel)]="priority" name="priority">
                <option value="normal">Normal</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>
            <div class="field">
              <label>Teacher Name *</label>
              <input [(ngModel)]="teacherName" name="teacherName" required minlength="2" placeholder="e.g. Mary Kila" />
            </div>
            <div class="field">
              <label>Employee Reference</label>
              <input [(ngModel)]="employeeReference" name="employeeReference" placeholder="e.g. EMP-10429" />
            </div>
            <div class="field">
              <label>Assigned Officer</label>
              <input [(ngModel)]="assignedOfficerName" name="assignedOfficerName" list="officerList" placeholder="Select or type officer name" />
              <datalist id="officerList">
                @for (o of officers(); track o) { <option [value]="o"></option> }
              </datalist>
            </div>
            <div class="field">
              <label>Due Date</label>
              <input [(ngModel)]="dueDate" name="dueDate" type="date" />
            </div>
            <div class="field full">
              <label>Matter Summary *</label>
              <textarea [(ngModel)]="matterSummary" name="matterSummary" required minlength="8" rows="4" placeholder="Describe the teacher's application, complaint, query, or request…"></textarea>
            </div>
            <div class="field full">
              <label>Initial Action Required</label>
              <textarea [(ngModel)]="actionRequired" name="actionRequired" rows="2" placeholder="Record the next concrete action required before progressing beyond NEW…"></textarea>
            </div>
          </div>

          @if (error()) { <p class="err">{{ error() }}</p> }

          <div class="actions">
            <button type="submit" class="btn btn-primary" [disabled]="submitting()">
              {{ submitting() ? "Registering…" : "Register Matter" }}
            </button>
            <a routerLink="/cases" class="btn btn-secondary">Cancel</a>
          </div>
        </form>
      </section>
    </div>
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
    } catch {}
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
      if (created?.id) this.router.navigate(["/cases", created.id]);
      else this.router.navigate(["/cases"]);
    } catch (e: any) {
      this.error.set(e?.message ?? "Failed to register matter");
    } finally {
      this.submitting.set(false);
    }
  }
}
