/**
 * CSV Data Provider
 *
 * Reference implementation of LocalDataProvider for CSV files.
 *
 * Expected directory structure:
 * ```
 * /path/to/data/
 *   prices/
 *     AAPL.csv
 *     TSLA.csv
 *   fundamentals/
 *     income_statements.csv
 *     balance_sheets.csv
 *     cash_flow_statements.csv
 *   metrics/
 *     financial_metrics.csv
 * ```
 *
 * CSV Format Examples:
 *
 * prices/AAPL.csv:
 * ```csv
 * date,open,high,low,close,volume
 * 2024-01-15,180.50,182.00,179.50,181.25,50000000
 * ```
 *
 * fundamentals/income_statements.csv:
 * ```csv
 * ticker,date,period,fiscal_year,revenue,cost_of_revenue,gross_profit,operating_income,net_income,eps
 * AAPL,2024-09-30,Q4,2024,94930000000,52340000000,42590000000,28560000000,22956000000,1.46
 * ```
 */

import { parse } from 'csv-parse/sync';
import { readFile, readdir, access } from 'node:fs/promises';
import { join, extname } from 'node:path';
import type {
  LocalDataProvider,
  DataResponse,
  DateRange,
  PriceDataPoint,
  PriceSnapshot,
  IncomeStatement,
  BalanceSheet,
  CashFlowStatement,
  FinancialMetrics,
} from '../protocol.js';

export class CSVDataProvider implements LocalDataProvider {
  readonly providerId = 'csv-files';
  readonly providerName = 'CSV File Provider';

  private dataPath: string;
  private availableTickers: Set<string> = new Set();
  private priceFiles: Map<string, string> = new Map(); // ticker -> file path

  constructor(dataPath: string) {
    this.dataPath = dataPath;
  }

  async initialize(): Promise<void> {
    // Scan for available price files
    const pricesDir = join(this.dataPath, 'prices');
    try {
      await access(pricesDir);
      const files = await readdir(pricesDir);

      for (const file of files) {
        if (extname(file) === '.csv') {
          const ticker = file.replace('.csv', '').toUpperCase();
          this.availableTickers.add(ticker);
          this.priceFiles.set(ticker, join(pricesDir, file));
        }
      }
    } catch {
      console.warn(`[CSV] Prices directory not found: ${pricesDir}`);
    }

    // Scan fundamentals files for additional tickers
    const fundamentalsDir = join(this.dataPath, 'fundamentals');
    try {
      await access(fundamentalsDir);
      const tickers = await this.scanFundamentalsTickers(fundamentalsDir);
      tickers.forEach((t) => this.availableTickers.add(t));
    } catch {
      console.warn(`[CSV] Fundamentals directory not found: ${fundamentalsDir}`);
    }

    console.log(`[CSV] Found ${this.availableTickers.size} tickers`);
  }

  async hasTicker(ticker: string): Promise<boolean> {
    return this.availableTickers.has(ticker.toUpperCase());
  }

  async listTickers(): Promise<string[]> {
    return Array.from(this.availableTickers).sort();
  }

  async getPriceSnapshot(ticker: string): Promise<DataResponse<PriceSnapshot | null>> {
    const tickerUpper = ticker.toUpperCase();
    const filePath = this.priceFiles.get(tickerUpper);

    if (!filePath) {
      return { data: null, sourceUrls: [] };
    }

    try {
      const content = await readFile(filePath, 'utf-8');
      const records = parse(content, {
        columns: true,
        skip_empty_lines: true,
      }) as Record<string, string>[];

      if (records.length === 0) {
        return { data: null, sourceUrls: [] };
      }

      // Get most recent record (last row)
      const latest = records[records.length - 1];

      const snapshot: PriceSnapshot = {
        ticker: tickerUpper,
        price: parseFloat(latest.close),
        volume: latest.volume ? parseFloat(latest.volume) : undefined,
        timestamp: latest.date,
      };

      // Calculate change if we have previous day
      if (records.length > 1) {
        const previous = records[records.length - 2];
        const prevClose = parseFloat(previous.close);
        snapshot.change = snapshot.price - prevClose;
        snapshot.changePercent = ((snapshot.change / prevClose) * 100);
      }

      return {
        data: snapshot,
        sourceUrls: [`file://${filePath}`],
      };
    } catch (error) {
      console.error(`[CSV] Error reading price snapshot for ${ticker}:`, error);
      return { data: null, sourceUrls: [] };
    }
  }

