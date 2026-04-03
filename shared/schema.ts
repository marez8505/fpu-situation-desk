import { sqliteTable, text, integer, real } from "drizzle-orm/sqlite-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// ─── HOUSEHOLD PROFILE ────────────────────────────────────────────────────────
export const householdProfile = sqliteTable("household_profile", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull().default("My Household"),
  spouse1Name: text("spouse1_name").notNull().default(""),
  spouse2Name: text("spouse2_name").notNull().default(""),
  babyStep: integer("baby_step").notNull().default(1),
  emergencyFundGoal: real("emergency_fund_goal").notNull().default(1000),
  debtSnowballJson: text("debt_snowball_json").notNull().default("[]"),
  retirementGoalPct: real("retirement_goal_pct").notNull().default(15),
  mortgageBalance: real("mortgage_balance").notNull().default(0),
  notes: text("notes").notNull().default(""),
});

export const insertHouseholdProfileSchema = createInsertSchema(householdProfile).omit({ id: true });
export type InsertHouseholdProfile = z.infer<typeof insertHouseholdProfileSchema>;
export type HouseholdProfile = typeof householdProfile.$inferSelect;

// ─── CASH ACCOUNTS (wallets, checking, savings, money market) ─────────────────
export const cashAccounts = sqliteTable("cash_accounts", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  accountType: text("account_type").notNull().default("checking"), // checking|savings|money_market|cash|emergency_fund
  owner: text("owner").notNull().default("household"), // household|spouse1|spouse2|student
  balance: real("balance").notNull().default(0),
  lastUpdated: text("last_updated").notNull(),
});
export const insertCashAccountSchema = createInsertSchema(cashAccounts).omit({ id: true });
export type InsertCashAccount = z.infer<typeof insertCashAccountSchema>;
export type CashAccount = typeof cashAccounts.$inferSelect;

// ─── ASSETS ───────────────────────────────────────────────────────────────────
export const assets = sqliteTable("assets", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  assetType: text("asset_type").notNull().default("real_estate"), // real_estate|vehicle|investment|retirement|other
  owner: text("owner").notNull().default("household"),
  value: real("value").notNull().default(0),
  loanBalance: real("loan_balance").notNull().default(0),
  lastUpdated: text("last_updated").notNull(),
});
export const insertAssetSchema = createInsertSchema(assets).omit({ id: true });
export type InsertAsset = z.infer<typeof insertAssetSchema>;
export type Asset = typeof assets.$inferSelect;

// ─── DEBTS (for snowball tracker) ─────────────────────────────────────────────
export const debts = sqliteTable("debts", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  debtType: text("debt_type").notNull().default("credit_card"), // credit_card|student_loan|car|medical|personal|other
  owner: text("owner").notNull().default("household"),
  balance: real("balance").notNull().default(0),
  minimumPayment: real("minimum_payment").notNull().default(0),
  interestRate: real("interest_rate").notNull().default(0),
  isMortgage: integer("is_mortgage", { mode: "boolean" }).notNull().default(false),
  sortOrder: integer("sort_order").notNull().default(0),
  isPaidOff: integer("is_paid_off", { mode: "boolean" }).notNull().default(false),
});
export const insertDebtSchema = createInsertSchema(debts).omit({ id: true });
export type InsertDebt = z.infer<typeof insertDebtSchema>;
export type Debt = typeof debts.$inferSelect;

