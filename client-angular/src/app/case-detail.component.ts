import { Component, OnInit, signal } from "@angular/core";
import { DatePipe } from "@angular/common";
import { FormsModule } from "@angular/forms";
import { ActivatedRoute, RouterLink } from "@angular/router";
import { TrpcService } from "./trpc.service";
import {
  STATUS_VALUES,
  STATUS_LABELS,
  STATUS_SHORT,
  isOverdue,
} from "@shared/statuses";
import {
  CASEFILE_MAX_BYTES,
  DOCUMENT_CLASSES,
  DOCUMENT_CLASS_LABELS,
  ESCALATION_LEVELS,
  INDUSTRIAL_REFERRAL_STATEMENTS,
  NATIONAL_SECTIONS,
  REFERRAL_CRITERIA,
  escalationLabel,
  isLegalReferral,
  validateCaseBrief,
} from "@shared/delegation";
import { can } from "@shared/access";
import { type Role } from "@shared/roles";

type DetailTab = "workflow" | "referrals" | "brief" | "files" | "activity";

@Component({
  selector: "app-case-detail",
  standalone: true,
  imports: [RouterLink, FormsModule, DatePipe],
  template: `
    <main class="page-container">
      <div style="margin-bottom:.75rem">
        <a routerLink="/cases" style="color:var(--primary);text-decoration:none;font-size:.9rem;font-weight:600">← Back to Case Register</a>
      </div>

      @if (loading()) {
        <div class="card"><p style="margin:0;color:var(--muted)">Loading matter…</p></div>
      }
      @if (error()) {
        <div class="alert-error">{{ error() }}</div>
      }
      @if (notice()) {
        <div class="alert-success">{{ notice() }}</div>
      }

      @if (c()) {
        <!-- Case Header -->
        <section class="card" style="margin-bottom:1rem">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:1rem;flex-wrap:wrap">
            <div>
              <div style="display:flex;align-items:center;gap:.6rem;flex-wrap:wrap">
                <h1 style="margin:0;font-size:1.5rem">{{ c().caseNumber }}</h1>
                <span class="badge">{{ c().status }} · {{ statusLabel(c().status) }}</span>
                @if (c().priority === 'urgent') { <span class="badge badge-urgent">URGENT</span> }
                @if (isCaseOverdue(c().status, c().dueDate)) { <span class="badge badge-overdue">OVERDUE</span> }
                @if (c().decisionRequired) { <span class="badge" style="background:#fef3c7;color:#92400e;border-color:#fde68a">Director Decision Required</span> }
              </div>
              <p style="margin:.4rem 0 0;font-size:1.05rem;font-weight:600">
                {{ c().teacherName }}
                @if (c().employeeReference) { <span style="font-weight:400;color:var(--muted)">({{ c().employeeReference }})</span> }
              </p>
              <p style="margin:.25rem 0 0;color:var(--muted);font-size:.88rem">
                {{ c().province }} · {{ c().matterType }} · Received {{ c().dateReceived | date:'dd MMM yyyy' }} ·
                Escalation: <strong>{{ escalationText(c().escalationLevel) }}</strong>
              </p>
            </div>

            @if (hasCap('matter:flag')) {
              <button class="btn btn-secondary btn-sm" (click)="toggleDirectorFlag()">
                {{ c().decisionRequired ? "Clear Director Flag" : "Flag for Director (§12B)" }}
              </button>
            }
          </div>

          <div style="margin-top:1rem;padding:.85rem;background:#f9fafb;border-radius:8px;font-size:.92rem">
            <div style="font-weight:600;margin-bottom:.25rem">Matter Summary</div>
            <div>{{ c().matterSummary }}</div>
          </div>

          <!-- §15 Accountability Trail -->
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:.75rem;margin-top:1rem;font-size:.84rem;color:var(--muted)">
            <div><strong>Received by:</strong> {{ c().receivedByName || '—' }}</div>
            <div><strong>Assigned officer:</strong> {{ c().assignedOfficerName || 'Unassigned' }}</div>
            <div><strong>Processed by:</strong> {{ c().processedByName || '—' }}</div>
            <div><strong>Decided by:</strong> {{ c().decidedByName || '—' }}</div>
            <div><strong>Communicated by:</strong> {{ c().communicatedByName || '—' }}</div>
          </div>
        </section>

        <!-- Tabs -->
        <div class="tabs">
          <button class="tab-btn" [class.active]="tab() === 'workflow'" (click)="tab.set('workflow')">Workflow & Closure (§10, §14, §17)</button>
          <button class="tab-btn" [class.active]="tab() === 'referrals'" (click)="tab.set('referrals')">Referrals (§5–§8, §12D) ({{ c().referrals?.length ?? 0 }})</button>
          <button class="tab-btn" [class.active]="tab() === 'brief'" (click)="tab.set('brief')">Director Brief (§12C)</button>
          <button class="tab-btn" [class.active]="tab() === 'files'" (click)="tab.set('files')">Case File Checklist (§11) ({{ c().documents?.length ?? 0 }})</button>
          <button class="tab-btn" [class.active]="tab() === 'activity'" (click)="tab.set('activity')">Activity & Notes ({{ c().events?.length ?? 0 }})</button>
        </div>

        <!-- TAB 1: WORKFLOW & CLOSURE -->
        @if (tab() === 'workflow') {
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(360px,1fr));gap:1rem">
            <section class="card">
              <h2 style="margin:0 0 .85rem;font-size:1.1rem">Update Status, Action & Escalation</h2>
              <form (ngSubmit)="saveWorkflow()">
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:.75rem">
                  <div class="form-field">
                    <label>Status (§10)</label>
                    <select [(ngModel)]="wf.status" name="status">
                      @for (st of statuses; track st) {
                        <option [value]="st">{{ st }} — {{ statusShort(st) }}</option>
                      }
                    </select>
                  </div>
                  <div class="form-field">
                    <label>Priority</label>
                    <select [(ngModel)]="wf.priority" name="priority">
                      <option value="normal">Normal</option>
                      <option value="urgent">Urgent</option>
                    </select>
                  </div>
                </div>

                <div style="display:grid;grid-template-columns:1fr 1fr;gap:.75rem">
                  <div class="form-field">
                    <label>Assigned Officer</label>
                    <input [(ngModel)]="wf.assignedOfficerName" name="assignedOfficerName" list="detailOfficerList" />
                    <datalist id="detailOfficerList">
                      @for (o of officers(); track o) { <option [value]="o"></option> }
                    </datalist>
                  </div>
                  <div class="form-field">
                    <label>Due Date</label>
                    <input [(ngModel)]="wf.dueDate" name="dueDate" type="date" />
                  </div>
                </div>

                <div class="form-field">
                  <label>Escalation Level (§14)</label>
                  <select [(ngModel)]="wf.escalationLevel" name="escalationLevel">
                    @for (lvl of escalationLevels; track lvl.level) {
                      <option [ngValue]="lvl.level">{{ lvl.level }} — {{ lvl.label }}</option>
                    }
                  </select>
                </div>

                <div class="form-field">
                  <label>Action Required (§17 Golden Rule)</label>
                  <textarea [(ngModel)]="wf.actionRequired" name="actionRequired" rows="2" placeholder="Required before progressing beyond NEW…"></textarea>
                </div>

                <hr style="border:none;border-top:1px solid var(--border);margin:1rem 0" />
                <div style="font-size:.85rem;color:var(--muted);margin-bottom:.6rem">
                  <strong>Closure fields (§17):</strong> Required when setting status to <code>RES</code> or <code>CLS</code>.
                </div>

                <div class="form-field">
                  <label>Outcome / Decision / Advice</label>
                  <textarea [(ngModel)]="wf.outcome" name="outcome" rows="3" placeholder="Record the final outcome or advice communicated (min 8 chars for closure)…"></textarea>
                </div>

                <div style="display:grid;grid-template-columns:1fr 1fr;gap:.75rem">
                  <div class="form-field">
                    <label>Date Closed</label>
                    <input [(ngModel)]="wf.dateClosed" name="dateClosed" type="date" />
                  </div>
                  <div class="form-field">
                    <label>Communicated to Teacher By</label>
                    <input [(ngModel)]="wf.communicatedByName" name="communicatedByName" placeholder="Officer name" />
                  </div>
                </div>

                <button type="submit" class="btn btn-primary" [disabled]="saving()">
                  {{ saving() ? "Saving…" : "Save Workflow Update" }}
                </button>
              </form>
            </section>

            <!-- Director Decision Panel -->
            <section class="card">
              <h2 style="margin:0 0 .5rem;font-size:1.1rem">Director's Decision (§6, §12C)</h2>
              <p style="margin:0 0 .85rem;font-size:.86rem;color:var(--muted)">
                Records the Commission/Director's determination and moves the matter to <code>DEC</code>.
              </p>
              @if (c().outcome) {
                <div style="padding:.75rem;background:#ecfdf5;border:1px solid #a7f3d0;border-radius:8px;margin-bottom:1rem;font-size:.9rem">
                  <strong>Current Recorded Outcome:</strong>
                  <div style="margin-top:.25rem">{{ c().outcome }}</div>
                </div>
              }
              @if (hasCap('matter:decide')) {
                <form (ngSubmit)="recordDecision()">
                  <div class="form-field">
                    <label>Decided By *</label>
                    <input [(ngModel)]="dec.decidedByName" name="decidedByName" required placeholder="Director / Commissioner name" />
                  </div>
                  <div class="form-field">
                    <label>Decision / Outcome *</label>
                    <textarea [(ngModel)]="dec.outcome" name="decOutcome" required minlength="8" rows="4" placeholder="Record the formal decision or advice…"></textarea>
                  </div>
                  <button type="submit" class="btn btn-primary" [disabled]="saving()">Record Director Decision</button>
                </form>
              } @else {
                <p style="color:var(--muted);font-size:.88rem">Only the Director or Administrator can record a formal decision.</p>
              }
            </section>
          </div>
        }

        <!-- TAB 2: REFERRALS -->
        @if (tab() === 'referrals') {
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(360px,1fr));gap:1rem">
            @if (hasCap('matter:refer')) {
              <section class="card">
                <h2 style="margin:0 0 .75rem;font-size:1.1rem">Refer Matter to National Section (§5–§8)</h2>
                <form (ngSubmit)="submitReferral()">
                  <div class="form-field">
                    <label>Destination National Section *</label>
                    <select [(ngModel)]="ref.destination" name="destination" required>
                      @for (s of nationalSections; track s.key) {
                        <option [value]="s.label">{{ s.label }} ({{ s.authority }})</option>
                      }
                    </select>
                  </div>

                  <div class="form-field">
                    <label>Referral Triggers (§5 — select at least one) *</label>
                    <div style="display:flex;flex-direction:column;gap:.35rem;max-height:220px;overflow-y:auto;padding:.5rem;border:1px solid var(--border);border-radius:8px">
                      @for (crit of referralCriteria; track crit.key) {
                        <label style="display:flex;align-items:flex-start;gap:.5rem;margin:0;font-weight:400;font-size:.86rem">
                          <input type="checkbox" [checked]="ref.criteria.includes(crit.key)" (change)="toggleCriterion(crit.key)" style="width:auto;margin-top:.2rem" />
                          <span>{{ crit.text }} @if (crit.legalOnly) { <span class="badge badge-urgent">Legal</span> }</span>
                        </label>
                      }
                    </div>
                  </div>

                  @if (isLegalRefSelected()) {
                    <div class="form-field">
                      <label>Director Notified (§6 mandatory for legal referrals) *</label>
                      <input [(ngModel)]="ref.directorNotifiedName" name="directorNotifiedName" required placeholder="Name of Director notified" />
                    </div>
                  }

                  @if (ref.destination === 'Industrial and General') {
                    <div style="padding:.75rem;background:#f9fafb;border:1px solid var(--border);border-radius:8px;margin-bottom:.9rem">
                      <div style="font-weight:600;font-size:.86rem;margin-bottom:.5rem">Industrial & General Statement (§8)</div>
                      <div class="form-field"><label>What the teacher is claiming *</label><textarea [(ngModel)]="ref.statementClaim" name="statementClaim" rows="2"></textarea></div>
                      <div class="form-field"><label>What the province verified *</label><textarea [(ngModel)]="ref.statementVerified" name="statementVerified" rows="2"></textarea></div>
                      <div class="form-field"><label>What remains unresolved *</label><textarea [(ngModel)]="ref.statementUnresolved" name="statementUnresolved" rows="2"></textarea></div>
                      <div class="form-field" style="margin:0"><label>Decision / advice required *</label><textarea [(ngModel)]="ref.statementAdviceRequired" name="statementAdviceRequired" rows="2"></textarea></div>
                    </div>
                  }

                  <div class="form-field">
                    <label>Reason for Referral *</label>
                    <textarea [(ngModel)]="ref.reason" name="reason" required minlength="8" rows="3"></textarea>
                  </div>

                  <div class="form-field">
                    <label>Response Due Date (§17 Follow-up) *</label>
                    <input [(ngModel)]="ref.responseDueDate" name="responseDueDate" type="date" required />
                  </div>

                  <button type="submit" class="btn btn-primary" [disabled]="saving()">Submit Referral</button>
                </form>
              </section>
            }

            <section class="card">
              <h2 style="margin:0 0 .75rem;font-size:1.1rem">Referral History & Follow-up (§12D)</h2>
              @if (!c().referrals?.length) {
                <p style="color:var(--muted);margin:0">No referrals recorded for this matter.</p>
              } @else {
                <div style="display:flex;flex-direction:column;gap:.85rem">
                  @for (r of c().referrals; track r.id) {
                    <div style="border:1px solid var(--border);border-radius:8px;padding:.85rem">
                      <div style="display:flex;justify-content:space-between;align-items:center">
                        <strong>{{ r.destination }}</strong>
                        <span class="badge">{{ r.referredAt | date:'dd MMM yyyy' }}</span>
                      </div>
                      <p style="margin:.4rem 0;font-size:.88rem">{{ r.reason }}</p>
                      <div style="font-size:.8rem;color:var(--muted)">
                        Referred by {{ r.referredByName }} · Due: {{ r.responseDueDate ? (r.responseDueDate | date:'dd MMM yyyy') : '—' }}
                      </div>

                      @if (r.responseSummary) {
                        <div style="margin-top:.6rem;padding:.6rem;background:#ecfdf5;border-radius:6px;font-size:.86rem">
                          <strong>Response ({{ r.responseReceivedAt | date:'dd MMM yyyy' }}):</strong> {{ r.responseSummary }}
                        </div>
                      } @else if (hasCap('referral:followUp')) {
                        <div style="margin-top:.6rem;display:flex;gap:.5rem">
                          <input [(ngModel)]="responseDrafts[r.id]" [name]="'resp_' + r.id" placeholder="Record National Section response…" style="flex:1;padding:.45rem;border:1px solid #d1d5db;border-radius:6px" />
                          <button type="button" class="btn btn-primary btn-sm" (click)="recordRefResponse(r.id)">Save Response</button>
                        </div>
                      }
                    </div>
                  }
                </div>
              }
            </section>
          </div>
        }

        <!-- TAB 3: DIRECTOR BRIEF (§12C) -->
        @if (tab() === 'brief') {
          <section class="card" style="max-width:820px">
            <h2 style="margin:0 0 .35rem;font-size:1.1rem">Case Brief for the Director (§12C)</h2>
            <p style="margin:0 0 1rem;color:var(--muted);font-size:.88rem">
              Structured 6-part brief before presenting a matter to the Director.
              @if (c().briefPreparedByName) {
                <span>Last prepared by <strong>{{ c().briefPreparedByName }}</strong>.</span>
              }
            </p>
            <form (ngSubmit)="saveBrief()">
              <div class="form-field">
                <label>Issue (What is the problem) *</label>
                <textarea [(ngModel)]="brief.issue" name="issue" rows="2"></textarea>
              </div>
              <div class="form-field">
                <label>Background (What happened) *</label>
                <textarea [(ngModel)]="brief.background" name="background" rows="3"></textarea>
              </div>
              <div class="form-field">
                <label>Action Taken (What has already been done) *</label>
                <textarea [(ngModel)]="brief.actionTaken" name="actionTaken" rows="2"></textarea>
              </div>
              <div class="form-field">
                <label>Current Position (Where is the matter now) *</label>
                <textarea [(ngModel)]="brief.currentPosition" name="currentPosition" rows="2"></textarea>
              </div>
              <div style="display:flex;align-items:center;gap:.5rem;margin-bottom:.9rem">
                <input type="checkbox" id="briefDecisionReq" [(ngModel)]="brief.decisionRequired" name="briefDecisionRequired" style="width:auto" />
                <label for="briefDecisionReq" style="margin:0;font-weight:600">Flag for Director's Decision (§12B)</label>
              </div>
              <div class="form-field">
                <label>Issue Requiring Decision (What does the Director need to decide)</label>
                <textarea [(ngModel)]="brief.issueRequiringDecision" name="issueRequiringDecision" rows="2"></textarea>
              </div>
              <div class="form-field">
                <label>Recommendation (What action is proposed)</label>
                <textarea [(ngModel)]="brief.recommendation" name="recommendation" rows="2"></textarea>
              </div>
              <button type="submit" class="btn btn-primary" [disabled]="saving()">Save Case Brief</button>
            </form>
          </section>
        }

        <!-- TAB 4: CASE FILE CHECKLIST (§11) -->
        @if (tab() === 'files') {
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(350px,1fr));gap:1rem">
            <section class="card">
              <h2 style="margin:0 0 .75rem;font-size:1.1rem">§11 Case File Checklist</h2>
              <div style="display:flex;flex-direction:column;gap:.45rem">
                @for (dc of documentClasses; track dc.key) {
                  <div style="display:flex;justify-content:space-between;align-items:center;padding:.45rem .65rem;background:#f9fafb;border-radius:8px;font-size:.88rem">
                    <span>
                      {{ dc.label }}
                      @if (dc.requiredForClosure) { <span style="color:var(--danger);font-weight:700">*</span> }
                    </span>
                    @if (hasDocClass(dc.key)) {
                      <span class="badge badge-ok">Present</span>
                    } @else {
                      <span class="badge">{{ dc.requiredForClosure ? 'Required' : 'Optional' }}</span>
                    }
                  </div>
                }
              </div>

              <h3 style="margin:1.25rem 0 .6rem;font-size:1rem">Attached / Logged Items</h3>
              @if (!c().documents?.length) {
                <p style="color:var(--muted);margin:0;font-size:.88rem">No documents logged yet.</p>
              } @else {
                <div style="display:flex;flex-direction:column;gap:.5rem">
                  @for (doc of c().documents; track doc.id) {
                    <div style="display:flex;justify-content:space-between;align-items:center;padding:.55rem;border:1px solid var(--border);border-radius:8px;font-size:.86rem">
                      <div>
                        <div style="font-weight:600">{{ doc.title }}</div>
                        <div style="color:var(--muted);font-size:.78rem">{{ docClassLabel(doc.documentClass) }} · {{ doc.addedByName }}</div>
                      </div>
                      <button class="btn btn-danger btn-sm" (click)="removeDoc(doc.id)">Remove</button>
                    </div>
                  }
                </div>
              }
            </section>

            <section class="card">
              <h2 style="margin:0 0 .75rem;font-size:1.1rem">Add Document / File Entry</h2>
              <form (ngSubmit)="addDocument()">
                <div class="form-field">
                  <label>Document Class (§11) *</label>
                  <select [(ngModel)]="docForm.documentClass" name="documentClass" required>
                    @for (dc of documentClasses; track dc.key) {
                      <option [value]="dc.key">{{ dc.label }}</option>
                    }
                  </select>
                </div>
                <div class="form-field">
                  <label>Title *</label>
                  <input [(ngModel)]="docForm.title" name="docTitle" required minlength="2" placeholder="e.g. Teacher Application Form" />
                </div>
                <div class="form-field">
                  <label>Note</label>
                  <textarea [(ngModel)]="docForm.note" name="docNote" rows="2"></textarea>
                </div>
                <div class="form-field">
                  <label>Attach File (optional, max 10MB)</label>
                  <input type="file" (change)="onFileSelected($event)" />
                </div>
                <button type="submit" class="btn btn-primary" [disabled]="saving()">Add to Case File</button>
              </form>
            </section>
          </div>
        }

        <!-- TAB 5: ACTIVITY & NOTES -->
        @if (tab() === 'activity') {
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(350px,1fr));gap:1rem">
            <section class="card">
              <h2 style="margin:0 0 .75rem;font-size:1.1rem">Log Investigation Note / Event</h2>
              <form (ngSubmit)="addEvent()">
                <div class="form-field">
                  <label>Event Type *</label>
                  <select [(ngModel)]="evt.eventType" name="eventType">
                    <option value="investigation_note">Investigation note</option>
                    <option value="correspondence">Correspondence</option>
                    <option value="follow_up">Follow-up</option>
                    <option value="verification">Verification</option>
                  </select>
                </div>
                <div class="form-field">
                  <label>Note *</label>
                  <textarea [(ngModel)]="evt.note" name="evtNote" required minlength="2" rows="3" placeholder="Record objective findings, calls, or correspondence…"></textarea>
                </div>
                <button type="submit" class="btn btn-primary" [disabled]="saving()">Log Event</button>
              </form>
            </section>

            <section class="card">
              <h2 style="margin:0 0 .75rem;font-size:1.1rem">Case Timeline</h2>
              @if (!c().events?.length) {
                <p style="color:var(--muted);margin:0">No events logged yet.</p>
              } @else {
                <div style="display:flex;flex-direction:column;gap:.65rem">
                  @for (ev of c().events; track ev.id) {
                    <div style="border-left:3px solid var(--primary);padding-left:.75rem;font-size:.88rem">
                      <div style="font-weight:600">{{ ev.eventType }} <span style="font-weight:400;color:var(--muted)">· {{ ev.actorName }} · {{ ev.createdAt | date:'dd MMM yyyy, HH:mm' }}</span></div>
                      <div style="margin-top:.2rem">{{ ev.note }}</div>
                    </div>
                  }
                </div>
              }
            </section>
          </div>
        }
      }
    </main>
  `,
})
export class CaseDetailComponent implements OnInit {
  loading = signal(true);
  saving = signal(false);
  error = signal<string | null>(null);
  notice = signal<string | null>(null);
  c = signal<any>(null);
  me = signal<any>(null);
  officers = signal<string[]>([]);
  tab = signal<DetailTab>("workflow");

