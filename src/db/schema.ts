import { sql } from "drizzle-orm";
import {
  pgTable, serial, text, integer, bigint, boolean, timestamp, date, jsonb, uniqueIndex, index, numeric,
} from "drizzle-orm/pg-core";

const money = (name: string) => bigint(name, { mode: "number" });

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  phone: text("phone"),
  passwordHash: text("password_hash").notNull(),
  role: text("role", { enum: ["admin", "staff"] }).notNull().default("staff"),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const sessions = pgTable("sessions", {
  token: text("token").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at").notNull(),
});

/** taxMethod: exempt = dưới ngưỡng; ratio = GTGT+TNCN theo tỷ lệ %; income = TNCN theo thu nhập */
export const customers = pgTable("customers", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  taxCode: text("tax_code").notNull().unique(),
  ownerName: text("owner_name"),
  address: text("address"),
  businessLocation: text("business_location"),
  phone: text("phone"),
  emails: text("emails").array().notNull().default([]),
  assignedUserId: integer("assigned_user_id").references(() => users.id),
  taxMethod: text("tax_method", { enum: ["exempt", "ratio", "income"] }).notNull().default("ratio"),
  /** Nhóm hộ theo doanh thu năm: 1 ≤ ngưỡng, 2 đến 3 tỷ, 3 đến 50 tỷ, 4 trên 50 tỷ (xem lib/tax/household) */
  revenueGroup: integer("revenue_group").notNull().default(2),
  filingFrequency: text("filing_frequency", { enum: ["month", "quarter", "year"] }).notNull().default("quarter"),
  industryGroups: text("industry_groups").array().notNull().default([]),
  expectedAnnualRevenue: money("expected_annual_revenue").notNull().default(0),
  /** Ngày chốt số dư đầu: số dư tiền, hàng tồn, doanh thu đầu năm tính đến hết ngày này */
  openingDate: date("opening_date", { mode: "string" }).notNull().default("2025-12-31"),
  openingCash: money("opening_cash").notNull().default(0),
  /** Doanh thu từ đầu năm (của năm openingDate) đến openingDate theo nhóm ngành, khi bắt đầu dùng app giữa năm */
  openingRevenueByGroup: jsonb("opening_revenue_by_group").$type<Record<string, number>>().notNull().default({}),
  remindersEnabled: boolean("reminders_enabled").notNull().default(true),
  active: boolean("active").notNull().default(true),
  notes: text("notes"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const bankAccounts = pgTable("bank_accounts", {
  id: serial("id").primaryKey(),
  customerId: integer("customer_id").notNull().references(() => customers.id, { onDelete: "cascade" }),
  code: text("code").notNull(), // ví dụ VCB — dùng trong cột "Thanh toán qua"
  bankName: text("bank_name").notNull(),
  accountNo: text("account_no").notNull(),
  openingBalance: money("opening_balance").notNull().default(0),
});

export const periodStatuses = ["chua_nhan", "da_nhan", "dang_lam", "da_xong"] as const;
export type PeriodStatus = (typeof periodStatuses)[number];

/** key: 2026-Q4 | 2026-M01 | 2026 */
export const periods = pgTable("periods", {
  id: serial("id").primaryKey(),
  customerId: integer("customer_id").notNull().references(() => customers.id, { onDelete: "cascade" }),
  key: text("key").notNull(),
  start: date("start", { mode: "string" }).notNull(),
  end: date("end", { mode: "string" }).notNull(),
  status: text("status", { enum: periodStatuses }).notNull().default("chua_nhan"),
  statusChangedBy: integer("status_changed_by").references(() => users.id),
  statusChangedAt: timestamp("status_changed_at"),
}, (t) => [uniqueIndex("period_customer_key").on(t.customerId, t.key)]);

export const inventoryItems = pgTable("inventory_items", {
  id: serial("id").primaryKey(),
  customerId: integer("customer_id").notNull().references(() => customers.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  unit: text("unit").notNull(),
  openingQty: numeric("opening_qty", { mode: "number" }).notNull().default(0),
  openingUnitPrice: money("opening_unit_price").notNull().default(0),
});

export const files = pgTable("files", {
  id: serial("id").primaryKey(),
  customerId: integer("customer_id").references(() => customers.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  mime: text("mime").notNull(),
  path: text("path").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/**
 * Chứng từ: kind sale = HĐ bán ra, purchase = HĐ mua vào, other = chứng từ khác.
 * direction revenue/expense quyết định vào sổ doanh thu hay chi phí.
 * paymentMethod: "cash" | "bank:<bankAccountId>" | "none"
 */
export const documents = pgTable("documents", {
  id: serial("id").primaryKey(),
  customerId: integer("customer_id").notNull().references(() => customers.id, { onDelete: "cascade" }),
  kind: text("kind", { enum: ["sale", "purchase", "other"] }).notNull(),
  direction: text("direction", { enum: ["revenue", "expense"] }).notNull(),
  templateCode: text("template_code"),
  series: text("series").notNull().default(""),
  number: text("number").notNull().default(""),
  date: date("date", { mode: "string" }).notNull(),
  sellerName: text("seller_name"),
  sellerTaxCode: text("seller_tax_code").notNull().default(""),
  sellerAddress: text("seller_address"),
  buyerName: text("buyer_name"),
  buyerTaxCode: text("buyer_tax_code"),
  description: text("description").notNull().default(""),
  industryGroup: text("industry_group"),
  costCategory: text("cost_category"),
  subtotal: money("subtotal").notNull().default(0),
  vat: money("vat").notNull().default(0),
  total: money("total").notNull().default(0),
  paymentMethod: text("payment_method").notNull().default("none"),
  source: text("source", { enum: ["excel", "xml", "pdf", "manual", "seed"] }).notNull(),
  fileId: integer("file_id").references(() => files.id),
  note: text("note"),
  createdBy: integer("created_by").references(() => users.id),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [
  index("doc_customer_date").on(t.customerId, t.date),
  uniqueIndex("doc_unique_invoice").on(t.customerId, t.kind, t.sellerTaxCode, t.series, t.number)
    .where(sql`kind in ('sale','purchase')`),
]);

export const documentLines = pgTable("document_lines", {
  id: serial("id").primaryKey(),
  documentId: integer("document_id").notNull().references(() => documents.id, { onDelete: "cascade" }),
  itemName: text("item_name").notNull(),
  unit: text("unit"),
  qty: numeric("qty", { mode: "number" }),
  unitPrice: numeric("unit_price", { mode: "number" }),
  amount: money("amount").notNull().default(0),
  vatRate: text("vat_rate"),
  vatAmount: money("vat_amount").notNull().default(0),
  inventoryItemId: integer("inventory_item_id").references(() => inventoryItems.id),
});

export const bankStatements = pgTable("bank_statements", {
  id: serial("id").primaryKey(),
  customerId: integer("customer_id").notNull().references(() => customers.id, { onDelete: "cascade" }),
  bankAccountId: integer("bank_account_id").notNull().references(() => bankAccounts.id, { onDelete: "cascade" }),
  fileName: text("file_name").notNull(),
  fromDate: date("from_date", { mode: "string" }),
  toDate: date("to_date", { mode: "string" }),
  uploadedBy: integer("uploaded_by").references(() => users.id),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const bankTransactions = pgTable("bank_transactions", {
  id: serial("id").primaryKey(),
  statementId: integer("statement_id").notNull().references(() => bankStatements.id, { onDelete: "cascade" }),
  customerId: integer("customer_id").notNull().references(() => customers.id, { onDelete: "cascade" }),
  bankAccountId: integer("bank_account_id").notNull().references(() => bankAccounts.id, { onDelete: "cascade" }),
  date: date("date", { mode: "string" }).notNull(),
  description: text("description").notNull().default(""),
  amountIn: money("amount_in").notNull().default(0),
  amountOut: money("amount_out").notNull().default(0),
  category: text("category"),
  approved: boolean("approved").notNull().default(false),
  includeInRevenue: boolean("include_in_revenue").notNull().default(false),
  industryGroup: text("industry_group"),
}, (t) => [index("txn_customer_date").on(t.customerId, t.date)]);

/** customerId null = quy tắc dùng chung */
export const categoryRules = pgTable("category_rules", {
  id: serial("id").primaryKey(),
  customerId: integer("customer_id").references(() => customers.id, { onDelete: "cascade" }),
  pattern: text("pattern").notNull(),
  direction: text("direction", { enum: ["in", "out", "any"] }).notNull().default("any"),
  category: text("category").notNull(),
  priority: integer("priority").notNull().default(100),
});

export const bankMappings = pgTable("bank_mappings", {
  id: serial("id").primaryKey(),
  customerId: integer("customer_id").notNull().references(() => customers.id, { onDelete: "cascade" }),
  bankName: text("bank_name").notNull(),
  mapping: jsonb("mapping").$type<ColumnMapping>().notNull(),
}, (t) => [uniqueIndex("mapping_customer_bank").on(t.customerId, t.bankName)]);

export type ColumnMapping = {
  headerRow: number; // 1-based
  date: number; description: number; amountIn: number; amountOut: number; // 0-based column indexes, -1 = none
  amountSigned?: number; // cột số tiền có dấu (+ vào, − ra) thay cho in/out
};

export const taxParams = pgTable("tax_params", {
  id: serial("id").primaryKey(),
  effectiveFrom: date("effective_from", { mode: "string" }).notNull().unique(),
  data: jsonb("data").$type<import("@/lib/tax/types").TaxParams>().notNull(),
  note: text("note"),
  createdBy: integer("created_by").references(() => users.id),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const emailTemplates = pgTable("email_templates", {
  key: text("key", { enum: ["first", "reminder"] }).primaryKey(),
  subject: text("subject").notNull(),
  body: text("body").notNull(),
});

export const emailLogs = pgTable("email_logs", {
  id: serial("id").primaryKey(),
  customerId: integer("customer_id").notNull().references(() => customers.id, { onDelete: "cascade" }),
  periodKey: text("period_key").notNull(),
  seq: integer("seq").notNull(),
  runDate: date("run_date", { mode: "string" }).notNull(),
  recipients: text("recipients").notNull(),
  subject: text("subject").notNull(),
  status: text("status", { enum: ["sending", "sent", "logged", "failed"] }).notNull(),
  error: text("error"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [uniqueIndex("email_once").on(t.customerId, t.periodKey, t.seq)]);

export const auditLogs = pgTable("audit_logs", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id),
  action: text("action").notNull(),
  entity: text("entity").notNull(),
  entityId: text("entity_id"),
  data: jsonb("data"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/** Đã nhận chứng từ theo quý (dùng để dừng email nhắc, độc lập với tần suất khai thuế). */
export const docReceipts = pgTable("doc_receipts", {
  id: serial("id").primaryKey(),
  customerId: integer("customer_id").notNull().references(() => customers.id, { onDelete: "cascade" }),
  quarterKey: text("quarter_key").notNull(),
  receivedBy: integer("received_by").references(() => users.id),
  receivedAt: timestamp("received_at").notNull().defaultNow(),
}, (t) => [uniqueIndex("receipt_customer_quarter").on(t.customerId, t.quarterKey)]);

/** Sổ S3a-HKD: nghĩa vụ thuế khác (TTĐB, XNK, BVMT, tài nguyên, sử dụng đất). */
export const otherTaxKinds = ["ttdb", "bvmt", "tai_nguyen", "su_dung_dat"] as const;
export const otherTaxEntries = pgTable("other_tax_entries", {
  id: serial("id").primaryKey(),
  customerId: integer("customer_id").notNull().references(() => customers.id, { onDelete: "cascade" }),
  date: date("date", { mode: "string" }).notNull(),
  description: text("description").notNull(),
  kind: text("kind", { enum: otherTaxKinds }).notNull(),
  qty: numeric("qty", { mode: "number" }).notNull().default(0),
  absoluteRate: bigint("absolute_rate", { mode: "number" }).notNull().default(0),
  unitPrice: bigint("unit_price", { mode: "number" }).notNull().default(0),
  taxRate: numeric("tax_rate", { mode: "number" }).notNull().default(0),
  createdBy: integer("created_by").references(() => users.id),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const passwordResets = pgTable("password_resets", {
  tokenHash: text("token_hash").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at").notNull(),
  usedAt: timestamp("used_at"),
});
