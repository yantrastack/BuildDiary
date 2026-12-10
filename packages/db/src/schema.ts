import { sqliteTable, integer, text, real, uniqueIndex, index } from "drizzle-orm/sqlite-core";

const id = () => integer("id").primaryKey({ autoIncrement: true });
const createdAt = () => integer("created_at", { mode: "timestamp" }).notNull().$defaultFn(() => new Date());
const bool = (name: string, def = false) => integer(name, { mode: "boolean" }).notNull().default(def);

/* ---------- people & access ---------- */
export const users = sqliteTable("users", {
  id: id(),
  name: text("name").notNull(),
  email: text("email").unique(),
  phone: text("phone").unique(),
  passwordHash: text("password_hash").notNull(),
  role: text("role").notNull(), // see apps/web/lib/permissions.ts
  locale: text("locale").notNull().default("en"),
  hideMoney: bool("hide_money"),
  needsReview: bool("needs_review"),
  active: bool("active", true),
  telegramChatId: text("telegram_chat_id"),
  telegramLinkCode: text("telegram_link_code"),
  failedLogins: integer("failed_logins").notNull().default(0),
  lockedUntil: integer("locked_until", { mode: "timestamp" }),
  createdAt: createdAt(),
});

export const sessions = sqliteTable("sessions", {
  id: text("id").primaryKey(), // sha256 of the cookie token, never the token itself
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  expiresAt: integer("expires_at", { mode: "timestamp" }).notNull(),
  createdAt: createdAt(),
});

export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

export const auditLog = sqliteTable("audit_log", {
  id: id(),
  userId: integer("user_id"),
  action: text("action").notNull(),
  entity: text("entity").notNull(),
  entityId: integer("entity_id"),
  detail: text("detail"),
  createdAt: createdAt(),
});

/* ---------- project ---------- */
export const contacts = sqliteTable("contacts", {
  id: id(),
  name: text("name").notNull(),
  type: text("type").notNull().default("dealer"), // dealer | mastri | engineer | builder | other
  phone: text("phone"),
  gstin: text("gstin"),
  notes: text("notes"),
  createdAt: createdAt(),
});

export const stages = sqliteTable("stages", {
  id: id(),
  position: integer("position").notNull(),
  name: text("name").notNull(),
  status: text("status").notNull().default("todo"), // todo | now | done
  progress: integer("progress").notNull().default(0),
});

export const documents = sqliteTable("documents", {
  id: id(),
  folder: text("folder").notNull(), // permits | bills | quotes | plans | designs | loan | photos | warranties
  title: text("title").notNull(),
  fileKey: text("file_key").notNull(),
  mime: text("mime").notNull(),
  size: integer("size").notNull(),
  room: text("room"),
  direction: text("direction"),
  tags: text("tags"),
  status: text("status").notNull().default("ok"), // ok | review | rejected
  extracted: text("extracted"), // JSON from the document reader agent
  extractError: text("extract_error"),
  linkType: text("link_type"), // bill | permit | quote | daily | issue
  linkId: integer("link_id"),
  uploadedBy: integer("uploaded_by").references(() => users.id),
  createdAt: createdAt(),
}, (t) => [index("documents_folder_idx").on(t.folder), index("documents_link_idx").on(t.linkType, t.linkId)]);

/* ---------- money ---------- */
export const bills = sqliteTable("bills", {
  id: id(),
  contactId: integer("contact_id").notNull().references(() => contacts.id),
  billNo: text("bill_no").notNull(),
  date: text("date").notNull(), // YYYY-MM-DD
  stageId: integer("stage_id").references(() => stages.id),
  total: integer("total").notNull(), // whole rupees
  gst: integer("gst").notNull().default(0),
  paid: integer("paid").notNull().default(0),
  source: text("source").notNull().default("own"), // own | loan | family
  dueOn: text("due_on"),
  status: text("status").notNull().default("ok"), // ok | review
  documentId: integer("document_id").references(() => documents.id),
  createdBy: integer("created_by").references(() => users.id),
  createdAt: createdAt(),
}, (t) => [uniqueIndex("bills_dealer_no_uq").on(t.contactId, t.billNo)]);