  statuses = STATUS_VALUES;
  escalationLevels = ESCALATION_LEVELS;
  nationalSections = NATIONAL_SECTIONS;
  referralCriteria = REFERRAL_CRITERIA;
  documentClasses = DOCUMENT_CLASSES;
  industrialStatements = INDUSTRIAL_REFERRAL_STATEMENTS;

  wf: any = {
    status: "NEW",
    priority: "normal",
    assignedOfficerName: "",
    dueDate: "",
    escalationLevel: 0,
    actionRequired: "",
    outcome: "",
    dateClosed: "",
    communicatedByName: "",
  };

  dec = { decidedByName: "", outcome: "" };

  ref: any = {
    destination: "Appointments",
    criteria: [] as string[],
    reason: "",
    responseDueDate: "",
    directorNotifiedName: "",
    statementClaim: "",
    statementVerified: "",
    statementUnresolved: "",
    statementAdviceRequired: "",
  };
  responseDrafts: Record<number, string> = {};

  brief: any = {
    issue: "",
    background: "",
    actionTaken: "",
    currentPosition: "",
    issueRequiringDecision: "",
    recommendation: "",
    decisionRequired: false,
  };

  docForm: any = {
    documentClass: DOCUMENT_CLASSES[0].key,
    title: "",
    note: "",
    data: undefined as string | undefined,
    mimeType: undefined as string | undefined,
    fileName: undefined as string | undefined,
  };

