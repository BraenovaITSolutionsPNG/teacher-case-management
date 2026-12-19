import {
  CLOSED_STATUSES,
  isOpenStatus,
  isOverdue,
} from "../shared/statuses";
import {
  briefNeedsDecision,
  statusAfterReferralResponse,
} from "../shared/delegation";
import { randomBytes } from "node:crypto";
import mongoose from "mongoose";
import type { Role } from "../shared/roles";
import {
  User as UserModel,
  Case as CaseModel,
  CaseEvent as CaseEventModel,
  Referral as ReferralModel,
  CaseDocument as CaseDocumentModel,
  Session as SessionModel,
} from "./models";

function dbAvailable(): boolean {
  return mongoose.connection.readyState === 1;
}

/**
 * Mongoose `lean()` strips the `id` virtual; the domain row shape expects a
 * numeric `id`, so every fetched row is mapped back onto it.
 */
function hydrateRow<T extends { _id?: unknown }>(row: T): T & { id: string } {
  if (!row || !row._id) return row as T & { id: string };
  return { ...row, id: String(row._id) } as T & { id: string };
}

function hydrateMany<T extends { _id?: unknown }>(
  rows: T[]
): (T & { id: string })[] {
  return rows.map(hydrateRow);
}

/**
 * Row shapes. The Mongoose models return these; the pure helpers below
 * consume them.
 */
