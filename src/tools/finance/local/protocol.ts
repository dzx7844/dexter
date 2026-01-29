/**
 * Protocol for Local Financial Data Providers
 *
 * This file defines the interface that any local dataset implementation must follow
 * to integrate with Dexter's financial search system.
 *
 * To add a local dataset:
 * 1. Implement the LocalDataProvider interface
 * 2. Register your provider in local-data-adapter.ts
 * 3. Configure the data source path in .env: LOCAL_DATA_PATH=/path/to/your/data
 */

/**
 * Standard response format for all data queries.
 * Matches the ToolResult interface used throughout Dexter.
 */
export interface DataResponse<T = unknown> {
  /** The actual data payload */
  data: T;
  /** Optional source identifiers (file paths, URLs, etc.) */
  sourceUrls?: string[];
}

/**
 * Date range filter for time-series queries
 */
export interface DateRange {
  /** Start date in YYYY-MM-DD format */
  startDate: string;
  /** End date in YYYY-MM-DD format */
  endDate: string;
}

/**
 * OHLCV price data point (Open, High, Low, Close, Volume)
 */
export interface PriceDataPoint {
  /** Date in YYYY-MM-DD format or ISO timestamp */
  date: string;
  /** Opening price */
  open: number;
  /** Highest price during period */
  high: number;
  /** Lowest price during period */
  low: number;
  /** Closing price */
  close: number;
  /** Trading volume */
  volume: number;
  /** Optional: Adjusted close price */
  adjClose?: number;
}

/**
 * Latest price snapshot
 */
export interface PriceSnapshot {
  /** Stock ticker symbol */
  ticker: string;
  /** Current/latest price */
  price: number;
  /** Price change amount */
  change?: number;
  /** Price change percentage */
  changePercent?: number;
  /** Latest trading volume */
  volume?: number;
  /** Market capitalization */
  marketCap?: number;
  /** Timestamp of snapshot */
  timestamp?: string;
}

/**
 * Financial statement line item
 */
export interface FinancialLineItem {
  /** Line item name (e.g., "revenue", "net_income") */
  label: string;
  /** Value in reported currency */
  value: number;
  /** Reporting period date (YYYY-MM-DD) */
  date: string;
  /** Optional: Currency code (USD, EUR, etc.) */
  currency?: string;
}

/**
 * Income statement data
 */
export interface IncomeStatement {
  /** Ticker symbol */
  ticker: string;
  /** Fiscal period (Q1, Q2, Q3, Q4, FY) */
  period: string;
  /** Fiscal year */
  fiscalYear: number;
  /** Report date (YYYY-MM-DD) */
  date: string;
  /** Revenue/sales */
  revenue: number;
  /** Cost of goods sold */
  costOfRevenue?: number;
  /** Gross profit */
  grossProfit?: number;
  /** Operating expenses */
  operatingExpenses?: number;
  /** Operating income */
  operatingIncome?: number;
  /** Net income */
  netIncome: number;
  /** Earnings per share */
  eps?: number;
  /** Additional line items as key-value pairs */
  [key: string]: unknown;
}

/**
 * Balance sheet data
 */
export interface BalanceSheet {
  /** Ticker symbol */
  ticker: string;
  /** Fiscal period */
  period: string;
  /** Fiscal year */
  fiscalYear: number;
  /** Report date (YYYY-MM-DD) */
  date: string;
  /** Total assets */
  totalAssets: number;
  /** Total liabilities */
  totalLiabilities: number;
  /** Total equity/shareholders' equity */
  totalEquity: number;
  /** Current assets */
  currentAssets?: number;
  /** Current liabilities */
  currentLiabilities?: number;
  /** Cash and equivalents */
  cash?: number;
  /** Total debt */
  totalDebt?: number;
  /** Additional line items */
  [key: string]: unknown;
}

/**
 * Cash flow statement data
 */
export interface CashFlowStatement {
  /** Ticker symbol */
  ticker: string;
  /** Fiscal period */
  period: string;
  /** Fiscal year */
  fiscalYear: number;
  /** Report date (YYYY-MM-DD) */
  date: string;
  /** Operating cash flow */
  operatingCashFlow: number;
  /** Investing cash flow */
  investingCashFlow?: number;
  /** Financing cash flow */
  financingCashFlow?: number;
  /** Free cash flow */
  freeCashFlow?: number;
  /** Capital expenditures */
  capex?: number;
  /** Additional line items */
  [key: string]: unknown;
}

/**
 * Financial metrics snapshot
 */