  evt = { eventType: "investigation_note", note: "" };

  constructor(private route: ActivatedRoute, private trpc: TrpcService) {}

  async ngOnInit() {
    const id = Number(this.route.snapshot.paramMap.get("id"));
    if (!id || Number.isNaN(id)) {
      this.error.set("Invalid case id");
      this.loading.set(false);
      return;
    }
    try {
      const [user, officerList] = await Promise.all([
        (this.trpc.client as any).auth.me.query(),
        (this.trpc.client as any).caseManagement.officerNames.query().catch(() => []),
      ]);
      this.me.set(user);
      if (Array.isArray(officerList)) this.officers.set(officerList);
      await this.loadCase(id);
    } catch (e: any) {
      this.error.set(e?.message ?? "Failed to load case");
    } finally {
      this.loading.set(false);
    }
  }

  private toDateInput(d: any): string {
    if (!d) return "";
    const dt = new Date(d);
    return Number.isNaN(dt.getTime()) ? "" : dt.toISOString().slice(0, 10);
  }

  async loadCase(id: number) {
    const row: any = await (this.trpc.client as any).caseManagement.getById.query({ id });
    if (!row) {
      this.error.set("Matter not found");
      return;
    }
    this.c.set(row);
    this.wf = {
      status: row.status,
      priority: row.priority ?? "normal",
      assignedOfficerName: row.assignedOfficerName ?? "",
      dueDate: this.toDateInput(row.dueDate),
      escalationLevel: row.escalationLevel ?? 0,
      actionRequired: row.actionRequired ?? "",
      outcome: row.outcome ?? "",
      dateClosed: this.toDateInput(row.dateClosed),
      communicatedByName: row.communicatedByName ?? "",
    };
    this.brief = {
      issue: row.briefIssue ?? "",
      background: row.briefBackground ?? "",
      actionTaken: row.briefActionTaken ?? "",
      currentPosition: row.briefCurrentPosition ?? "",
      issueRequiringDecision: row.briefIssueRequiringDecision ?? "",
      recommendation: row.briefRecommendation ?? "",
      decisionRequired: Boolean(row.decisionRequired),
    };
    if (this.me()?.name && !this.dec.decidedByName) {
      this.dec.decidedByName = this.me().name;
    }
  }