// ─── MONTHLY ENTRIES (income + expenses) ──────────────────────────────────────
// Each row = one line item for one person for one month
export const monthlyEntries = sqliteTable("monthly_entries", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  year: integer("year").notNull(),
  month: integer("month").notNull(), // 1-12
  owner: text("owner").notNull().default("household"), // household|spouse1|spouse2|student
  category: text("category").notNull(), // see CATEGORIES constant
  subcategory: text("subcategory").notNull().default(""),
  description: text("description").notNull().default(""),
  amount: real("amount").notNull().default(0),
  entryType: text("entry_type").notNull().default("expense"), // income|expense
  isTaxDeductible: integer("is_tax_deductible", { mode: "boolean" }).notNull().default(false),
  taxCategory: text("tax_category").notNull().default(""), // mortgage_interest|charitable|medical|student_loan|retirement|business|other
  isEnvelope: integer("is_envelope", { mode: "boolean" }).notNull().default(false), // FPU envelope tracking
  envelopeName: text("envelope_name").notNull().default(""),
  notes: text("notes").notNull().default(""),
  // New: exact transaction date (YYYY-MM-DD). Year/month are derived from this.
  transactionDate: text("transaction_date").notNull().default(""),
  // New: recurring entry fields
  isRecurring: integer("is_recurring", { mode: "boolean" }).notNull().default(false),
  recurringFrequency: text("recurring_frequency").notNull().default(""), // monthly|biweekly|weekly|quarterly|annual
  recurringEndDate: text("recurring_end_date").notNull().default(""), // YYYY-MM-DD or empty = no end
  recurringGroupId: text("recurring_group_id").notNull().default(""), // UUID shared by all entries in a series
});
export const insertMonthlyEntrySchema = createInsertSchema(monthlyEntries).omit({ id: true });
export type InsertMonthlyEntry = z.infer<typeof insertMonthlyEntrySchema>;
export type MonthlyEntry = typeof monthlyEntries.$inferSelect;

// ─── DEBT PAYMENTS LOG ────────────────────────────────────────────────────────
export const debtPayments = sqliteTable("debt_payments", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  debtId: integer("debt_id").notNull(),
  year: integer("year").notNull(),
  month: integer("month").notNull(),
  amount: real("amount").notNull().default(0),
  isPrincipal: integer("is_principal", { mode: "boolean" }).notNull().default(true),
  notes: text("notes").notNull().default(""),
});
export const insertDebtPaymentSchema = createInsertSchema(debtPayments).omit({ id: true });
export type InsertDebtPayment = z.infer<typeof insertDebtPaymentSchema>;
export type DebtPayment = typeof debtPayments.$inferSelect;

// ─── BUDGETS (monthly envelope targets) ───────────────────────────────────────
export const budgets = sqliteTable("budgets", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  year: integer("year").notNull(),
  month: integer("month").notNull(),
  category: text("category").notNull(),
  owner: text("owner").notNull().default("household"),
  budgetedAmount: real("budgeted_amount").notNull().default(0),
});
export const insertBudgetSchema = createInsertSchema(budgets).omit({ id: true });
export type InsertBudget = z.infer<typeof insertBudgetSchema>;
export type Budget = typeof budgets.$inferSelect;

// ─── CATEGORIES CONSTANTS ─────────────────────────────────────────────────────
export const INCOME_CATEGORIES = [
  // Household / Spouse income
  { key: "salary_spouse1", label: "Salary / Wages (Spouse 1)", owner: "spouse1", taxCategory: "w2" },
  { key: "salary_spouse2", label: "Salary / Wages (Spouse 2)", owner: "spouse2", taxCategory: "w2" },
  { key: "self_employment", label: "Self-Employment / Freelance", owner: "household", taxCategory: "1099" },
  { key: "rental_income", label: "Rental Income", owner: "household", taxCategory: "rental" },
  { key: "investment_income", label: "Dividends & Interest", owner: "household", taxCategory: "investment" },
  { key: "retirement_distribution", label: "Retirement Distribution", owner: "household", taxCategory: "retirement" },
  { key: "social_security", label: "Social Security", owner: "household", taxCategory: "social_security" },
  { key: "alimony_received", label: "Alimony Received", owner: "household", taxCategory: "alimony" },
  { key: "child_support_received", label: "Child Support Received", owner: "household", taxCategory: "non_taxable" },
  { key: "bonus", label: "Bonus / Commission", owner: "household", taxCategory: "w2" },
  { key: "side_income", label: "Side Income / Gig", owner: "household", taxCategory: "1099" },
  { key: "gift_received", label: "Gift / Inheritance Received", owner: "household", taxCategory: "non_taxable" },
  { key: "tax_refund", label: "Tax Refund", owner: "household", taxCategory: "non_taxable" },
  { key: "other_income", label: "Other Income", owner: "household", taxCategory: "other" },
  // Student income
  { key: "student_employment", label: "Student Employment / Part-Time", owner: "student", taxCategory: "w2" },
  { key: "scholarship", label: "Scholarship / Grant", owner: "student", taxCategory: "scholarship" },
  { key: "financial_aid", label: "Financial Aid / Loans", owner: "student", taxCategory: "non_taxable" },
  { key: "stipend", label: "Stipend / Work-Study", owner: "student", taxCategory: "w2" },
  { key: "parent_allowance", label: "Parent Allowance", owner: "student", taxCategory: "non_taxable" },
] as const;