export interface FinancialMetrics {
  /** Ticker symbol */
  ticker: string;
  /** Price-to-Earnings ratio */
  peRatio?: number;
  /** Price-to-Book ratio */
  pbRatio?: number;
  /** Price-to-Sales ratio */
  psRatio?: number;
  /** Market capitalization */
  marketCap?: number;
  /** Enterprise value */
  enterpriseValue?: number;
  /** Dividend yield (percentage) */
  dividendYield?: number;
  /** Return on Equity (percentage) */
  roe?: number;
  /** Return on Assets (percentage) */
  roa?: number;
  /** Debt-to-Equity ratio */
  debtToEquity?: number;
  /** Current ratio */
  currentRatio?: number;
  /** Beta (volatility measure) */
  beta?: number;
  /** Additional metrics */
  [key: string]: unknown;
}

/**
 * Core protocol that all local data providers must implement.
 * Implement only the methods relevant to your dataset.
 */
export interface LocalDataProvider {
  /**
   * Unique identifier for this data provider
   * Example: "csv-files", "sqlite-db", "parquet-store"
   */
  readonly providerId: string;

  /**
   * Human-readable name
   * Example: "Local CSV Files", "SQLite Database"
   */
  readonly providerName: string;

  /**
   * Initialize the data provider (load files, open connections, etc.)
   * Called once at startup
   */
  initialize(): Promise<void>;

  /**
   * Clean up resources (close connections, etc.)
   * Called on shutdown
   */
  close?(): Promise<void>;

  /**
   * Check if a ticker symbol is available in this dataset
   */
  hasTicker(ticker: string): Promise<boolean>;

  /**
   * List all available ticker symbols
   */
  listTickers?(): Promise<string[]>;

  // ============================================================================
  // PRICE DATA METHODS
  // ============================================================================

  /**
   * Get latest price snapshot for a ticker
   * Returns null if not available
   */
  getPriceSnapshot?(ticker: string): Promise<DataResponse<PriceSnapshot | null>>;

  /**
   * Get historical price data for a ticker over a date range
   * Returns empty array if no data available
   */
  getPrices?(
    ticker: string,
    dateRange: DateRange,
    interval?: 'day' | 'week' | 'month'
  ): Promise<DataResponse<PriceDataPoint[]>>;

  // ============================================================================
  // FUNDAMENTAL DATA METHODS
  // ============================================================================

  /**
   * Get income statements for a ticker
   * @param limit - Maximum number of periods to return (default: 4)
   * @param period - Filter by period type: 'quarterly', 'annual', or 'all' (default: 'all')
   */
  getIncomeStatements?(
    ticker: string,
    limit?: number,
    period?: 'quarterly' | 'annual' | 'all'
  ): Promise<DataResponse<IncomeStatement[]>>;

  /**
   * Get balance sheets for a ticker
   */
  getBalanceSheets?(
    ticker: string,
    limit?: number,
    period?: 'quarterly' | 'annual' | 'all'
  ): Promise<DataResponse<BalanceSheet[]>>;

  /**
   * Get cash flow statements for a ticker
   */
  getCashFlowStatements?(
    ticker: string,
    limit?: number,
    period?: 'quarterly' | 'annual' | 'all'
  ): Promise<DataResponse<CashFlowStatement[]>>;

  // ============================================================================
  // METRICS & ANALYTICS
  // ============================================================================

  /**
   * Get latest financial metrics/ratios for a ticker
   */
  getFinancialMetrics?(ticker: string): Promise<DataResponse<FinancialMetrics | null>>;

  // ============================================================================
  // CUSTOM DATA METHODS
  // ============================================================================

  /**
   * Execute a custom query against your dataset
   * Allows provider-specific queries beyond the standard protocol
   *
   * @param queryType - Custom query type (provider-specific)
   * @param params - Query parameters
   */
  customQuery?<T = unknown>(
    queryType: string,
    params: Record<string, unknown>
  ): Promise<DataResponse<T>>;
}

/**
 * Helper type: Extract all required methods from LocalDataProvider
 */
type RequiredMethods = Pick<LocalDataProvider, 'providerId' | 'providerName' | 'initialize' | 'hasTicker'>;

/**
 * Helper type: Extract all optional data methods
 */
type OptionalDataMethods = Omit<LocalDataProvider, keyof RequiredMethods | 'close'>;

/**
 * Validation: Ensure a provider implements at least one data method
 */
export function validateProvider(provider: LocalDataProvider): void {
  const dataMethods: (keyof OptionalDataMethods)[] = [
    'getPriceSnapshot',
    'getPrices',
    'getIncomeStatements',
    'getBalanceSheets',
    'getCashFlowStatements',
    'getFinancialMetrics',
    'customQuery',
  ];

  const implementedMethods = dataMethods.filter(
    (method) => typeof provider[method] === 'function'
  );

  if (implementedMethods.length === 0) {
    throw new Error(
      `Provider '${provider.providerId}' must implement at least one data method: ${dataMethods.join(', ')}`
    );
  }
}
