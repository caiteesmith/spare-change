// Row shapes keep the exact column names the Streamlit app saved to Supabase,
// so payloads already in the pf_state table load without a migration.

export interface IncomeRow { Source: string; 'Monthly Amount': number; Notes: string }
export interface ExpenseRow { Expense: string; 'Monthly Amount': number; Notes: string }
export interface BucketRow { Bucket: string; 'Monthly Amount': number; Notes: string }
export interface AssetRow { Asset: string; Value: number; Notes: string }
export interface LiabilityRow { Liability: string; Value: number; Notes: string }
export interface DebtRow {
  Debt: string;
  Balance: number;
  'APR %': number;
  'Monthly Payment': number;
  Notes: string;
}

export type Row = Record<string, string | number>;

export interface Deductions {
  taxes: number;
  retirement: number;
  match: number;
  benefits: number;
  otherSsi: number;
}

export interface PfTables {
  income: IncomeRow[];
  fixed_expenses: ExpenseRow[];
  essential_expenses: ExpenseRow[];
  nonessential_expenses: ExpenseRow[];
  saving: BucketRow[];
  investing: BucketRow[];
  assets: AssetRow[];
  liabilities: LiabilityRow[];
  debt_details: DebtRow[];
}

export type TableKey = keyof PfTables;

export interface PfState {
  monthLabel: string;
  /** When these numbers were last saved to the account (ISO, local time), if ever. */
  savedAt: string | null;
  useBreakdown: boolean;
  deductions: Deductions;
  tables: PfTables;
  // Settings the old app stored but no longer shows; kept so a save round-trips them.
  settings: { income_is: string; tax_rate_pct: number; gross_mode: string | null };
}

/** The JSON stored in pf_state.data (same shape the Streamlit app wrote). */
export interface PfPayload {
  saved_at?: string;
  month_label?: string;
  settings?: { income_is?: string; tax_rate_pct?: number; gross_mode?: string | null };
  gross_breakdown_optional?: {
    taxes?: number;
    retirement_employee?: number;
    company_match?: number;
    benefits?: number;
    other_ssi?: number;
  };
  monthly_cash_flow?: {
    total_income_entered?: number;
    net_income?: number;
    total_expenses?: number;
    left_over?: number;
    paycheck_breakdown_enabled?: boolean;
  };
  tables?: Partial<Record<TableKey, Row[]>>;
}

export interface ColumnDef {
  key: string;
  label: string;
  type: 'text' | 'number';
  /** Notes and other optional columns stay hidden until the person asks for them. */
  optional?: boolean;
  step?: number;
  max?: number;
  placeholder?: string;
}

const textCol = (key: string, label = key, placeholder = ''): ColumnDef => ({ key, label, type: 'text', placeholder });
const notesCol: ColumnDef = { key: 'Notes', label: 'Notes', type: 'text', placeholder: 'Optional note', optional: true };
const moneyCol = (key: string, label: string, step = 25): ColumnDef => ({ key, label, type: 'number', step });

export const TABLE_COLUMNS: Record<TableKey, ColumnDef[]> = {
  income: [textCol('Source', 'Source', 'e.g. Paycheck'), moneyCol('Monthly Amount', 'Per month', 50), notesCol],
  fixed_expenses: [textCol('Expense', 'Bill', 'e.g. Rent'), moneyCol('Monthly Amount', 'Per month'), notesCol],
  essential_expenses: [textCol('Expense', 'Expense', 'e.g. Groceries'), moneyCol('Monthly Amount', 'Per month'), notesCol],
  nonessential_expenses: [textCol('Expense', 'Expense', 'e.g. Dining out'), moneyCol('Monthly Amount', 'Per month'), notesCol],
  saving: [textCol('Bucket', 'Goal', 'e.g. Emergency fund'), moneyCol('Monthly Amount', 'Per month'), notesCol],
  investing: [textCol('Bucket', 'Account', 'e.g. Roth IRA'), moneyCol('Monthly Amount', 'Per month'), notesCol],
  assets: [textCol('Asset', 'What you own', 'e.g. Savings'), moneyCol('Value', 'Value', 100), notesCol],
  liabilities: [textCol('Liability', 'What you owe', 'e.g. Car loan'), moneyCol('Value', 'Balance', 100), notesCol],
  debt_details: [
    textCol('Debt', 'Debt', 'e.g. Credit card'),
    moneyCol('Balance', 'Balance', 100),
    { key: 'APR %', label: 'Rate (APR %)', type: 'number', step: 0.01, max: 60 },
    moneyCol('Monthly Payment', 'Payment', 10),
    notesCol,
  ],
};

const rows = <K extends string>(nameKey: K, amountKey: string, names: string[]) =>
  names.map((n) => ({ [nameKey]: n, [amountKey]: 0, Notes: '' }));

export function defaultTables(): PfTables {
  return {
    income: rows('Source', 'Monthly Amount', ['Paycheck 1', 'Paycheck 2']) as unknown as IncomeRow[],
    fixed_expenses: rows('Expense', 'Monthly Amount', [
      'Mortgage/Rent', 'Car payment', 'Car insurance', 'Phone', 'Internet',
    ]) as unknown as ExpenseRow[],
    essential_expenses: rows('Expense', 'Monthly Amount', [
      'Utilities', 'Groceries', 'Gas/Transit', 'Healthcare/Prescriptions', 'Childcare',
      'Car maintenance', 'Home maintenance', 'Pet Expenses', 'Other essential',
    ]) as unknown as ExpenseRow[],
    nonessential_expenses: rows('Expense', 'Monthly Amount', [
      'Dining out', 'Subscriptions', 'Gym/Fitness', 'Entertainment', 'Shopping',
      'Makeup/Skincare', 'Travel', 'Gifts', 'Other non-essential',
    ]) as unknown as ExpenseRow[],
    saving: rows('Bucket', 'Monthly Amount', [
      'Emergency fund', 'Big goal', 'Down payment fund', 'Annual/Irregular bills', 'Travel', 'Gifts', 'Cash savings',
    ]) as unknown as BucketRow[],
    investing: rows('Bucket', 'Monthly Amount', [
      'Brokerage', '401k', '403b', 'Traditional/Rollover IRA', 'Roth IRA', '529/College Fund',
      'HSA (Invested)', 'Employer stock / ESPP', 'Other long-term investing',
    ]) as unknown as BucketRow[],
    assets: rows('Asset', 'Value', [
      'Checking', 'Savings', 'HYSA', 'Brokerage', 'Retirement',
      'Value of Home (minus debt)', 'Value of Vehicle (minus debt)',
    ]) as unknown as AssetRow[],
    liabilities: rows('Liability', 'Value', [
      'Mortgage', 'Home Equity Loan/HELOC', 'Car loan', 'Tax Liability',
    ]) as unknown as LiabilityRow[],
    debt_details: ['Car loan', 'Credit card', 'Student loan', 'Personal loan', 'Medical debt'].map((d) => ({
      Debt: d, Balance: 0, 'APR %': 0, 'Monthly Payment': 0, Notes: '',
    })),
  };
}

export function emptyDeductions(): Deductions {
  return { taxes: 0, retirement: 0, match: 0, benefits: 0, otherSsi: 0 };
}

export function monthLabel(d = new Date()): string {
  return d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

export function defaultPfState(): PfState {
  return {
    monthLabel: monthLabel(),
    savedAt: null,
    useBreakdown: false,
    deductions: emptyDeductions(),
    tables: defaultTables(),
    settings: { income_is: 'Net (after tax)', tax_rate_pct: 0, gross_mode: 'Estimate (tax rate)' },
  };
}