  hasCap(cap: any): boolean {
    return can(this.me()?.role as Role, cap);
  }

  statusLabel(st: string): string {
    return STATUS_LABELS[st as keyof typeof STATUS_LABELS] ?? st;
  }

  statusShort(st: string): string {
    return STATUS_SHORT[st as keyof typeof STATUS_SHORT] ?? st;
  }

  isCaseOverdue(status: string, dueDate: any): boolean {
    return isOverdue(status, dueDate);
  }

  escalationText(level: number | null | undefined): string {
    return escalationLabel(level);
  }

  docClassLabel(key: string): string {
    return DOCUMENT_CLASS_LABELS[key] ?? key;
  }

  hasDocClass(key: string): boolean {
    return Boolean(this.c()?.documents?.some((d: any) => d.documentClass === key));
  }

  toggleCriterion(key: string) {
    const idx = this.ref.criteria.indexOf(key);
    if (idx >= 0) this.ref.criteria.splice(idx, 1);
    else this.ref.criteria.push(key);
  }

  isLegalRefSelected(): boolean {
    return isLegalReferral(this.ref.criteria);
  }

  private async runMutation(fn: () => Promise<any>, okMsg: string) {
    this.error.set(null);
    this.notice.set(null);
    this.saving.set(true);
    try {
      await fn();
      await this.loadCase(this.c().id);
      this.notice.set(okMsg);
    } catch (e: any) {
      this.error.set(e?.message ?? "Action failed");
    } finally {
      this.saving.set(false);
    }
  }