  async getPrices(
    ticker: string,
    dateRange: DateRange,
    interval: 'day' | 'week' | 'month' = 'day'
  ): Promise<DataResponse<PriceDataPoint[]>> {
    const tickerUpper = ticker.toUpperCase();
    const filePath = this.priceFiles.get(tickerUpper);

    if (!filePath) {
      return { data: [], sourceUrls: [] };
    }

    try {
      const content = await readFile(filePath, 'utf-8');
      const records = parse(content, {
        columns: true,
        skip_empty_lines: true,
      }) as Record<string, string>[];

      // Filter by date range
      const filtered = records.filter((r) => {
        return r.date >= dateRange.startDate && r.date <= dateRange.endDate;
      });

      // Convert to PriceDataPoint
      const prices: PriceDataPoint[] = filtered.map((r) => ({
        date: r.date,
        open: parseFloat(r.open),
        high: parseFloat(r.high),
        low: parseFloat(r.low),
        close: parseFloat(r.close),
        volume: parseFloat(r.volume),
        adjClose: r.adj_close ? parseFloat(r.adj_close) : undefined,
      }));

      // TODO: Apply interval aggregation if not 'day'
      // For now, assume CSV is daily data

      return {
        data: prices,
        sourceUrls: [`file://${filePath}`],
      };
    } catch (error) {
      console.error(`[CSV] Error reading prices for ${ticker}:`, error);
      return { data: [], sourceUrls: [] };
    }
  }

  async getIncomeStatements(
    ticker: string,
    limit = 4,
    period: 'quarterly' | 'annual' | 'all' = 'all'
  ): Promise<DataResponse<IncomeStatement[]>> {
    const filePath = join(this.dataPath, 'fundamentals', 'income_statements.csv');

    try {
      await access(filePath);
      const content = await readFile(filePath, 'utf-8');
      const records = parse(content, {
        columns: true,
        skip_empty_lines: true,
      }) as Record<string, string>[];

      // Filter by ticker and period
      let filtered = records.filter((r) => r.ticker?.toUpperCase() === ticker.toUpperCase());

      if (period !== 'all') {
        const periodFilter = period === 'quarterly' ? /^Q[1-4]$/ : /^FY$/;
        filtered = filtered.filter((r) => periodFilter.test(r.period));
      }

      // Sort by date descending and limit
      filtered.sort((a, b) => b.date.localeCompare(a.date));
      filtered = filtered.slice(0, limit);

      // Convert to IncomeStatement
      const statements: IncomeStatement[] = filtered.map((r) => ({
        ticker: r.ticker.toUpperCase(),
        period: r.period,
        fiscalYear: parseInt(r.fiscal_year),
        date: r.date,
        revenue: parseFloat(r.revenue),
        costOfRevenue: r.cost_of_revenue ? parseFloat(r.cost_of_revenue) : undefined,
        grossProfit: r.gross_profit ? parseFloat(r.gross_profit) : undefined,
        operatingExpenses: r.operating_expenses ? parseFloat(r.operating_expenses) : undefined,
        operatingIncome: r.operating_income ? parseFloat(r.operating_income) : undefined,
        netIncome: parseFloat(r.net_income),
        eps: r.eps ? parseFloat(r.eps) : undefined,
      }));

      return {
        data: statements,
        sourceUrls: [`file://${filePath}`],
      };
    } catch (error) {
      console.error(`[CSV] Error reading income statements for ${ticker}:`, error);
      return { data: [], sourceUrls: [] };
    }
  }

  async getBalanceSheets(
    ticker: string,
    limit = 4,
    period: 'quarterly' | 'annual' | 'all' = 'all'
  ): Promise<DataResponse<BalanceSheet[]>> {
    const filePath = join(this.dataPath, 'fundamentals', 'balance_sheets.csv');

    try {
      await access(filePath);
      const content = await readFile(filePath, 'utf-8');
      const records = parse(content, {
        columns: true,
        skip_empty_lines: true,
      }) as Record<string, string>[];

      let filtered = records.filter((r) => r.ticker?.toUpperCase() === ticker.toUpperCase());

      if (period !== 'all') {
        const periodFilter = period === 'quarterly' ? /^Q[1-4]$/ : /^FY$/;
        filtered = filtered.filter((r) => periodFilter.test(r.period));
      }

      filtered.sort((a, b) => b.date.localeCompare(a.date));
      filtered = filtered.slice(0, limit);

      const statements: BalanceSheet[] = filtered.map((r) => ({
        ticker: r.ticker.toUpperCase(),
        period: r.period,
        fiscalYear: parseInt(r.fiscal_year),
        date: r.date,
        totalAssets: parseFloat(r.total_assets),
        totalLiabilities: parseFloat(r.total_liabilities),
        totalEquity: parseFloat(r.total_equity),
        currentAssets: r.current_assets ? parseFloat(r.current_assets) : undefined,
        currentLiabilities: r.current_liabilities ? parseFloat(r.current_liabilities) : undefined,
        cash: r.cash ? parseFloat(r.cash) : undefined,
        totalDebt: r.total_debt ? parseFloat(r.total_debt) : undefined,
      }));

      return {
        data: statements,
        sourceUrls: [`file://${filePath}`],
      };
    } catch (error) {
      console.error(`[CSV] Error reading balance sheets for ${ticker}:`, error);
      return { data: [], sourceUrls: [] };
    }
  }

