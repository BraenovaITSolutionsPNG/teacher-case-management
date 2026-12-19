import mongoose, {
  Schema,
  model,
  type Model,
  type InferSchemaType,
} from "mongoose";

/**
 * MongoDB models for the case management register.
 *
 * The shapes mirror the tables the Drizzle schema used to define, so the
 * rest of the code can keep treating a row as the same plain object it got
 * from a query. Field names and types are unchanged.
 */

const userSchema = new Schema(
  {
    openId: { type: String, required: true, unique: true },
    name: { type: String },
    email: { type: String },
    loginMethod: { type: String, default: "platform" },
    username: { type: String },
    authUserId: { type: String },
    role: { type: String, default: "staff" },
    avatarKey: { type: String },
    passwordHash: { type: String },
    isActive: { type: Boolean, default: true },
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now },
    lastSignedIn: { type: Date, default: Date.now },
  },
  { timestamps: false }
);

const caseSchema = new Schema(
  {
    caseNumber: { type: String, required: true, unique: true },
    year: { type: Number, required: true },
    province: { type: String, required: true },
    dateReceived: { type: Date, required: true },
    teacherName: { type: String, required: true },
    employeeReference: { type: String },
    matterType: { type: String, required: true },
    matterSummary: { type: String, required: true },
    assignedOfficerId: { type: String },
    assignedOfficerName: { type: String },
    sectionReferred: { type: String },
    dateReferred: { type: Date },
    status: { type: String, default: "NEW" },
    actionRequired: { type: String },
    dueDate: { type: Date },
    outcome: { type: String },
    dateClosed: { type: Date },
    priority: { type: String, default: "normal" },
    escalationLevel: { type: Number, default: 0 },
    briefIssue: { type: String },
    briefBackground: { type: String },
    briefActionTaken: { type: String },
    briefCurrentPosition: { type: String },
    briefIssueRequiringDecision: { type: String },
    briefRecommendation: { type: String },
    briefPreparedByName: { type: String },
    briefPreparedAt: { type: Date },
    decisionRequired: { type: Boolean, default: false },
    referredByName: { type: String },
    dateReferredAt: { type: Date },
    createdById: { type: String, required: true },
    createdByName: { type: String },
    receivedByName: { type: String },
    processedByName: { type: String },
    decidedByName: { type: String },
    communicatedByName: { type: String },
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now },
  },
  { timestamps: false }
);

const caseEventSchema = new Schema(
  {
    caseId: { type: String, required: true },
    eventType: { type: String, required: true },
    note: { type: String, required: true },
    actorId: { type: String, required: true },
    actorName: { type: String },
    createdAt: { type: Date, default: Date.now },
  },
  { timestamps: false }
);

const referralSchema = new Schema(
  {
    caseId: { type: String, required: true },
    destination: { type: String, required: true },
    reason: { type: String, required: true },
    criteria: { type: String },
    isLegal: { type: Boolean, default: false },
    directorNotifiedName: { type: String },
    directorNotifiedAt: { type: Date },
    referredAt: { type: Date, default: Date.now },
    responseDueDate: { type: Date },
    responseReceivedAt: { type: Date },
    responseSummary: { type: String },
    statementClaim: { type: String },
    statementVerified: { type: String },
    statementUnresolved: { type: String },
    statementAdviceRequired: { type: String },
    status: { type: String, default: "pending" },
    referredById: { type: String, required: true },
    referredByName: { type: String },
  },
  { timestamps: false }
);

const caseDocumentSchema = new Schema(
  {
    caseId: { type: String, required: true },
    documentClass: { type: String, required: true },
    title: { type: String, required: true },
    fileKey: { type: String },
    fileName: { type: String },
    fileSize: { type: Number },
    mimeType: { type: String },
    note: { type: String },
    loggedById: { type: String, required: true },
    loggedByName: { type: String },
    createdAt: { type: Date, default: Date.now },
  },
  { timestamps: false }
);

const sessionSchema = new Schema(
  {
    token: { type: String, required: true, unique: true },
    userId: { type: String, required: true },
    device: { type: String },
    createdAt: { type: Date, default: Date.now },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: false }
);

/**
 * Stored files (case files and avatars). Content lives in MongoDB, so the
 * object store is part of the database rather than a third-party bucket.
 */
const storedFileSchema = new Schema(
  {
    key: { type: String, required: true, unique: true },
    data: { type: Buffer, required: true },
    contentType: { type: String, default: "application/octet-stream" },
  },
  { timestamps: false }
);

export const User: Model<any> = model("User", userSchema);
export const Case: Model<any> = model("Case", caseSchema);
export const CaseEvent: Model<any> = model("CaseEvent", caseEventSchema);
export const Referral: Model<any> = model("Referral", referralSchema);
export const CaseDocument: Model<any> = model("CaseDocument", caseDocumentSchema);
export const Session: Model<any> = model("Session", sessionSchema);
export const StoredFile: Model<any> = model("StoredFile", storedFileSchema);

export type UserRow = InferSchemaType<typeof userSchema>;
export type CaseRow = InferSchemaType<typeof caseSchema>;
export type CaseEventRow = InferSchemaType<typeof caseEventSchema>;
export type ReferralRow = InferSchemaType<typeof referralSchema>;
export type CaseDocumentRow = InferSchemaType<typeof caseDocumentSchema>;
export type SessionRow = InferSchemaType<typeof sessionSchema>;
export type StoredFileRow = InferSchemaType<typeof storedFileSchema>;