  saveWorkflow() {
    this.runMutation(
      () =>
        (this.trpc.client as any).caseManagement.update.mutate({
          id: this.c().id,
          status: this.wf.status,
          priority: this.wf.priority,
          assignedOfficerName: this.wf.assignedOfficerName.trim() || null,
          dueDate: this.wf.dueDate || null,
          escalationLevel: Number(this.wf.escalationLevel),
          actionRequired: this.wf.actionRequired.trim() || null,
          outcome: this.wf.outcome.trim() || null,
          dateClosed: this.wf.dateClosed || null,
          communicatedByName: this.wf.communicatedByName.trim() || undefined,
        }),
      "Matter workflow updated."
    );
  }

  recordDecision() {
    this.runMutation(
      () =>
        (this.trpc.client as any).caseManagement.commissionerUpdate.mutate({
          id: this.c().id,
          decidedByName: this.dec.decidedByName.trim(),
          outcome: this.dec.outcome.trim(),
        }),
      "Director decision recorded."
    );
  }

  toggleDirectorFlag() {
    const next = !this.c().decisionRequired;
    this.runMutation(
      () =>
        (this.trpc.client as any).caseManagement.flagForDirector.mutate({
          id: this.c().id,
          required: next,
        }),
      next ? "Flagged for Director's attention." : "Director flag cleared."
    );
  }

