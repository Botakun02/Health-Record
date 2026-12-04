import {
  pgTable, uuid, text, timestamp, date, numeric, integer, jsonb, pgEnum, index,
} from "drizzle-orm/pg-core";

// Every row is owned by a user so the app can go multi-user without migrations.
export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const profiles = pgTable("profiles", {
  userId: uuid("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  fullName: text("full_name"),
  dateOfBirth: date("date_of_birth"),
  sex: text("sex"), // used to pick sex-specific reference ranges
  heightCm: numeric("height_cm"),
  weightKg: numeric("weight_kg"),
  conditions: jsonb("conditions").$type<string[]>().notNull().default([]),
  medications: jsonb("medications").$type<{ name: string; dose?: string }[]>().notNull().default([]),
  allergies: jsonb("allergies").$type<string[]>().notNull().default([]),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const reportStatus = pgEnum("report_status", [
  "uploaded",    // file stored, not processed yet
  "extracting",  // sent for extraction
  "review",      // values extracted, waiting for the user to confirm
  "confirmed",   // user confirmed, results are live
  "failed",
]);

export const reports = pgTable("reports", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  title: text("title"),
  source: text("source"),             // lab / clinic name
  collectedOn: date("collected_on"),  // sample date, not upload date
  fileKey: text("file_key"),          // path in storage; null for manually typed reports
  fileName: text("file_name"),
  mimeType: text("mime_type"),
  fileSha256: text("file_sha256"),    // dedupe re-uploads
  status: reportStatus("status").notNull().default("uploaded"),
  extractionRaw: jsonb("extraction_raw"), // model output kept for audit / re-review
  summary: text("summary"),
  error: text("error"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("reports_user_idx").on(t.userId, t.collectedOn)]);

export const results = pgTable("results", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  reportId: uuid("report_id").notNull().references(() => reports.id, { onDelete: "cascade" }),
  // as printed on the report
  rawName: text("raw_name").notNull(),
  rawValue: text("raw_value").notNull(),
  rawUnit: text("raw_unit"),
  rawRange: text("raw_range"),
  // normalized
  analyteCode: text("analyte_code"),   // LOINC code when known
  analyteName: text("analyte_name"),   // canonical display name
  value: numeric("value"),             // in canonical unit; null for qualitative results
  unit: text("unit"),                  // canonical UCUM unit
  refLow: numeric("ref_low"),
  refHigh: numeric("ref_high"),
  flag: text("flag"),                  // low | high | normal | abnormal | null
  observedOn: date("observed_on"),
  page: integer("page"),               // where it was found, for the review screen
}, (t) => [index("results_trend_idx").on(t.userId, t.analyteCode, t.observedOn)]);

export const auditLog = pgTable("audit_log", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
  action: text("action").notNull(),     // e.g. report.upload, report.extract, export, delete
  targetId: uuid("target_id"),
  at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
});