export type Case = {
  id: string;
  caseNumber: string;
  year: number;
  province: string;
  dateReceived: Date;
  teacherName: string;
  employeeReference: string | null;
  matterType: string;
  matterSummary: string;
  assignedOfficerId: string | null;
  assignedOfficerName: string | null;
  sectionReferred: string | null;
  dateReferred: Date | null;
  status: string;
  actionRequired: string | null;
  dueDate: Date | null;
  outcome: string | null;
  dateClosed: Date | null;
  priority: string;
  escalationLevel: number;
  briefIssue: string | null;
  briefBackground: string | null;
  briefActionTaken: string | null;
  briefCurrentPosition: string | null;
  briefIssueRequiringDecision: string | null;
  briefRecommendation: string | null;
  briefPreparedByName: string | null;
  briefPreparedAt: Date | null;
  decisionRequired: boolean;
  referredByName: string | null;
  dateReferredAt: Date | null;
  createdById: string;
  createdByName: string | null;
  receivedByName: string | null;
  processedByName: string | null;
  decidedByName: string | null;
  communicatedByName: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type CaseEvent = {
  id: string;
  caseId: string;
  eventType: string;
  note: string;
  actorId: string;
  actorName: string | null;
  createdAt: Date;
};

export type Referral = {
  id: string;
  caseId: string;
  destination: string;
  reason: string;
  criteria: string | null;
  isLegal: boolean;
  directorNotifiedName: string | null;
  directorNotifiedAt: Date | null;
  referredAt: Date;
  responseDueDate: Date | null;
  responseReceivedAt: Date | null;
  responseSummary: string | null;
  statementClaim: string | null;
  statementVerified: string | null;
  statementUnresolved: string | null;
  statementAdviceRequired: string | null;
  status: string;
  referredById: string;
  referredByName: string | null;
};

export type CaseDocument = {
  id: string;
  caseId: string;
  documentClass: string;
  title: string;
  fileKey: string | null;
  fileName: string | null;
  fileSize: number | null;
  mimeType: string | null;
  note: string | null;
  loggedById: string;
  loggedByName: string | null;
  createdAt: Date;
};

export type User = {
  id: string;
  openId: string;
  name: string | null;
  email: string | null;
  loginMethod: string;
  username: string | null;
  authUserId: string | null;
  role: Role;
  avatarKey: string | null;
  passwordHash: string | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  lastSignedIn: Date;
};

export type CaseListFilters = {
  search?: string;
  status?: string;
  matterType?: string;
  province?: string;
  overdueOnly?: boolean;
};

export type AuditFilters = {
  search?: string;
  eventType?: string;
  limit?: number;
  offset?: number;
};

function caseMatchesFilters(item: Case, filters: CaseListFilters): boolean {
  if (filters.search) {
    const term = filters.search.toLowerCase();
    const ref = item.caseNumber.toLowerCase();
    const name = item.teacherName.toLowerCase();
    if (!ref.includes(term) && !name.includes(term)) return false;
  }
  if (filters.status && item.status !== filters.status) return false;
  if (filters.matterType && item.matterType !== filters.matterType) return false;
  if (filters.province && item.province !== filters.province) return false;
  if (filters.overdueOnly) {
    if (["RES", "CLS"].includes(item.status)) return false;
    if (!item.dueDate || item.dueDate >= new Date()) return false;
  }
  return true;
}

async function fetchCases(filters: CaseListFilters = {}): Promise<Case[]> {
  const rows = (await CaseModel.find({}).sort({ updatedAt: -1 }).lean()) as unknown as (Case & { _id?: unknown })[];
  return hydrateMany(rows).filter(item =>
    caseMatchesFilters(item, filters)
  );
}

/**
 * Every matter in the provincial register.
 */
export async function listCases(filters: CaseListFilters = {}): Promise<Case[]> {
  if (!dbAvailable()) return [];
  return fetchCases(filters);
}

export async function listCasesPage(
  filters: CaseListFilters = {},
  page: { limit: number; offset: number } = { limit: 25, offset: 0 }
): Promise<{ rows: Case[]; total: number }> {
  if (!dbAvailable()) return { rows: [], total: 0 };
  const all = await fetchCases(filters);
  return {
    rows: all.slice(page.offset, page.offset + page.limit),
    total: all.length,
  };
}

export async function summariseCases() {
  if (!dbAvailable()) return ({ total: 0, open: 0, overdue: 0, unassigned: 0, withoutAction: 0 });
  const all = await listCases();
  const total = all.length;
  const open = all.filter(item => isOpenStatus(item.status));
  return {
    total,
    open: open.length,
    overdue: all.filter(item => isOverdue(item.status, item.dueDate)).length,
    unassigned: all.filter(
      item =>
        (item.assignedOfficerName === null ||
          item.assignedOfficerName === undefined ||
          item.assignedOfficerName === "") &&
        isOpenStatus(item.status)
    ).length,
    withoutAction: all.filter(
      item =>
        (item.actionRequired === null ||
          item.actionRequired === undefined ||
          item.actionRequired.trim() === "") &&
        isOpenStatus(item.status)
    ).length,
  };
}

export async function getCaseById(id: string | number) {
  id = String(id);
  if (!dbAvailable()) return undefined;
  const rows = await Promise.all([
    CaseModel.findById(id).lean(),
    CaseEventModel.find({ caseId: id }).sort({ createdAt: -1 }).lean(),
    ReferralModel.find({ caseId: id }).sort({ referredAt: -1 }).lean(),
    CaseDocumentModel.find({ caseId: id }).sort({ createdAt: -1 }).lean(),
  ]);
  const item = rows[0] as Case | null;
  if (!item) return undefined;
  const hydratedItem = hydrateRow(item as unknown as Case & { _id?: unknown }) as Case & { id: number };
  return {
    ...hydratedItem,
    events: hydrateMany(rows[1] as unknown as (CaseEvent & { _id?: unknown })[]),
    referrals: hydrateMany(rows[2] as unknown as (Referral & { _id?: unknown })[]),
    documents: hydrateMany(rows[3] as unknown as (CaseDocument & { _id?: unknown })[]),
  };
}

export async function getCaseByNumber(caseNumber: string) {
  const row = await CaseModel.findOne({ caseNumber }).lean();
  return row ? hydrateRow(row as unknown as Case & { _id?: unknown }) : undefined;
}

export async function createCase(
  input: {
    [K in Exclude<
      keyof Case,
      "id" | "caseNumber" | "year" | "province" | "dateReceived"
    >]?: Case[K];
  } & {
    province: string;
    dateReceived: Date;
  }
) {
  const year = input.dateReceived.getUTCFullYear();
  const provinceCode = input.province.toUpperCase().replace(/\s+/g, "-");
  const prefix = `PM/${provinceCode}/${year}/`;
  const existing = await CaseModel.find({}).lean();
  const rows = existing as unknown as { caseNumber: string }[];
  const highest = rows.reduce((max, row) => {
    if (!row.caseNumber.startsWith(prefix)) return max;
    const sequence = Number.parseInt(row.caseNumber.slice(prefix.length), 10);
    return Number.isFinite(sequence) && sequence > max ? sequence : max;
  }, 0);
  const caseNumber = `${prefix}${String(highest + 1).padStart(5, "0")}`;
  const created = await CaseModel.create({
    ...input,
    year,
    caseNumber,
  });
  return getCaseByNumber(caseNumber);
}

export async function updateCase(id: string | number, updates: Partial<Case>) {
  id = String(id);
  const sanitized = Object.fromEntries(
    Object.entries(updates).filter(([, value]) => value !== undefined)
  );
  if (Object.keys(sanitized).length) {
    await CaseModel.updateOne({ _id: id }, sanitized);
  }
  return getCaseById(id);
}

export async function addCaseEvent(input: {
  caseId: string;
  eventType: string;
  note: string;
  actorId: string;
  actorName?: string | null;
}) {
  await CaseEventModel.create(input);
  return getCaseById(input.caseId);
}

export async function createReferral(input: {
  caseId: string;
  destination: string;
  reason: string;
  criteria?: string[];
  isLegal?: boolean;
  directorNotifiedName?: string | null;
  responseDueDate?: Date | null;
  statementClaim?: string | null;
  statementVerified?: string | null;
  statementUnresolved?: string | null;
  statementAdviceRequired?: string | null;
  referredById: string;
  referredByName?: string | null;
}) {
  const now = new Date();
  await ReferralModel.create({
    caseId: input.caseId,
    destination: input.destination,
    reason: input.reason,
    criteria: input.criteria?.join(",") ?? null,
    isLegal: input.isLegal ?? false,
    directorNotifiedName: input.directorNotifiedName ?? null,
    directorNotifiedAt: input.directorNotifiedName ? now : null,
    responseDueDate: input.responseDueDate ?? null,
    statementClaim: input.statementClaim ?? null,
    statementVerified: input.statementVerified ?? null,
    statementUnresolved: input.statementUnresolved ?? null,
    statementAdviceRequired: input.statementAdviceRequired ?? null,
    referredAt: now,
  });
  // §6: a legal matter goes to the Legal Section, everything else to REF.
  const nextStatus = input.isLegal ? "LEG" : "REF";
  await CaseModel.updateOne({ _id: input.caseId }, {
    status: nextStatus,
    sectionReferred: input.destination,
    dateReferred: now,
    referredByName: input.referredByName ?? null,
    dateReferredAt: now,
    // §14 leaving the province escalates to the National Section (level 3);
    // a legal matter also sits with the Legal Section (level 6).
    escalationLevel: input.isLegal ? 6 : 3,
  });
  await CaseEventModel.create({
    caseId: input.caseId,
    eventType: input.isLegal ? "legal_referral" : "referral",
    note: `Referred to ${input.destination}: ${input.reason}`,
    actorId: input.referredById,
    actorName: input.referredByName,
  });
  return getCaseById(input.caseId);
}

/** §11 log a document against a matter's case file. */
export async function addCaseDocument(input: {
  caseId: string;
  documentClass: string;
  title: string;
  note?: string | null;
  fileKey?: string | null;
  fileName?: string | null;
  fileSize?: number | null;
  mimeType?: string | null;
  loggedById: string;
  loggedByName?: string | null;
}) {
  await CaseDocumentModel.create({
    caseId: input.caseId,
    documentClass: input.documentClass,
    title: input.title,
    note: input.note ?? null,
    fileKey: input.fileKey ?? null,
    fileName: input.fileName ?? null,
    fileSize: input.fileSize ?? null,
    mimeType: input.mimeType ?? null,
    loggedById: input.loggedById,
    loggedByName: input.loggedByName,
  });
  await CaseEventModel.create({
    caseId: input.caseId,
    eventType: "document",
    note: `Case file updated: ${input.title} (${input.documentClass})`,
    actorId: input.loggedById,
    actorName: input.loggedByName,
  });
  return getCaseById(input.caseId);
}

/**
 * Remove a document from a matter's case file, and record that it happened.
 */
export async function deleteCaseDocument(input: {
  id: string;
  caseId: string;
  actorId: string;
  actorName?: string | null;
}) {
  const existing = await CaseDocumentModel.findOne({
    _id: input.id,
    caseId: input.caseId,
  }).lean();
  if (!existing) return null;

  await CaseDocumentModel.deleteOne({ _id: input.id });
  await CaseEventModel.create({
    caseId: input.caseId,
    eventType: "document",
    note: `Case file: removed ${(existing as unknown as CaseDocument).title} (${(existing as unknown as CaseDocument).documentClass})${(existing as unknown as CaseDocument).fileName ? `-${(existing as unknown as CaseDocument).fileName}` : ""}`,
    actorId: input.actorId,
    actorName: input.actorName,
  });

  return {
    fileKey: (existing as unknown as CaseDocument).fileKey,
    case: await getCaseById(input.caseId),
  };
}

/** §12D follow-up: record the National Section's response to a referral. */
export async function recordReferralResponse(input: {
  referralId: string;
  responseSummary: string;
  responseReceivedAt?: Date | null;
  recordedById: string;
  recordedByName?: string | null;
}) {
  const existing = await ReferralModel.findById(input.referralId).lean();
  const referral = existing as Referral | null;
  if (!referral) throw new Error("Referral not found");
  const receivedAt = input.responseReceivedAt ?? new Date();
  await ReferralModel.updateOne(
    { _id: input.referralId },
    {
      responseSummary: input.responseSummary,
      responseReceivedAt: receivedAt,
      status: "received",
    }
  );
  // §12D: "keep the matter moving." A response means the matter is no longer
  // with the National Section, so it must leave the REF/LEG/AV statuses.
  const before = await getCaseById(referral.caseId);
  const resume = before ? statusAfterReferralResponse(before.status) : null;
  if (resume && before?.status !== resume) {
    const nextAction =
      before?.actionRequired?.trim() ||
      `Act on advice received from ${referral.destination}`;
    await updateCase(referral.caseId, {
      status: resume,
      actionRequired: nextAction,
    });
  }
  await CaseEventModel.create({
    caseId: referral.caseId,
    eventType: "advice_received",
    note: `Advice received from ${referral.destination}: ${input.responseSummary}`,
    // The acting officer, not the referral's author.
    actorId: input.recordedById,
    actorName: input.recordedByName ?? referral.referredByName,
  });
  return getCaseById(referral.caseId);
}
export async function getDashboardData() {
  const allCases = await listCases();
  const monitoring = await getCaseMonitoring(allCases);
  const activeCases = allCases.filter(
    item => !["RES", "CLS"].includes(item.status)
  );
  const overdue = allCases.filter(
    item =>
      item.dueDate &&
      item.dueDate < new Date() &&
      !["RES", "CLS"].includes(item.status)
  );
  const dueSoon = allCases.filter(item => {
    if (!item.dueDate || ["RES", "CLS"].includes(item.status)) return false;
    const diff = item.dueDate.getTime() - Date.now();
    return diff >= 0 && diff <= 7 * 24 * 60 * 60 * 1000;
  });
  const statusCounts = allCases.reduce<Record<string, number>>((acc, item) => {
    acc[item.status] = (acc[item.status] || 0) + 1;
    return acc;
  }, {});
  const matterCounts = allCases.reduce<Record<string, number>>((acc, item) => {
    acc[item.matterType] = (acc[item.matterType] || 0) + 1;
    return acc;
  }, {});
  const provinceCounts = allCases.reduce<Record<string, number>>(
    (acc, item) => {
      acc[item.province] = (acc[item.province] || 0) + 1;
      return acc;
    },
    {}
  );
  // Grouped over the full overdue set, not the six rows the attention table
  // shows, so the province figures agree with the overdue total.
  const overdueByProvince = Object.entries(
    overdue.reduce<Record<string, { count: number; longest: number }>>(
      (acc, item) => {
        const current = acc[item.province] ?? { count: 0, longest: 0 };
        current.count += 1;
        current.longest = Math.max(current.longest, daysOverdue(item.dueDate));
        acc[item.province] = current;
        return acc;
      },
      {}
    )
  )
    .map(([province, value]) => ({ province, ...value }))
    .sort((a, b) => b.count - a.count || b.longest - a.longest);
  return {
    totals: {
      all: allCases.length,
      active: activeCases.length,
      overdue: overdue.length,
      dueSoon: dueSoon.length,
    },
    statusCounts,
    matterCounts,
    provinceCounts,
    overdueByProvince,
    monitoring,
    director: getDirectorDesk(allCases),
    intakeByMonth: getMonthlyIntake(allCases),
    closure: getClosureStats(allCases),
    recent: allCases.slice(0, 6),
    overdueCases: overdue.slice(0, 6),
  };
}

/**
 * Monthly intake for the trailing six months, oldest first. Months with no
 * matters are emitted as zero rather than omitted so the series keeps an even
 * spacing and a gap is not read as a quiet month.
 */
/**
 * §12B, the Professional Assistant's case monitoring. The manual lists exactly
 * six things the register must surface, and the order it lists them is the order
 * they are returned in:
 *
 *   new matters · outstanding matters · delay matters · legal matters ·
 *   matters awaiting National Section responses · matters requiring the
 *   Director's attention
 *
 * Every category carries the matters in it, not just a count: the PA's job is to
 * act on the list, and a number that cannot be clicked into is no use at 8am.
 */
async function getCaseMonitoring(allCases: Case[]) {
  const open = allCases.filter(item => isOpenStatus(item.status));
  const now = Date.now();

  // A pending referral is a National Section that has not answered. The manual's
  // example is "Referred to Legal on 10 September-advice outstanding", so the
  // age of the referral is what matters, not the age of the matter.
  const allReferrals = (await ReferralModel.find({}).lean()) as unknown as Referral[];
  const pendingByCase = new Map<string, Referral[]>();
  for (const referral of allReferrals) {
    if (referral.status !== "pending") continue;
    const list = pendingByCase.get(referral.caseId) ?? [];
    list.push(referral);
    pendingByCase.set(referral.caseId, list);
  }

  const awaitingResponse = open
    .filter(item => pendingByCase.has(item.id))
    .map(item => ({
      id: item.id,
      caseNumber: item.caseNumber,
      teacherName: item.teacherName,
      province: item.province,
      matterType: item.matterType,
      status: item.status,
      assignedOfficerName: item.assignedOfficerName,
      // How long the National Section has had it, which is the follow-up clock
      // §12D tells the PA to keep.
      //
      // `Math.min` over the pending referrals, not `Math.max`: the wait runs from
      // the referral that has been outstanding longest, because that is the one
      // due to be chased. Taking the newest made a matter with two outstanding
      // referrals report the shorter of the two waits, and the list below is
      // sorted longest-first precisely to surface the referral that has waited
      // longest-so the second-most-overdue referral in the office could never
      // reach the top of its own list.
      daysWaiting: Math.max(
        0,
        Math.floor(
          (now -
            Math.min(
              ...pendingByCase
                .get(item.id)!
                .map(r => new Date(r.referredAt).getTime())
            )) /
            86_400_000
        )
      ),
      responseDueDate: pendingByCase
        .get(item.id)!
        .map(r => r.responseDueDate)
        .find(Boolean) as Date | null,
      destination: pendingByCase.get(item.id)![0]?.destination ?? "",
      overdueOnFollowUp:
        pendingByCase
          .get(item.id)!
          .some(
            r =>
              r.responseDueDate && new Date(r.responseDueDate).getTime() < now
          ) ?? false,
    }))
    .sort((a, b) => b.daysWaiting - a.daysWaiting);

  // §12B.6 and §12C both turn on the same pair the server and the brief form
  // use: `briefNeedsDecision`, which is true when the matter is flagged *or*
  // already sitting at DEC. Filtering on `decisionRequired` alone listed neither
  // of these two panels for a matter the Director is being asked about, while
  // `saveBrief` refuses a brief for exactly that matter unless its two decision
  // sections are filled in-so the PA was shown nothing to prepare and then
  // told the brief was incomplete. `shared/delegation.ts` states the pair as the
  // rule; it is read from there rather than restated.
  const openBriefs = open
    .filter(
      item =>
        briefNeedsDecision(item.decisionRequired, item.status) &&
        !item.briefIssue
    )
    .map(item => ({
      id: item.id,
      caseNumber: item.caseNumber,
      teacherName: item.teacherName,
      province: item.province,
      matterType: item.matterType,
      status: item.status,
      escalationLevel: item.escalationLevel,
      daysOpen: daysBetween(item.dateReceived, new Date()) ?? 0,
    }))
    .sort(
      (a, b) => b.escalationLevel - a.escalationLevel || b.daysOpen - a.daysOpen
    );

  const openIds = new Set(open.map(item => item.id));
  return {
    /** §12B.1 Matters received and not yet picked up. */
    newMatters: open.filter(item => item.status === "NEW").map(slimCase),
    /** §12B.2 Everything still open, most overdue at the top. */
    outstanding: open
      .map(item => ({
        ...slimCase(item),
        daysOpen: daysBetween(item.dateReceived, new Date()) ?? 0,
      }))
      .sort((a, b) => b.daysOpen - a.daysOpen),
    /** §12B.3 Matters past their due date. */
    delayMatters: open
      .filter(item => item.dueDate && new Date(item.dueDate).getTime() < now)
      .map(item => ({
        ...slimCase(item),
        daysOverdue: daysOverdue(item.dueDate),
      }))
      .sort((a, b) => b.daysOverdue - a.daysOverdue),
    /** §12B.4 Legal matters, plus anything held with the Legal Section. */
    legalMatters: allCases
      .filter(
        item =>
          item.matterType === "Legal" ||
          item.status === "LEG" ||
          allReferrals.some(r => r.caseId === item.id && r.isLegal)
      )
      .map(slimCase),
    /** §12B.5 Referred out and still waiting on a National Section. */
    awaitingResponse,
    /** §12B.6 Flagged for the Director's attention, plus anything already at DEC. */
    requiringDecision: open
      .filter(item => briefNeedsDecision(item.decisionRequired, item.status))
      .map(item => ({ ...slimCase(item), hasBrief: Boolean(item.briefIssue) }))
      .sort((a, b) => Number(a.hasBrief) - Number(b.hasBrief)),
    /** §12C. Matters flagged for decision with no brief prepared yet. */
    briefsToPrepare: openBriefs,
    counts: {
      newMatters: open.filter(item => item.status === "NEW").length,
      outstanding: open.length,
      delayMatters: open.filter(
        item => item.dueDate && new Date(item.dueDate).getTime() < now
      ).length,
      legalMatters: allCases.filter(
        item =>
          item.matterType === "Legal" ||
          item.status === "LEG" ||
          allReferrals.some(r => r.caseId === item.id && r.isLegal)
      ).length,
      awaitingResponse: awaitingResponse.length,
      requiringDecision: open.filter(item =>
        briefNeedsDecision(item.decisionRequired, item.status)
      ).length,
      briefsToPrepare: openBriefs.length,
    },
    openTotal: openIds.size,
  };
}

/** The columns a monitoring list needs, so the payload stays small. */
function slimCase(item: Case) {
  return {
    id: item.id,
    caseNumber: item.caseNumber,
    teacherName: item.teacherName,
    province: item.province,
    matterType: item.matterType,
    status: item.status,
    assignedOfficerName: item.assignedOfficerName,
  };
}

/**
 * The completed matters, most recently closed first.
 *
 * The register shows closed matters if you filter for them, but nothing surfaces
 * the fact that a matter *finished*: the board and the Director's desk are open
 * matters only, and the sanctity of the register is nearly its whole point. So
 * the closed set gets its own small list, newest first, ending where the open
 * lists begin. Used by both the register's panel and the Director's desk, so
 * the two agree about what "recently closed" means.
 */
export function getRecentlyClosed(allCases: Case[], limit = 20) {
  return allCases
    .filter(
      (item): item is Case & { dateClosed: Date } =>
        ["RES", "CLS"].includes(item.status) && !!item.dateClosed
    )
    .map(item => ({
      ...slimCase(item),
      dateClosed: item.dateClosed,
      communicatedByName: item.communicatedByName,
      daysToClose: daysBetween(item.dateReceived, item.dateClosed),
    }))
    .sort((a, b) => b.dateClosed.getTime() - a.dateClosed.getTime())
    .slice(0, limit);
}

/**
 * §6 / §12C / §13F-the Director's desk: the matters that are for the Director
 * or have been raised to him. The overview a Director lands on leads with this
 * rather than the monitoring lists that belong to the officer and the PA, so
 * his screen is his inbox, not the whole province's.
 *
 * A pure function of the cases passed in-no referrals, no database-because
 * none of the four lists needs a join, and a pure function is one that can be
 * unit-tested without a connection. It is read from the same `allCases` as the
 * rest of the dashboard, so the counts on the desk agree with the figures
 * beside them.
 *
 * What counts as "for the Director":
 *   awaitingDecision -flagged §12B, or already sitting at DEC. The same pair
 *     `briefNeedsDecision` states and the weekly brief's §F reads.
 *   raisedToDirector -the §14 ladder at level 2 or higher. Level 2 is
 *     "Director, Provincial Matters-requires the Director's decision or
 *     intervention". Levels 3-6 have left the province but still sit on his
 *     watch, so they are listed with their rung rather than hidden.
 *   urgent           -priority "urgent", or promoted to ESC; the same pair the
 *     weekly brief's §A surfaces.
 *   overdue          -still open and past its due date.
 */
export function getDirectorDesk(allCases: Case[]) {
  const open = allCases.filter(item => isOpenStatus(item.status));
  const now = new Date();

  const awaitingDecision = open
    .filter(item => briefNeedsDecision(item.decisionRequired, item.status))
    .map(item => ({
      ...slimCase(item),
      hasBrief: Boolean(item.briefIssue),
      issueRequiringDecision:
        item.briefIssueRequiringDecision ?? item.actionRequired,
      recommendation: item.briefRecommendation,
      daysOutstanding: daysOutstanding(item.dueDate),
    }))
    .sort(
      (a, b) =>
        Number(a.hasBrief) - Number(b.hasBrief) ||
        b.daysOutstanding - a.daysOutstanding
    );

  const raisedToDirector = open
    .filter(item => item.escalationLevel >= 2)
    .map(item => ({
      ...slimCase(item),
      escalationLevel: item.escalationLevel,
      daysOpen: daysBetween(item.dateReceived, now) ?? 0,
    }))
    .sort(
      (a, b) => a.escalationLevel - b.escalationLevel || b.daysOpen - a.daysOpen
    );

  const urgent = open
    .filter(item => item.priority === "urgent" || item.status === "ESC")
    .map(item => ({
      ...slimCase(item),
      daysOverdue: daysOverdue(item.dueDate),
    }))
    .sort((a, b) => b.daysOverdue - a.daysOverdue);

  const overdue = open
    .filter(
      item => item.dueDate && new Date(item.dueDate).getTime() < now.getTime()
    )
    .map(item => ({
      ...slimCase(item),
      daysOverdue: daysOverdue(item.dueDate),
    }))
    .sort((a, b) => b.daysOverdue - a.daysOverdue);

  const recentlyClosed = getRecentlyClosed(allCases);

  return {
    awaitingDecision,
    raisedToDirector,
    urgent,
    overdue,
    recentlyClosed,
    counts: {
      awaitingDecision: awaitingDecision.length,
      raisedToDirector: raisedToDirector.length,
      urgent: urgent.length,
      overdue: overdue.length,
      recentlyClosed: recentlyClosed.length,
    },
  };
}

function getMonthlyIntake(allCases: Case[]) {
  const now = new Date();
  const months: {
    key: string;
    label: string;
    received: number;
    closed: number;
  }[] = [];
  for (let offset = 5; offset >= 0; offset -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - offset, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    months.push({
      key,
      label: d.toLocaleDateString("en-AU", { month: "short" }),
      received: 0,
      closed: 0,
    });
  }
  const byKey = new Map(months.map(m => [m.key, m]));
  for (const item of allCases) {
    const received = byKey.get(monthKey(item.dateReceived));
    if (received) received.received += 1;
    if (item.dateClosed) {
      const closed = byKey.get(monthKey(item.dateClosed));
      if (closed) closed.closed += 1;
    }
  }
  return months;
}

function monthKey(value: Date | string) {
  const d = new Date(value);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

/**
 * How long matters actually take to close, plus the open load waiting on each
 * officer. The division rate is the useful one for a director: it is the share
 * of matters closed out of everything received, not just the closed subset.
 */
function getClosureStats(allCases: Case[]) {
  const closed = allCases.filter(
    (item): item is Case & { dateClosed: Date } =>
      ["RES", "CLS"].includes(item.status) && !!item.dateClosed
  );
  const durations = closed
    .map(item => daysBetween(item.dateReceived, item.dateClosed))
    .filter(days => days !== null);
  const open = allCases.filter(item => isOpenStatus(item.status));
  const byOfficer = open.reduce<Record<string, number>>((acc, item) => {
    const key = item.assignedOfficerName || "Unassigned";
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});
  return {
    closedTotal: closed.length,
    closureRate: allCases.length
      ? Math.round((closed.length / allCases.length) * 100)
      : 0,
    medianDays: median(durations),
    oldestOpenDays: open.reduce(
      (max, item) =>
        Math.max(max, daysBetween(item.dateReceived, new Date()) ?? 0),
      0
    ),
    openByOfficer: Object.entries(byOfficer)
      .map(([name, open]) => ({ name, open }))
      .sort((a, b) => b.open - a.open || a.name.localeCompare(b.name)),
  };
}

function daysOverdue(dueDate?: Date | string | null) {
  if (!dueDate) return 0;
  return Math.max(
    0,
    Math.floor((Date.now() - new Date(dueDate).getTime()) / 86_400_000)
  );
}

function daysBetween(from: Date | string, to: Date | string): number | null {
  const start = new Date(from).getTime();
  const end = new Date(to).getTime();
  if (Number.isNaN(start) || Number.isNaN(end)) return null;
  return Math.max(0, Math.floor((end - start) / 86_400_000));
}

function median(values: number[]) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2
    ? sorted[mid]
    : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}


// ---------------------------------------------------------------------------
// Platform oversight (super admin)
// ---------------------------------------------------------------------------

export type UserReferenceCounts = {
  casesCreated: number;
  casesAssigned: number;
  events: number;
  referrals: number;
  documents: number;
  total: number;
};

const NO_REFERENCES: UserReferenceCounts = {
  casesCreated: 0,
  casesAssigned: 0,
  events: 0,
  referrals: 0,
  documents: 0,
  total: 0,
};

export async function listUsers() {
  if (!dbAvailable()) return [];
  const rows = hydrateMany((await UserModel.find({}).sort({ role: 1, name: 1 }).lean()) as unknown as (User & { _id?: unknown })[]);
  const references = await getUserReferenceCounts();
  return rows.map(row => ({
    ...row,
    isProvisioned: Boolean(row.authUserId || row.passwordHash),
    references: references.get(row.id) ?? NO_REFERENCES,
  }));
}

/** True when the username is already taken by another account. */
export async function usernameTaken(
  username: string,
  exceptId?: string | number
): Promise<boolean> {
  if (!dbAvailable()) return false;
  const rows = hydrateMany((await UserModel.find({ username: username.trim().toLowerCase() }).lean()) as unknown as (User & { _id?: unknown })[]);
  return rows.some(row => row.id !== exceptId);
}

/**
 * Everything that would be left dangling by removing an account.
 */
export async function getUserReferences(id: string | number) {
  id = String(id);
  if (!dbAvailable()) return {
    casesCreated: 0,
    casesAssigned: 0,
    events: 0,
    referrals: 0,
    documents: 0,
    total: 0,
  };
  const [created, assigned, actor, referred, filed] = await Promise.all([
    CaseModel.countDocuments({ createdById: id }),
    CaseModel.countDocuments({ assignedOfficerId: id }),
    CaseEventModel.countDocuments({ actorId: id }),
    ReferralModel.countDocuments({ referredById: id }),
    CaseDocumentModel.countDocuments({ loggedById: id }),
  ]);
  return {
    casesCreated: created,
    casesAssigned: assigned,
    events: actor,
    referrals: referred,
    documents: filed,
    total: created + assigned + actor + referred + filed,
  };
}

/** The same counts, grouped by officer. */
async function getUserReferenceCounts(): Promise<Map<string, UserReferenceCounts>> {
  const counts = new Map<string, UserReferenceCounts>();
  const [createdRows, assignedRows, actorRows, referredRows, filedRows] =
    await Promise.all([
      CaseModel.aggregate([{ $group: { _id: "$createdById", total: { $sum: 1 } } }]),
      CaseModel.aggregate([{ $group: { _id: "$assignedOfficerId", total: { $sum: 1 } } }]),
      CaseEventModel.aggregate([{ $group: { _id: "$actorId", total: { $sum: 1 } } }]),
      ReferralModel.aggregate([{ $group: { _id: "$referredById", total: { $sum: 1 } } }]),
      CaseDocumentModel.aggregate([{ $group: { _id: "$loggedById", total: { $sum: 1 } } }]),
    ]);
  const group = (rows: { _id: unknown; total: number }[]) => {
    const map = new Map<string, number>();
    for (const row of rows) map.set(String(row._id), Number(row.total));
    return map;
  };
  const created = group(createdRows);
  const assigned = group(assignedRows);
  const actor = group(actorRows);
  const referred = group(referredRows);
  const filed = group(filedRows);
  const owners = new Set<string>([
    ...created.keys(),
    ...assigned.keys(),
    ...actor.keys(),
    ...referred.keys(),
    ...filed.keys(),
  ]);
  for (const id of owners) {
    const reference: UserReferenceCounts = {
      casesCreated: created.get(id) ?? 0,
      casesAssigned: assigned.get(id) ?? 0,
      events: actor.get(id) ?? 0,
      referrals: referred.get(id) ?? 0,
      documents: filed.get(id) ?? 0,
      total: 0,
    };
    reference.total =
      reference.casesCreated +
      reference.casesAssigned +
      reference.events +
      reference.referrals +
      reference.documents;
    counts.set(id, reference);
  }
  return counts;
}

export async function findUserIdByName(name: string) {
  if (!dbAvailable()) return null;
  const row = await UserModel.findOne({ name }).lean();
  return row ? hydrateRow(row as unknown as User & { _id?: unknown }).id : null;
}

export async function deleteUser(id: string | number) {
  id = String(id);
  await UserModel.deleteOne({ _id: id });
  return { ok: true as const };
}

export async function getAuthUserIdForUser(id: string | number): Promise<string | null> {
  id = String(id);
  if (!dbAvailable()) return null;
  const row = await UserModel.findById(id).lean();
  return row ? (row as unknown as User).authUserId ?? null : null;
}

export async function findUserByIdentifier(identifier: string): Promise<User | null> {
  if (!dbAvailable()) return null;
  const byEmail = await UserModel.findOne({
    email: { $regex: `^${escapeRegex(identifier.trim())}$`, $options: "i" },
  }).lean();
  if (byEmail) return hydrateRow(byEmail as unknown as User & { _id?: unknown });
  const byUsername = await UserModel.findOne({
    username: identifier.trim().toLowerCase(),
  }).lean();
  return byUsername
    ? hydrateRow(byUsername as unknown as User & { _id?: unknown })
    : null;
}

export async function findUserByEmail(email: string): Promise<User | null> {
  const row = await getUserByEmail(email);
  return row ? hydrateRow(row as unknown as User & { _id?: unknown }) : null;
}

export async function getUserByEmail(email: string) {
  if (!dbAvailable()) return undefined;
  const row = await UserModel.findOne({
    email: { $regex: `^${escapeRegex(email.trim().toLowerCase())}$`, $options: "i" },
  }).lean();
  return row ? hydrateRow(row as unknown as User & { _id?: unknown }) : undefined;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function setUserUsername(id: string | number, username: string) {
  id = String(id);
  await UserModel.updateOne({ _id: id }, { username: username.trim().toLowerCase() });
}

export async function setUserDisplayName(id: string | number, name: string) {
  id = String(id);
  await UserModel.updateOne({ _id: id }, { name });
}

export async function linkAuthUser(id: string | number, authUserId: string) {
  id = String(id);
  const existing = await UserModel.findById(id).lean();
  if ((existing as unknown as User)?.authUserId) {
    throw new Error(
      "This account is already linked to an identity. Deactivate or remove it before creating another."
    );
  }
  await UserModel.updateOne({ _id: id }, { authUserId });
  return getUserById(id);
}

export async function touchLastSignedIn(id: string | number, at: Date): Promise<void> {
  id = String(id);
  await UserModel.updateOne({ _id: id }, { lastSignedIn: at });
}

export async function getUserById(id: string | number) {
  id = String(id);
  if (!dbAvailable()) return undefined;
  const row = await UserModel.findById(id).lean();
  return row ? hydrateRow(row as unknown as User & { _id?: unknown }) : undefined;
}

export async function clearAuthLink(id: string | number) {
  id = String(id);
  await UserModel.updateOne({ _id: id }, { authUserId: null });
}

export async function createUser(input: {
  openId: string;
  name: string;
  email?: string | null;
  username?: string | null;
  role: Role;
  authUserId?: string | null;
  passwordHash?: string | null;
}) {
  if (!dbAvailable()) throw new Error("Database is not available");
  await UserModel.create({
    openId: input.openId,
    name: input.name,
    email: input.email ?? null,
    username: input.username?.trim().toLowerCase() || null,
    loginMethod: "platform",
    role: input.role,
    isActive: true,
    authUserId: input.authUserId ?? null,
    passwordHash: input.passwordHash ?? null,
  });
  return getUserByAuthUserIdOrOpenId(input.authUserId, input.openId);
}

async function getUserByAuthUserIdOrOpenId(
  authUserId: string | null | undefined,
  openId: string
) {
  if (authUserId) {
    const list = await listUsers();
    const found = list.find(u => u.authUserId === authUserId);
    if (found) return found;
  }
  const row = await UserModel.findOne({ openId }).lean();
  return row as unknown as User | undefined;
}

export async function setUserRole(id: string | number, role: string) {
  id = String(id);
  await UserModel.updateOne({ _id: id }, { role });
  return listUsers();
}

export async function setUserActive(id: string | number, isActive: boolean) {
  id = String(id);
  await UserModel.updateOne({ _id: id }, { isActive });
  return listUsers();
}

/**
 * The audit trail, newest first, with the case joined in.
 */
export async function listAuditLog(filters: AuditFilters = {}) {
  if (!dbAvailable()) return { rows: [], total: 0 };
  const limit = Math.min(Math.max(filters.limit ?? 50, 1), 500);
  const offset = Math.max(filters.offset ?? 0, 0);
  const search = filters.search?.trim();
  const term = search ? `%${search}%` : null;

  let rows = hydrateMany((await CaseEventModel.find({}).sort({ createdAt: -1 }).lean()) as unknown as (CaseEvent & { _id?: unknown })[]);
  if (filters.eventType) {
    rows = rows.filter(row => row.eventType === filters.eventType);
  }
  if (term) {
    const needle = search!.toLowerCase();
    rows = rows.filter(
      row =>
        row.note.toLowerCase().includes(needle) ||
        (row.actorName ?? "").toLowerCase().includes(needle) ||
        row.eventType.toLowerCase().includes(needle)
    );
  }
  const total = rows.length;
  rows = rows
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .slice(offset, offset + limit);
  const caseCache = new Map<string, Case>();
  for (const row of rows) {
    if (!caseCache.has(row.caseId)) {
      const c = await getCaseById(row.caseId);
      if (c) caseCache.set(row.caseId, c);
    }
  }
  const display = rows.map(row => ({
    id: row.id,
    caseId: row.caseId,
    caseNumber: caseCache.get(row.caseId)?.caseNumber ?? null,
    teacherName: caseCache.get(row.caseId)?.teacherName ?? null,
    eventType: row.eventType,
    note: row.note,
    actorId: row.actorId,
    actorName: row.actorName,
    createdAt: row.createdAt,
  }));
  return { rows: display, total };
}

export async function listAuditEventTypes() {
  if (!dbAvailable()) return [];
  const rows = await CaseEventModel.distinct("eventType");
  return rows.sort();
}

/** Provinces with at least one matter, for the oversight filter. */
export async function listProvinces() {
  if (!dbAvailable()) return [];
  const rows = await CaseModel.distinct("province");
  return (rows as string[]).filter(Boolean).sort();
}

/**
 * The officers the assignment pickers offer: every active account by name.
 */
export async function listActiveOfficerNames() {
  if (!dbAvailable()) return [];
  const rows = await UserModel.find({ isActive: true }).sort({ name: 1 }).lean();
  return (rows as unknown as User[]).map(row => row.name).filter(Boolean);
}

/** Officers currently carrying matters, for the oversight reassignment picker. */
export async function listOfficers() {
  if (!dbAvailable()) return [];
  const rows = await CaseModel.distinct("assignedOfficerName");
  return (rows as (string | null)[])
    .filter((name): name is string => Boolean(name))
    .sort();
}
export function monthWindows(now: Date | number, count: number) {
  const reference = new Date(now);
  const windows: { key: string; start: Date; end: Date }[] = [];

  for (let offset = count - 1; offset >= 0; offset -= 1) {
    const start = new Date(reference);
    start.setHours(0, 0, 0, 0);
    start.setDate(1);
    start.setMonth(start.getMonth() - offset);

    const end = new Date(start);
    end.setMonth(end.getMonth() + 1);

    windows.push({
      key: `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, "0")}`,
      start,
      end,
    });
  }

  return windows;
}

export async function getSystemStats() {
  const [allCases, allUsers, audit] = await Promise.all([
    listCases(),
    listUsers(),
    listAuditLog({ limit: 1 }),
  ]);

  const now = Date.now();
  const isOpen = (status: string) => !["RES", "CLS"].includes(status);
  const active = allCases.filter(item => isOpen(item.status));
  const overdue = active.filter(
    item => item.dueDate && item.dueDate.getTime() < now
  );

  const tally = <T extends string>(rows: T[]) =>
    rows.reduce<Record<string, number>>((acc, value) => {
      acc[value] = (acc[value] || 0) + 1;
      return acc;
    }, {});

  // Matters received per month over the trailing 12 months, oldest first. The
  // windows come from `monthWindows`, which owns the boundary arithmetic and the
  // reason it has to start at midnight.
  const inWindow = (
    value: Date | string | null | undefined,
    win: { start: Date; end: Date }
  ) => {
    if (!value) return false;
    const t = new Date(value).getTime();
    return t >= win.start.getTime() && t < win.end.getTime();
  };

  const monthly = monthWindows(now, 12).map(win => ({
    month: win.key,
    received: allCases.filter(item => inWindow(item.dateReceived, win)).length,
    closed: allCases.filter(item => inWindow(item.dateClosed, win)).length,
  }));

  return {
    totals: {
      matters: allCases.length,
      active: active.length,
      overdue: overdue.length,
      overdueRate: active.length
        ? Math.round((overdue.length / active.length) * 100)
        : 0,
      users: allUsers.length,
      activeUsers: allUsers.filter(user => user.isActive).length,
      // The real count, not the length of a capped page of the trail. Reading
      // one row is enough: `total` is counted under the same predicate, so a
      // register with four thousand events reports four thousand rather than
      // stopping at whichever page size the query happened to ask for.
      auditEvents: audit.total,
    },
    byProvince: Object.entries(tally(allCases.map(item => item.province)))
      .map(([province, count]) => ({ province, count }))
      .sort(
        (a, b) => b.count - a.count || a.province.localeCompare(b.province)
      ),
    byStatus: Object.entries(tally(allCases.map(item => item.status)))
      .map(([status, count]) => ({ status, count }))
      .sort((a, b) => b.count - a.count || a.status.localeCompare(b.status)),
    byMatterType: Object.entries(tally(allCases.map(item => item.matterType)))
      .map(([matterType, count]) => ({ matterType, count }))
      .sort(
        (a, b) => b.count - a.count || a.matterType.localeCompare(b.matterType)
      ),
    byRole: Object.entries(tally(allUsers.map(item => item.role)))
      .map(([role, count]) => ({ role, count }))
      .sort((a, b) => b.count - a.count || a.role.localeCompare(b.role)),
    monthly,
  };
}

// ---------------------------------------------------------------------------
// §13 Director's Weekly Brief
// "Preparing a one-page weekly brief" with sections A-F. Shaped to the manual
// rather than to generic counts, because this is the Director's working
// document.
// ---------------------------------------------------------------------------

const DAY_MS = 24 * 60 * 60 * 1000;

function daysOutstanding(dueDate: Date | null): number {
  if (!dueDate) return 0;
  return Math.max(
    0,
    Math.floor((Date.now() - new Date(dueDate).getTime()) / DAY_MS)
  );
}

export async function getWeeklyBrief() {
  const all = await listCases();
  const open = all.filter(item => isOpenStatus(item.status));
  const overdue = open.filter(item => isOverdue(item.status, item.dueDate));

  // A. Urgent matters
  const urgent = open
    .filter(item => item.priority === "urgent" || item.status === "ESC")
    .map(item => ({
      id: item.id,
      caseNumber: item.caseNumber,
      province: item.province,
      teacherName: item.teacherName,
      matterSummary: item.matterSummary,
      actionRequired: item.actionRequired,
      status: item.status,
    }));

  // B. Legal matters: what the Legal Section action is
  const legal = open
    .filter(
      item =>
        item.matterType === "Legal" ||
        item.status === "LEG" ||
        item.sectionReferred === "Legal Section"
    )
    .map(item => ({
      id: item.id,
      caseNumber: item.caseNumber,
      status: item.status,
      legalActionRequired: item.actionRequired,
      daysOutstanding: daysOutstanding(item.dueDate),
    }));

  // C / D. New, pending and resolved by matter type
  const byCategory = (category: string) => {
    const rows = all.filter(item => item.matterType === category);
    return {
      new: rows.filter(item => item.status === "NEW"),
      pending: rows.filter(
        item => isOpenStatus(item.status) && item.status !== "NEW"
      ),
      resolved: rows.filter(item => !isOpenStatus(item.status)),
    };
  };

  // E. Overdue matters: case and days outstanding
  const overdueRows = overdue
    .map(item => ({
      id: item.id,
      caseNumber: item.caseNumber,
      teacherName: item.teacherName,
      assignedOfficerName: item.assignedOfficerName,
      daysOutstanding: daysOutstanding(item.dueDate),
    }))
    .sort((a, b) => b.daysOutstanding - a.daysOutstanding);

  // F. Decisions required from the Director
  const decisionsRequired = all
    .filter(item => item.decisionRequired || item.status === "DEC")
    .map(item => ({
      id: item.id,
      caseNumber: item.caseNumber,
      teacherName: item.teacherName,
      matterType: item.matterType,
      issueRequiringDecision:
        item.briefIssueRequiringDecision ?? item.actionRequired,
      recommendation: item.briefRecommendation,
      daysOutstanding: daysOutstanding(item.dueDate),
    }));

  return {
    period: new Date().toLocaleDateString("en-AU", {
      day: "2-digit",
      month: "long",
      year: "numeric",
    }),
    urgent,
    legal,
    appointment: byCategory("Appointment"),
    industrial: byCategory("Industrial & General"),
    overdue: overdueRows,
    decisionsRequired,
    totals: {
      open: open.length,
      overdue: overdue.length,
      urgent: urgent.length,
      decisions: decisionsRequired.length,
    },
  };
}

// ---------------------------------------------------------------------------
// §12E / §18.8 Monthly provincial matters report
// ---------------------------------------------------------------------------

export async function getMonthlyReport(month?: string) {
  const all = await listCases();
  const now = new Date();
  const key =
    month ??
    `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const [year, monthNumber] = key.split("-").map(Number);
  const start = new Date(year, monthNumber - 1, 1);
  const end = new Date(year, monthNumber, 1);
  const inRange = (value: Date | string | null | undefined) => {
    if (!value) return false;
    const t = new Date(value).getTime();
    return t >= start.getTime() && t < end.getTime();
  };

  const received = all.filter(item => inRange(item.dateReceived));
  const closed = all.filter(item => inRange(item.dateClosed));
  const escalated = all.filter(
    item => item.status === "ESC" || item.escalationLevel > 0
  );

  const tally = <T extends string>(rows: T[]) =>
    rows.reduce<Record<string, number>>((acc, value) => {
      acc[value] = (acc[value] || 0) + 1;
      return acc;
    }, {});

  return {
    month: key,
    label: start.toLocaleDateString("en-AU", {
      month: "long",
      year: "numeric",
    }),
    received,
    closed,
    byProvince: Object.entries(tally(received.map(item => item.province)))
      .map(([province, count]) => ({ province, count }))
      .sort((a, b) => b.count - a.count),
    byCategory: Object.entries(tally(received.map(item => item.matterType)))
      .map(([matterType, count]) => ({ matterType, count }))
      .sort((a, b) => b.count - a.count),
    byStatus: Object.entries(tally(all.map(item => item.status)))
      .map(([status, count]) => ({ status, count }))
      .sort((a, b) => b.count - a.count),
    escalated: escalated.map(item => ({
      id: item.id,
      caseNumber: item.caseNumber,
      escalationLevel: item.escalationLevel,
      status: item.status,
    })),
    totals: {
      received: received.length,
      closed: closed.length,
      outstanding: all.filter(item => isOpenStatus(item.status)).length,
      escalated: escalated.length,
    },
  };
}

// ---------------------------------------------------------------------------
// §12E Quarterly performance report
// ---------------------------------------------------------------------------

/** A quarter key such as "2026-Q3", and the calendar range it covers. */
export function quarterRange(quarter: string) {
  const match = /^(\d{4})-Q([1-4])$/.exec(quarter);
  if (!match) throw new Error(`Not a quarter: ${quarter}`);
  const year = Number(match[1]);
  const index = Number(match[2]) - 1;
  const start = new Date(year, index * 3, 1);
  const end = new Date(year, index * 3 + 3, 1);
  return { year, index, start, end };
}

function quarterKey(date: Date) {
  return `${date.getFullYear()}-Q${Math.floor(date.getMonth() / 3) + 1}`;
}

/** The four most recent quarters, newest first, for the period picker. */
export function listQuarters(count = 4) {
  const now = new Date();
  const keys: string[] = [];
  for (let back = 0; back < count; back += 1) {
    keys.push(
      quarterKey(new Date(now.getFullYear(), now.getMonth() - back * 3, 1))
    );
  }
  return keys.map(key => {
    const { start, end } = quarterRange(key);
    const lastDay = new Date(end.getTime() - 86_400_000);
    return {
      key,
      label: `Q${Math.floor(start.getMonth() / 3) + 1} ${start.getFullYear()}`,
      range: `${start.toLocaleDateString("en-AU", {
        day: "2-digit",
        month: "short",
      })} – ${lastDay.toLocaleDateString("en-AU", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })}`,
    };
  });
}

/**
 * §12E, the quarterly performance report.
 *
 * A quarterly figure on its own is not a performance report-it is a count. The
 * value is in the movement, so every headline is shown against the quarter
 * before it, and the officer table is scoped to work actually done inside the
 * quarter rather than whatever caseload someone happens to be holding today.
 */
export async function getQuarterlyReport(quarter?: string) {
  const all = await listCases();
  const now = new Date();
  const key = quarter ?? quarterKey(now);
  const { start, end } = quarterRange(key);
  const prev = quarterRange(
    quarterKey(new Date(start.getFullYear(), start.getMonth() - 3, 1))
  );

  const inRange = (
    value: Date | string | null | undefined,
    from: Date,
    to: Date
  ) => {
    if (!value) return false;
    const t = new Date(value).getTime();
    return t >= from.getTime() && t < to.getTime();
  };
  const tally = <T extends string>(rows: T[]) =>
    rows.reduce<Record<string, number>>((acc, value) => {
      acc[value] = (acc[value] || 0) + 1;
      return acc;
    }, {});

  const received = all.filter(item => inRange(item.dateReceived, start, end));
  const closed = all.filter(item => inRange(item.dateClosed, start, end));
  const prevReceived = all.filter(item =>
    inRange(item.dateReceived, prev.start, prev.end)
  );
  const prevClosed = all.filter(item =>
    inRange(item.dateClosed, prev.start, prev.end)
  );

  const closureDurations = closed
    .map(item => daysBetween(item.dateReceived, item.dateClosed!))
    .filter((days): days is number => days !== null);
  const prevDurations = prevClosed
    .map(item => daysBetween(item.dateReceived, item.dateClosed!))
    .filter((days): days is number => days !== null);

  // Month by month across the three months of the quarter, so a quarter that
  // looks flat can be seen to be three very different months.
  const months = [0, 1, 2].map(offset => {
    const mStart = new Date(start.getFullYear(), start.getMonth() + offset, 1);
    const mEnd = new Date(
      start.getFullYear(),
      start.getMonth() + offset + 1,
      1
    );
    return {
      key: `${mStart.getFullYear()}-${String(mStart.getMonth() + 1).padStart(2, "0")}`,
      label: mStart.toLocaleDateString("en-AU", { month: "short" }),
      received: all.filter(item => inRange(item.dateReceived, mStart, mEnd))
        .length,
      closed: all.filter(item => inRange(item.dateClosed, mStart, mEnd)).length,
    };
  });

  /**
   * Officer figures for the quarter, scoped to work done inside the period: a
   * matter received in the quarter counts for whoever received it, and a matter
   * closed in the quarter counts for whoever held it. Carrying today's caseload
   * into a historical quarter would misreport the people in it.
   */
  const names = new Set<string>();
  for (const item of all) {
    if (item.assignedOfficerName) names.add(item.assignedOfficerName);
    if (item.receivedByName) names.add(item.receivedByName);
  }
  const officers = Array.from(names)
    .map(name => {
      const receivedBy = all.filter(
        item =>
          item.receivedByName === name && inRange(item.dateReceived, start, end)
      );
      const heldAndClosed = all.filter(
        item =>
          item.assignedOfficerName === name &&
          ["RES", "CLS"].includes(item.status) &&
          inRange(item.dateClosed, start, end)
      );
      const nowOpen = all.filter(
        item => item.assignedOfficerName === name && isOpenStatus(item.status)
      );
      const durations = heldAndClosed
        .map(item => daysBetween(item.dateReceived, item.dateClosed!))
        .filter((days): days is number => days !== null);
      return {
        officer: name,
        received: receivedBy.length,
        closed: heldAndClosed.length,
        open: nowOpen.length,
        overdue: nowOpen.filter(item => isOverdue(item.status, item.dueDate))
          .length,
        escalations: all.filter(
          item =>
            item.assignedOfficerName === name &&
            item.escalationLevel > 0 &&
            inRange(item.updatedAt, start, end)
        ).length,
        // §17: taken on in the quarter with no assigned action.
        withoutAction: all.filter(
          item =>
            item.assignedOfficerName === name &&
            !item.actionRequired?.trim() &&
            inRange(item.dateReceived, start, end)
        ).length,
        medianTurnaroundDays: median(durations),
      };
    })
    .filter(row => row.received || row.closed || row.open)
    .sort((a, b) => b.closed - a.closed || a.officer.localeCompare(b.officer));

  const escalationsInQuarter = all
    .filter(item => inRange(item.updatedAt, start, end))
    .filter(item => item.escalationLevel > 0 || item.status === "ESC");

  const compliance = await getGoldenRuleCompliance();

  return {
    quarter: key,
    label: `Q${Math.floor(start.getMonth() / 3) + 1} ${start.getFullYear()}`,
    range: `${start.toLocaleDateString("en-AU", {
      day: "2-digit",
      month: "short",
    })} – ${new Date(end.getTime()-86_400_000).toLocaleDateString("en-AU", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    })}`,
    comparedWith: quarterKey(prev.start),
    months,
    byProvince: Object.entries(tally(received.map(item => item.province)))
      .map(([province, count]) => ({ province, count }))
      .sort((a, b) => b.count - a.count),
    byCategory: Object.entries(tally(received.map(item => item.matterType)))
      .map(([matterType, count]) => ({ matterType, count }))
      .sort((a, b) => b.count - a.count),
    byStatus: Object.entries(tally(all.map(item => item.status)))
      .map(([status, count]) => ({ status, count }))
      .sort((a, b) => b.count - a.count),
    officers,
    escalations: escalationsInQuarter.map(item => ({
      id: item.id,
      caseNumber: item.caseNumber,
      teacherName: item.teacherName,
      status: item.status,
      escalationLevel: item.escalationLevel,
    })),
    compliance: {
      breaches: compliance.breaches.length,
      compliant: compliance.compliant,
      total: compliance.total,
    },
    totals: {
      received: received.length,
      closed: closed.length,
      // Share of this quarter's intake closed inside the quarter, which is the
      // honest quarterly measure: carrying last quarter's backlog into the
      // denominator would flatter a good quarter and punish a bad one.
      closureRate: received.length
        ? Math.round((closed.length / received.length) * 100)
        : 0,
      medianDaysToClose: median(closureDurations),
      outstanding: all.filter(item => isOpenStatus(item.status)).length,
      escalated: escalationsInQuarter.length,
    },
    previous: {
      received: prevReceived.length,
      closed: prevClosed.length,
      medianDaysToClose: median(prevDurations),
    },
  };
}

// ---------------------------------------------------------------------------
// §18.9 Provincial Officer Performance Report
// §15 "Every office handling a matter should be identifiable."
// ---------------------------------------------------------------------------

export async function getOfficerPerformance() {
  const all = await listCases();
  const names = new Set<string>();
  for (const item of all) {
    if (item.assignedOfficerName) names.add(item.assignedOfficerName);
    if (item.receivedByName) names.add(item.receivedByName);
  }

  return Array.from(names)
    .sort()
    .map(name => {
      const held = all.filter(item => item.assignedOfficerName === name);
      const open = held.filter(item => isOpenStatus(item.status));
      const overdue = open.filter(item => isOverdue(item.status, item.dueDate));
      const received = all.filter(item => item.receivedByName === name);
      const closed = held.filter(
        item => !isOpenStatus(item.status) && item.dateClosed
      );
      const turnaroundDays = closed.length
        ? Math.round(
            closed.reduce((total, item) => {
              const from = new Date(item.dateReceived).getTime();
              const to = new Date(item.dateClosed!).getTime();
              return total + Math.max(0, (to - from) / DAY_MS);
            }, 0) / closed.length
          )
        : null;

      return {
        officer: name,
        held: held.length,
        open: open.length,
        overdue: overdue.length,
        received: received.length,
        closed: closed.length,
        escalations: held.filter(item => item.escalationLevel > 0).length,
        // §17: matters received but never given an assigned action.
        withoutAction: held.filter(item => !item.actionRequired?.trim()).length,
        avgTurnaroundDays: turnaroundDays,
        overdueRate: open.length
          ? Math.round((overdue.length / open.length) * 100)
          : 0,
      };
    });
}

/**
 * §17 Golden Rule compliance across the register, so the Director can see where
 * the province is breaching the principle rather than discovering it later.
 */
export async function getGoldenRuleCompliance() {
  const all = await listCases();
  const breaches: { id: string; caseNumber: string; parts: string[] }[] = [];

  for (const item of all) {
    const parts: string[] = [];
    if (isOpenStatus(item.status) && !item.actionRequired?.trim())
      parts.push("assigned_action");
    if (!isOpenStatus(item.status) && !item.outcome?.trim())
      parts.push("recorded_outcome");
    if (["REF", "LEG", "ADV"].includes(item.status) && item.dueDate) {
      if (isOverdue(item.status, item.dueDate)) parts.push("referral_followup");
    }
    if (parts.length)
      breaches.push({ id: item.id, caseNumber: item.caseNumber, parts });
  }

  return {
    compliant: all.length - breaches.length,
    total: all.length,
    breaches,
  };
}

/**
 * Point an account at a new profile image, and report the key it is now
 * serving from. The key rather than a URL is stored, because the S3 object is
 * addressed by key and the served path is derived from it-the same split the
 * case file uses for `fileKey`.
 *
 * Only the caller's own account: there is no variant that writes another
 * officer's avatar, so there is no capability to check here. A platform
 * administrator changing someone's photo is an impersonation, not an
 * administrative task.
 */
export async function setUserAvatar(userId: string | number, avatarKey: string) {
  userId = String(userId);
  await UserModel.updateOne({ _id: userId }, { avatarKey });
  return { avatarKey };
}

/** Clear the avatar, so the interface falls back to the officer's initial. */
export async function clearUserAvatar(userId: string | number) {
  userId = String(userId);
  await UserModel.updateOne({ _id: userId }, { avatarKey: null });
  return { avatarKey: null };
}

// ---------------------------------------------------------------------------
// Sessions (the app's own session store)
// ---------------------------------------------------------------------------

export type SessionRecord = {
  token: string;
  userId: string;
  device: string | null;
  createdAt: Date;
  expiresAt: Date;
};

const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 30;

export async function createSession(
  userId: string | number,
  device?: string
): Promise<string> {
  const token = randomBytes(24).toString("hex");
  await SessionModel.create({
    token,
    userId: String(userId),
    device: device ?? null,
    createdAt: new Date(),
    expiresAt: new Date(Date.now() + SESSION_TTL_MS),
  });
  return token;
}

export async function findSessionByToken(
  token: string
): Promise<SessionRecord | null> {
  const row = (await SessionModel.findOne({ token }).lean()) as unknown as SessionRecord | null;
  if (!row || new Date(row.expiresAt).getTime() < Date.now()) return null;
  return row;
}

export async function listSessionsForUser(userId: string | number): Promise<SessionRecord[]> {
  userId = String(userId);
  if (!dbAvailable()) return [];
  const rows = (await SessionModel.find({ userId }).lean()) as unknown as SessionRecord[];
  return rows
    .filter(row => new Date(row.expiresAt).getTime() >= Date.now())
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
}

export async function deleteSession(token: string): Promise<void> {
  await SessionModel.deleteOne({ token });
}

export async function deleteOtherSessions(
  userId: string | number,
  exceptToken: string | null
): Promise<number> {
  const result = await SessionModel.deleteMany({
    userId: String(userId),
    token: { $ne: exceptToken },
  });
  return (result as unknown as { deletedCount: number }).deletedCount;
}