  submitReferral() {
    this.runMutation(
      () =>
        (this.trpc.client as any).caseManagement.refer.mutate({
          caseId: this.c().id,
          destination: this.ref.destination,
          criteria: this.ref.criteria,
          reason: this.ref.reason.trim(),
          responseDueDate: this.ref.responseDueDate || null,
          directorNotifiedName: this.ref.directorNotifiedName.trim() || undefined,
          statementClaim: this.ref.statementClaim.trim() || undefined,
          statementVerified: this.ref.statementVerified.trim() || undefined,
          statementUnresolved: this.ref.statementUnresolved.trim() || undefined,
          statementAdviceRequired: this.ref.statementAdviceRequired.trim() || undefined,
        }),
      "Referral submitted to National Section."
    );
  }

  recordRefResponse(referralId: number) {
    const text = (this.responseDrafts[referralId] ?? "").trim();
    if (!text) return;
    this.runMutation(
      () =>
        (this.trpc.client as any).caseManagement.recordReferralResponse.mutate({
          referralId,
          responseSummary: text,
        }),
      "Referral response recorded."
    );
  }

  saveBrief() {
    const errs = validateCaseBrief(
      this.brief,
      this.brief.decisionRequired || this.c().status === "DEC"
    );
    const firstErr = Object.values(errs)[0];
    if (firstErr) {
      this.error.set(firstErr);
      return;
    }
    this.runMutation(
      () =>
        (this.trpc.client as any).caseManagement.saveBrief.mutate({
          id: this.c().id,
          issue: this.brief.issue.trim(),
          background: this.brief.background.trim(),
          actionTaken: this.brief.actionTaken.trim(),
          currentPosition: this.brief.currentPosition.trim(),
          issueRequiringDecision: this.brief.issueRequiringDecision.trim() || undefined,
          recommendation: this.brief.recommendation.trim() || undefined,
          decisionRequired: Boolean(this.brief.decisionRequired),
        }),
      "Director case brief saved."
    );
  }

  onFileSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    if (file.size > CASEFILE_MAX_BYTES) {
      this.error.set("File exceeds the 10 MB limit.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result ?? "");
      const base64 = result.includes(",") ? result.split(",")[1] : result;
      this.docForm.data = base64;
      this.docForm.mimeType = file.type || "application/octet-stream";
      this.docForm.fileName = file.name;
    };
    reader.readAsDataURL(file);
  }

  addDocument() {
    this.runMutation(async () => {
      await (this.trpc.client as any).caseManagement.addDocument.mutate({
        caseId: this.c().id,
        documentClass: this.docForm.documentClass,
        title: this.docForm.title.trim(),
        note: this.docForm.note.trim() || undefined,
        data: this.docForm.data,
        mimeType: this.docForm.mimeType,
        fileName: this.docForm.fileName,
      });
      this.docForm.title = "";
      this.docForm.note = "";
      this.docForm.data = undefined;
      this.docForm.mimeType = undefined;
      this.docForm.fileName = undefined;
    }, "Document added to case file.");
  }

  removeDoc(docId: number) {
    this.runMutation(
      () =>
        (this.trpc.client as any).caseManagement.removeDocument.mutate({
          id: docId,
          caseId: this.c().id,
        }),
      "Document removed."
    );
  }

  addEvent() {
    this.runMutation(async () => {
      await (this.trpc.client as any).caseManagement.addEvent.mutate({
        caseId: this.c().id,
        eventType: this.evt.eventType,
        note: this.evt.note.trim(),
      });
      this.evt.note = "";
    }, "Event logged.");
  }
}