export const billItems = sqliteTable("bill_items", {
  id: id(),
  billId: integer("bill_id").notNull().references(() => bills.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  qty: real("qty").notNull(),
  unit: text("unit").notNull().default("nos"),
  rate: real("rate").notNull(),
  amount: integer("amount").notNull(),
});

/** One running account per dealer (khata). purchase adds to what we owe; payment / return / credit_note reduce it. */
export const ledger = sqliteTable("ledger", {
  id: id(),
  contactId: integer("contact_id").notNull().references(() => contacts.id),
  date: text("date").notNull(),
  kind: text("kind").notNull(), // purchase | payment | return | credit_note
  amount: integer("amount").notNull(), // always positive
  billId: integer("bill_id").references(() => bills.id, { onDelete: "set null" }),
  mode: text("mode"), // UPI | Bank | Cash
  source: text("source"), // own | loan | family (payments only)
  note: text("note"),
  createdBy: integer("created_by").references(() => users.id),
  createdAt: createdAt(),
}, (t) => [index("ledger_contact_idx").on(t.contactId)]);

export const loan = sqliteTable("loan", {
  id: id(),
  bank: text("bank").notNull(),
  sanctioned: integer("sanctioned").notNull(),
  rate: real("rate"),
  tenureYears: integer("tenure_years"),
  accountLast4: text("account_last4"),
});

export const tranches = sqliteTable("tranches", {
  id: id(),
  stage: text("stage").notNull(),
  amount: integer("amount").notNull(),
  status: text("status").notNull().default("planned"), // planned | requested | released
  releasedOn: text("released_on"),
  note: text("note"),
});

export const funding = sqliteTable("funding", {
  id: id(),
  source: text("source").notNull().unique(), // own | loan | family
  planned: integer("planned").notNull(),
});

/* ---------- site ---------- */
export const permits = sqliteTable("permits", {
  id: id(),
  name: text("name").notNull(),
  authority: text("authority"),
  refNo: text("ref_no"),
  status: text("status").notNull().default("Not started"), // Not started | Applied | Approved | Rejected
  appliedOn: text("applied_on"),
  approvedOn: text("approved_on"),
  expiresOn: text("expires_on"),
  fee: integer("fee").notNull().default(0),
  documentId: integer("document_id").references(() => documents.id),
  notes: text("notes"),
});

export const dailyLogs = sqliteTable("daily_logs", {
  id: id(),
  date: text("date").notNull(),
  stageId: integer("stage_id").references(() => stages.id),
  weather: text("weather"),
  done: text("done"),
  notDone: text("not_done"),
  planTomorrow: text("plan_tomorrow"),
  materialsUsed: text("materials_used"),
  status: text("status").notNull().default("ok"),
  createdBy: integer("created_by").references(() => users.id),
  createdAt: createdAt(),
}, (t) => [index("daily_date_idx").on(t.date)]);

export const workers = sqliteTable("workers", {
  id: id(),
  name: text("name").notNull(),
  trade: text("trade").notNull(),
  dailyWage: integer("daily_wage").notNull().default(0),
  phone: text("phone"),
  active: bool("active", true),
});

export const attendance = sqliteTable("attendance", {
  id: id(),
  workerId: integer("worker_id").notNull().references(() => workers.id),
  date: text("date").notNull(),
  inTime: text("in_time"),
  outTime: text("out_time"),
  wage: integer("wage").notNull().default(0),
  markedBy: integer("marked_by").references(() => users.id),
}, (t) => [uniqueIndex("attendance_worker_date_uq").on(t.workerId, t.date)]);

export const issues = sqliteTable("issues", {
  id: id(),
  title: text("title").notNull(),
  details: text("details"),
  severity: text("severity").notNull().default("medium"), // high | medium | low
  status: text("status").notNull().default("open"), // open | resolved
  assignedTo: text("assigned_to"),
  createdBy: integer("created_by").references(() => users.id),
  createdAt: createdAt(),
  resolvedAt: integer("resolved_at", { mode: "timestamp" }),
});

export const purchases = sqliteTable("purchases", {
  id: id(),
  item: text("item").notNull(),
  qty: real("qty").notNull(),
  unit: text("unit").notNull(),
  neededBy: text("needed_by"),
  dealer: text("dealer"),
  rate: real("rate"),
  status: text("status").notNull().default("requested"), // requested | approved | ordered | delivered | cancelled
  receivedQty: real("received_qty"),
  note: text("note"),
  requestedBy: integer("requested_by").references(() => users.id),
  approvedBy: integer("approved_by").references(() => users.id),
  createdAt: createdAt(),
});

export const quotes = sqliteTable("quotes", {
  id: id(),
  label: text("label").notNull(),
  contactName: text("contact_name"),
  date: text("date"),
  type: text("type").notNull().default("turnkey"), // turnkey | labour
  total: integer("total").notNull().default(0),
  areaSft: integer("area_sft").notNull().default(0),
  notes: text("notes"),
  documentId: integer("document_id").references(() => documents.id),
  createdAt: createdAt(),
});

export const quoteItems = sqliteTable("quote_items", {
  id: id(),
  quoteId: integer("quote_id").notNull().references(() => quotes.id, { onDelete: "cascade" }),
  code: text("code"),
  category: text("category").notNull(),
  item: text("item").notNull(),
  target: text("target"),
  spec: text("spec"),
  status: text("status").notNull().default("inc"), // inc | part | exc
  note: text("note"),
}, (t) => [index("quote_items_quote_idx").on(t.quoteId)]);

/* ---------- AI ---------- */
export const agentRuns = sqliteTable("agent_runs", {
  id: id(),
  userId: integer("user_id").references(() => users.id),
  agent: text("agent").notNull(),
  input: text("input"),
  output: text("output"),
  tools: text("tools"),
  tokens: integer("tokens").notNull().default(0),
  cost: real("cost").notNull().default(0), // USD as reported by OpenRouter
  error: text("error"),
  createdAt: createdAt(),
});

/* ---------- design studio (public /design). Append-only: nothing here is updated or deleted, a change is a new row. ---------- */
export const designVersions = sqliteTable("design_versions", {
  id: id(),
  roomId: text("room_id").notNull(), // id from apps/web/lib/design/layout.json
  version: integer("version").notNull(),
  status: text("status").notNull().default("saved"), // saved | proposal (AI suggestion, not applied)
  spec: text("spec").notNull(), // JSON, see apps/web/lib/design/spec.ts
  note: text("note"),
  author: text("author").notNull(),
  basedOn: integer("based_on"), // version id this was restored / applied from
  ip: text("ip"), // hashed, for rate limits only
  createdAt: createdAt(),
}, (t) => [uniqueIndex("design_versions_room_version").on(t.roomId, t.version)]);

export const designAssets = sqliteTable("design_assets", {
  id: id(),
  kind: text("kind").notNull(), // tile | marble | paint | palette | inspiration
  name: text("name").notNull(),
  color: text("color"), // main colour (#RRGGBB); for photos, the average colour
  fileKey: text("file_key"),
  data: text("data"), // JSON: palette colours, tile size, notes
  author: text("author").notNull(),
  ip: text("ip"),
  createdAt: createdAt(),
});

export const designMessages = sqliteTable("design_messages", {
  id: id(),
  thread: text("thread").notNull(), // room id, or "house"
  role: text("role").notNull(), // user | assistant | review
  text: text("text").notNull(),
  meta: text("meta"), // JSON: tools used, proposals made
  author: text("author"),
  ip: text("ip"),
  tokens: integer("tokens").notNull().default(0),
  cost: real("cost").notNull().default(0),
  createdAt: createdAt(),
}, (t) => [index("design_messages_thread_idx").on(t.thread)]);

/* ---------- 3D house planner (public /planner, Pascal editor). Append-only: every save or AI change is a new version. ---------- */
export const plannerVersions = sqliteTable("planner_versions", {
  id: id(),
  version: integer("version").notNull().unique(),
  scene: text("scene").notNull(), // JSON: Pascal scene graph (nodes, rootNodeIds, materials, collections)
  source: text("source").notNull(), // drawing | editor | ai | restore
  note: text("note"),
  author: text("author").notNull(),
  basedOn: integer("based_on"), // version this was restored from
  ip: text("ip"), // hashed, for rate limits only
  tokens: integer("tokens").notNull().default(0),
  cost: real("cost").notNull().default(0),
  createdAt: createdAt(),
});
