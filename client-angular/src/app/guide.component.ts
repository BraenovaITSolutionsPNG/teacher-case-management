import { Component } from "@angular/core";
import {
  ASSISTANT_FUNCTIONS,
  DOCUMENT_CLASSES,
  ESCALATION_LEVELS,
  GOLDEN_RULE_PARTS,
  NATIONAL_SECTIONS,
  OFFICER_DUTIES,
  REFERRAL_CRITERIA,
} from "@shared/delegation";
import { STATUS_VALUES, STATUS_LABELS } from "@shared/statuses";

@Component({
  selector: "app-guide",
  standalone: true,
  template: `
    <main class="page-container" style="max-width:960px">
      <h1 style="margin:0 0 .25rem;font-size:1.6rem">TSC Provincial Matters Administration Manual</h1>
      <p style="margin:0 0 1.25rem;color:var(--muted);font-size:.92rem">
        Operational reference encoded into the platform from the TSC Provincial Matters Administration Manual.
      </p>

      <section class="card" style="margin-bottom:1rem">
        <h2 style="margin:0 0 .5rem;font-size:1.1rem">§17 The Golden Rule for Provincial Administration</h2>
        <ul style="margin:0;padding-left:1.25rem">
          @for (g of goldenRule; track g.key) {
            <li style="margin-bottom:.3rem">{{ g.text }}</li>
          }
        </ul>
      </section>

      <section class="card" style="margin-bottom:1rem">
        <h2 style="margin:0 0 .5rem;font-size:1.1rem">§3 Relationship with National TSC Sections</h2>
        <table class="data-table">
          <thead><tr><th>National Section</th><th>Primary Technical Authority</th></tr></thead>
          <tbody>
            @for (s of sections; track s.key) {
              <tr><td><strong>{{ s.label }}</strong></td><td>{{ s.authority }}</td></tr>
            }
          </tbody>
        </table>
      </section>

      <section class="card" style="margin-bottom:1rem">
        <h2 style="margin:0 0 .5rem;font-size:1.1rem">§10 Standard Case Status Codes</h2>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:.5rem">
          @for (st of statuses; track st) {
            <div style="padding:.4rem .6rem;background:#f9fafb;border-radius:6px;font-size:.88rem">
              <strong>{{ st }}</strong> — {{ statusLabel(st) }}
            </div>
          }
        </div>
      </section>

      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(360px,1fr));gap:1rem;margin-bottom:1rem">
        <section class="card">
          <h2 style="margin:0 0 .5rem;font-size:1.1rem">§4 Roles of Provincial Matters Officers</h2>
          @for (d of officerDuties; track d.key) {
            <div style="margin-bottom:.65rem">
              <strong>{{ d.label }}</strong>
              <ul style="margin:.2rem 0 0;padding-left:1.2rem;font-size:.86rem">
                @for (step of d.steps; track step) { <li>{{ step }}</li> }
              </ul>
            </div>
          }
        </section>

        <section class="card">
          <h2 style="margin:0 0 .5rem;font-size:1.1rem">§12 Role of the Professional Assistant</h2>
          @for (f of assistantFunctions; track f.key) {
            <div style="margin-bottom:.65rem">
              <strong>{{ f.label }}</strong>
              <ul style="margin:.2rem 0 0;padding-left:1.2rem;font-size:.86rem">
                @for (step of f.steps; track step) { <li>{{ step }}</li> }
              </ul>
            </div>
          }
        </section>
      </div>

      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(360px,1fr));gap:1rem">
        <section class="card">
          <h2 style="margin:0 0 .5rem;font-size:1.1rem">§5 Referral Triggers & §6 Legal Rule</h2>
          <p style="font-size:.86rem;color:var(--muted);margin:0 0 .5rem">
            Provincial officers must not provide their own legal opinions; any legal trigger routes to the Legal Section and requires notifying the Director.
          </p>
          <ul style="margin:0;padding-left:1.2rem;font-size:.86rem">
            @for (c of referralCriteria; track c.key) {
              <li>{{ c.text }} @if (c.legalOnly) { <span class="badge badge-urgent">Legal</span> }</li>
            }
          </ul>
        </section>

        <section class="card">
          <h2 style="margin:0 0 .5rem;font-size:1.1rem">§14 Escalation Ladder & §11 File Checklist</h2>
          <ol style="margin:0 0 1rem;padding-left:1.25rem;font-size:.86rem">
            @for (e of escalationLevels; track e.level) {
              <li><strong>{{ e.label }}</strong> — {{ e.description }}</li>
            }
          </ol>
          <h3 style="margin:0 0 .4rem;font-size:.95rem">§11 Required & Supporting File Items</h3>
          <ul style="margin:0;padding-left:1.25rem;font-size:.86rem">
            @for (dc of documentClasses; track dc.key) {
              <li>{{ dc.label }} @if (dc.requiredForClosure) { <span style="color:var(--danger)">(Required for closure)</span> }</li>
            }
          </ul>
        </section>
      </div>
    </main>
  `,
})
export class GuideComponent {
  goldenRule = GOLDEN_RULE_PARTS;
  sections = NATIONAL_SECTIONS;
  statuses = STATUS_VALUES;
  officerDuties = OFFICER_DUTIES;
  assistantFunctions = ASSISTANT_FUNCTIONS;
  referralCriteria = REFERRAL_CRITERIA;
  escalationLevels = ESCALATION_LEVELS;
  documentClasses = DOCUMENT_CLASSES;

  statusLabel(st: string): string {
    return STATUS_LABELS[st as keyof typeof STATUS_LABELS] ?? st;
  }
}