export const EXPENSE_CATEGORIES = [
  // Housing
  { key: "mortgage_payment", label: "Mortgage / Rent", group: "Housing", taxDeductible: true, taxCategory: "mortgage_interest" },
  { key: "property_taxes", label: "Property Taxes", group: "Housing", taxDeductible: true, taxCategory: "property_tax" },
  { key: "homeowners_insurance", label: "Homeowner's / Renter's Insurance", group: "Housing", taxDeductible: false, taxCategory: "" },
  { key: "hoa_fees", label: "HOA Fees", group: "Housing", taxDeductible: false, taxCategory: "" },
  { key: "home_maintenance", label: "Home Maintenance / Repairs", group: "Housing", taxDeductible: false, taxCategory: "" },
  { key: "home_improvement", label: "Home Improvement", group: "Housing", taxDeductible: false, taxCategory: "" },
  { key: "utilities_electric", label: "Electric / Gas", group: "Utilities", taxDeductible: false, taxCategory: "" },
  { key: "utilities_water", label: "Water / Sewer / Trash", group: "Utilities", taxDeductible: false, taxCategory: "" },
  { key: "utilities_internet", label: "Internet", group: "Utilities", taxDeductible: false, taxCategory: "" },
  { key: "utilities_phone", label: "Cell Phone", group: "Utilities", taxDeductible: false, taxCategory: "" },
  { key: "utilities_cable", label: "Cable / Streaming", group: "Utilities", taxDeductible: false, taxCategory: "" },
  // Food
  { key: "groceries", label: "Groceries", group: "Food", taxDeductible: false, taxCategory: "" },
  { key: "dining_out", label: "Dining Out / Fast Food", group: "Food", taxDeductible: false, taxCategory: "" },
  { key: "coffee", label: "Coffee / Beverages", group: "Food", taxDeductible: false, taxCategory: "" },
  // Transportation
  { key: "car_payment", label: "Car Payment", group: "Transportation", taxDeductible: false, taxCategory: "" },
  { key: "car_insurance", label: "Auto Insurance", group: "Transportation", taxDeductible: false, taxCategory: "" },
  { key: "gas", label: "Gas / Fuel", group: "Transportation", taxDeductible: false, taxCategory: "" },
  { key: "car_maintenance", label: "Car Maintenance / Registration", group: "Transportation", taxDeductible: false, taxCategory: "" },
  { key: "public_transit", label: "Public Transit / Rideshare", group: "Transportation", taxDeductible: false, taxCategory: "" },
  // Health
  { key: "health_insurance", label: "Health Insurance Premium", group: "Health", taxDeductible: true, taxCategory: "medical" },
  { key: "medical_out_of_pocket", label: "Medical / Dental / Vision OOP", group: "Health", taxDeductible: true, taxCategory: "medical" },
  { key: "prescriptions", label: "Prescriptions", group: "Health", taxDeductible: true, taxCategory: "medical" },
  { key: "gym_fitness", label: "Gym / Fitness", group: "Health", taxDeductible: false, taxCategory: "" },
  // Insurance
  { key: "life_insurance", label: "Life Insurance (Term)", group: "Insurance", taxDeductible: false, taxCategory: "" },
  { key: "disability_insurance", label: "Disability Insurance", group: "Insurance", taxDeductible: false, taxCategory: "" },
  { key: "long_term_care", label: "Long-Term Care Insurance", group: "Insurance", taxDeductible: true, taxCategory: "medical" },
  // Savings & Investing (FPU Baby Steps)
  { key: "emergency_fund", label: "Emergency Fund (Baby Step 1/3)", group: "Savings", taxDeductible: false, taxCategory: "" },
  { key: "retirement_401k", label: "401(k) / 403(b) Contribution", group: "Savings", taxDeductible: true, taxCategory: "retirement" },
  { key: "ira_contribution", label: "IRA Contribution", group: "Savings", taxDeductible: true, taxCategory: "retirement" },
  { key: "college_529", label: "529 / College Savings", group: "Savings", taxDeductible: false, taxCategory: "" },
  { key: "hsa_contribution", label: "HSA Contribution", group: "Savings", taxDeductible: true, taxCategory: "hsa" },
  { key: "investment_brokerage", label: "Brokerage / Investing", group: "Savings", taxDeductible: false, taxCategory: "" },
  // Debt Payments
  { key: "credit_card_payment", label: "Credit Card Payment", group: "Debt Payoff", taxDeductible: false, taxCategory: "" },
  { key: "student_loan_payment", label: "Student Loan Payment", group: "Debt Payoff", taxDeductible: true, taxCategory: "student_loan" },
  { key: "personal_loan_payment", label: "Personal Loan Payment", group: "Debt Payoff", taxDeductible: false, taxCategory: "" },
  { key: "medical_debt_payment", label: "Medical Debt Payment", group: "Debt Payoff", taxDeductible: false, taxCategory: "" },
  // Charitable Giving (Dave Ramsey: give 10%)
  { key: "tithe_church", label: "Tithe / Church Giving", group: "Giving", taxDeductible: true, taxCategory: "charitable" },
  { key: "charitable_donation", label: "Charitable Donations", group: "Giving", taxDeductible: true, taxCategory: "charitable" },
  // Personal / Lifestyle
  { key: "clothing", label: "Clothing / Shoes", group: "Personal", taxDeductible: false, taxCategory: "" },
  { key: "personal_care", label: "Personal Care / Hair / Beauty", group: "Personal", taxDeductible: false, taxCategory: "" },
  { key: "subscriptions", label: "Subscriptions / Memberships", group: "Personal", taxDeductible: false, taxCategory: "" },
  { key: "entertainment", label: "Entertainment / Hobbies", group: "Personal", taxDeductible: false, taxCategory: "" },
  { key: "vacation", label: "Vacation / Travel", group: "Personal", taxDeductible: false, taxCategory: "" },
  { key: "gifts_holidays", label: "Gifts / Holidays", group: "Personal", taxDeductible: false, taxCategory: "" },
  { key: "pet_care", label: "Pet Care / Vet", group: "Personal", taxDeductible: false, taxCategory: "" },
  // Children
  { key: "childcare_daycare", label: "Childcare / Daycare", group: "Children", taxDeductible: false, taxCategory: "dependent_care" },
  { key: "child_activities", label: "Child Activities / Sports", group: "Children", taxDeductible: false, taxCategory: "" },
  { key: "child_clothing", label: "Child Clothing", group: "Children", taxDeductible: false, taxCategory: "" },
  // Business / Work
  { key: "work_expenses", label: "Work / Business Expenses", group: "Business", taxDeductible: true, taxCategory: "business" },
  { key: "home_office", label: "Home Office Deduction", group: "Business", taxDeductible: true, taxCategory: "business" },
  // Student Specific
  { key: "tuition", label: "Tuition & Fees", group: "Education", taxDeductible: true, taxCategory: "education" },
  { key: "books_supplies", label: "Books & Supplies", group: "Education", taxDeductible: false, taxCategory: "" },
  { key: "student_housing", label: "Student Housing / Dorm", group: "Education", taxDeductible: false, taxCategory: "" },
  { key: "student_food", label: "Student Meal Plan / Food", group: "Education", taxDeductible: false, taxCategory: "" },
  { key: "student_transportation", label: "Student Transportation / Parking", group: "Education", taxDeductible: false, taxCategory: "" },
  { key: "student_health", label: "Student Health Fee / Insurance", group: "Education", taxDeductible: true, taxCategory: "medical" },
  { key: "student_activities", label: "Student Activities / Clubs", group: "Education", taxDeductible: false, taxCategory: "" },
  { key: "technology", label: "Technology / Laptop / Software", group: "Education", taxDeductible: false, taxCategory: "" },
  // Taxes
  { key: "federal_tax_withheld", label: "Federal Tax Withheld", group: "Taxes", taxDeductible: false, taxCategory: "" },
  { key: "state_tax_withheld", label: "State Tax Withheld", group: "Taxes", taxDeductible: false, taxCategory: "" },
  { key: "self_employment_tax", label: "Self-Employment Tax (SE)", group: "Taxes", taxDeductible: true, taxCategory: "business" },
  { key: "other_expense", label: "Other Expense", group: "Other", taxDeductible: false, taxCategory: "" },
] as const;