  async getCashFlowStatements(
    ticker: string,
    limit = 4,
    period: 'quarterly' | 'annual' | 'all' = 'all'
  ): Promise<DataResponse<CashFlowStatement[]>> {
    const filePath = join(this.dataPath, 'fundamentals', 'cash_flow_statements.csv');

    try {
      await access(filePath);
      const content = await readFile(filePath, 'utf-8');
      const records = parse(content, {
        columns: true,
        skip_empty_lines: true,
      }) as Record<string, string>[];

      let filtered = records.filter((r) => r.ticker?.toUpperCase() === ticker.toUpperCase());

      if (period !== 'all') {
        const periodFilter = period === 'quarterly' ? /^Q[1-4]$/ : /^FY$/;
        filtered = filtered.filter((r) => periodFilter.test(r.period));
      }

      filtered.sort((a, b) => b.date.localeCompare(a.date));
      filtered = filtered.slice(0, limit);

      const statements: CashFlowStatement[] = filtered.map((r) => ({
        ticker: r.ticker.toUpperCase(),
        period: r.period,
        fiscalYear: parseInt(r.fiscal_year),
        date: r.date,
        operatingCashFlow: parseFloat(r.operating_cash_flow),
        investingCashFlow: r.investing_cash_flow ? parseFloat(r.investing_cash_flow) : undefined,
        financingCashFlow: r.financing_cash_flow ? parseFloat(r.financing_cash_flow) : undefined,
        freeCashFlow: r.free_cash_flow ? parseFloat(r.free_cash_flow) : undefined,
        capex: r.capex ? parseFloat(r.capex) : undefined,
      }));

      return {
        data: statements,
        sourceUrls: [`file://${filePath}`],
      };
    } catch (error) {
      console.error(`[CSV] Error reading cash flow statements for ${ticker}:`, error);
      return { data: [], sourceUrls: [] };
    }
  }

  async getFinancialMetrics(ticker: string): Promise<DataResponse<FinancialMetrics | null>> {
    const filePath = join(this.dataPath, 'metrics', 'financial_metrics.csv');

    try {
      await access(filePath);
      const content = await readFile(filePath, 'utf-8');
      const records = parse(content, {
        columns: true,
        skip_empty_lines: true,
      }) as Record<string, string>[];

      const record = records.find((r) => r.ticker?.toUpperCase() === ticker.toUpperCase());

      if (!record) {
        return { data: null, sourceUrls: [] };
      }

      const metrics: FinancialMetrics = {
        ticker: ticker.toUpperCase(),
        peRatio: record.pe_ratio ? parseFloat(record.pe_ratio) : undefined,
        pbRatio: record.pb_ratio ? parseFloat(record.pb_ratio) : undefined,
        psRatio: record.ps_ratio ? parseFloat(record.ps_ratio) : undefined,
        marketCap: record.market_cap ? parseFloat(record.market_cap) : undefined,
        enterpriseValue: record.enterprise_value ? parseFloat(record.enterprise_value) : undefined,
        dividendYield: record.dividend_yield ? parseFloat(record.dividend_yield) : undefined,
        roe: record.roe ? parseFloat(record.roe) : undefined,
        roa: record.roa ? parseFloat(record.roa) : undefined,
        debtToEquity: record.debt_to_equity ? parseFloat(record.debt_to_equity) : undefined,
        currentRatio: record.current_ratio ? parseFloat(record.current_ratio) : undefined,
        beta: record.beta ? parseFloat(record.beta) : undefined,
      };

      return {
        data: metrics,
        sourceUrls: [`file://${filePath}`],
      };
    } catch (error) {
      console.error(`[CSV] Error reading financial metrics for ${ticker}:`, error);
      return { data: null, sourceUrls: [] };
    }
  }

  /**
   * Helper: Scan fundamental CSV files to find available tickers
   */
  private async scanFundamentalsTickers(fundamentalsDir: string): Promise<string[]> {
    const tickers = new Set<string>();
    const files = ['income_statements.csv', 'balance_sheets.csv', 'cash_flow_statements.csv'];

    for (const file of files) {
      try {
        const filePath = join(fundamentalsDir, file);
        await access(filePath);
        const content = await readFile(filePath, 'utf-8');
        const records = parse(content, {
          columns: true,
          skip_empty_lines: true,
        }) as Record<string, string>[];

        records.forEach((r) => {
          if (r.ticker) {
            tickers.add(r.ticker.toUpperCase());
          }
        });
      } catch {
        // File doesn't exist, skip
      }
    }

    return Array.from(tickers);
  }
}