export const EXPENSE_GROUPS = [
  "Housing", "Utilities", "Food", "Transportation", "Health", "Insurance",
  "Savings", "Debt Payoff", "Giving", "Personal", "Children", "Business", "Education", "Taxes", "Other"
];

export const TAX_CATEGORIES = [
  { key: "mortgage_interest", label: "Mortgage Interest (Schedule A)" },
  { key: "property_tax", label: "Property Tax (Schedule A)" },
  { key: "charitable", label: "Charitable Giving (Schedule A)" },
  { key: "medical", label: "Medical & Dental (Schedule A)" },
  { key: "student_loan", label: "Student Loan Interest (Form 1040)" },
  { key: "retirement", label: "Retirement Contributions (401k/IRA)" },
  { key: "hsa", label: "HSA Contributions (Form 8889)" },
  { key: "education", label: "Education Credits (Form 8863)" },
  { key: "dependent_care", label: "Dependent Care Credit (Form 2441)" },
  { key: "business", label: "Business Expenses (Schedule C)" },
  { key: "w2", label: "W-2 Income" },
  { key: "1099", label: "1099 / Self-Employment Income" },
  { key: "rental", label: "Rental Income (Schedule E)" },
  { key: "investment", label: "Investment Income (Dividends/Interest)" },
  { key: "social_security", label: "Social Security Benefits" },
  { key: "scholarship", label: "Scholarship / Fellowship" },
  { key: "non_taxable", label: "Non-Taxable" },
  { key: "other", label: "Other" },
];

export const BABY_STEPS = [
  { step: 1, title: "Baby Step 1", desc: "$1,000 Emergency Fund", detail: "Save $1,000 fast. This is your starter emergency fund." },
  { step: 2, title: "Baby Step 2", desc: "Pay Off All Debt (Snowball)", detail: "List all debts smallest to largest. Attack smallest first while paying minimums on the rest." },
  { step: 3, title: "Baby Step 3", desc: "3–6 Month Emergency Fund", detail: "Fully funded emergency fund: 3–6 months of expenses." },
  { step: 4, title: "Baby Step 4", desc: "Invest 15% in Retirement", detail: "Invest 15% of gross household income in tax-advantaged retirement accounts." },
  { step: 5, title: "Baby Step 5", desc: "Save for College", detail: "Save for kids' college using 529 plans or ESAs." },
  { step: 6, title: "Baby Step 6", desc: "Pay Off Home Early", detail: "Any extra money goes to the mortgage principle." },
  { step: 7, title: "Baby Step 7", desc: "Build Wealth & Give", detail: "Build wealth, invest, and give generously." },
];
