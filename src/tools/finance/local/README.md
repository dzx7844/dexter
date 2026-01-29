# Local Dataset Integration

This directory implements a protocol-based system for integrating local financial datasets with Dexter. Local data is checked first, with automatic fallback to the Financial Datasets API.

## Quick Start

### 1. Set Environment Variable

```bash
# In your .env file
LOCAL_DATA_PATH=/path/to/your/financial/data
```

### 2. Organize Your Data

For CSV files, use this directory structure:

```
/path/to/your/financial/data/
├── prices/
│   ├── AAPL.csv
│   ├── TSLA.csv
│   └── MSFT.csv
├── fundamentals/
│   ├── income_statements.csv
│   ├── balance_sheets.csv
│   └── cash_flow_statements.csv
└── metrics/
    └── financial_metrics.csv
```

### 3. CSV Format Examples

#### prices/AAPL.csv
```csv
date,open,high,low,close,volume,adj_close
2024-01-15,180.50,182.00,179.50,181.25,50000000,181.25
2024-01-16,181.00,183.50,180.00,182.75,48000000,182.75
```

#### fundamentals/income_statements.csv
```csv
ticker,date,period,fiscal_year,revenue,cost_of_revenue,gross_profit,operating_income,net_income,eps
AAPL,2024-09-30,Q4,2024,94930000000,52340000000,42590000000,28560000000,22956000000,1.46
AAPL,2024-06-30,Q3,2024,85780000000,47200000000,38580000000,25890000000,21450000000,1.40
```

#### fundamentals/balance_sheets.csv
```csv
ticker,date,period,fiscal_year,total_assets,total_liabilities,total_equity,current_assets,current_liabilities,cash,total_debt
AAPL,2024-09-30,Q4,2024,364980000000,308030000000,56950000000,143566000000,145308000000,29943000000,106620000000
```

#### fundamentals/cash_flow_statements.csv
```csv
ticker,date,period,fiscal_year,operating_cash_flow,investing_cash_flow,financing_cash_flow,free_cash_flow,capex
AAPL,2024-09-30,Q4,2024,29220000000,-1250000000,-28890000000,26340000000,2880000000
```

#### metrics/financial_metrics.csv
```csv
ticker,pe_ratio,pb_ratio,ps_ratio,market_cap,enterprise_value,dividend_yield,roe,roa,debt_to_equity,current_ratio,beta
AAPL,33.5,52.1,9.2,3500000000000,3450000000000,0.45,160.5,28.4,1.87,0.99,1.23
TSLA,75.2,15.8,10.5,890000000000,880000000000,0.0,28.9,12.4,0.45,1.68,2.01
```

### 4. That's It!

Dexter will automatically:
- Check local data first for any financial query
- Fall back to the API if local data is unavailable
- Combine data from both sources when appropriate

## Architecture

### Protocol-Based Design

The system uses a protocol interface (`LocalDataProvider`) that defines standard methods for financial data access. Any data source can be integrated by implementing this protocol.

```typescript
interface LocalDataProvider {
  // Required
  providerId: string;
  providerName: string;
  initialize(): Promise<void>;
  hasTicker(ticker: string): Promise<boolean>;

  // Optional - implement what you have
  getPriceSnapshot?(ticker: string): Promise<DataResponse<PriceSnapshot>>;
  getPrices?(ticker: string, dateRange: DateRange): Promise<DataResponse<PriceDataPoint[]>>;
  getIncomeStatements?(ticker: string, limit?: number): Promise<DataResponse<IncomeStatement[]>>;
  getBalanceSheets?(ticker: string, limit?: number): Promise<DataResponse<BalanceSheet[]>>;
  getCashFlowStatements?(ticker: string, limit?: number): Promise<DataResponse<CashFlowStatement[]>>;
  getFinancialMetrics?(ticker: string): Promise<DataResponse<FinancialMetrics>>;
  customQuery?<T>(queryType: string, params: Record<string, unknown>): Promise<DataResponse<T>>;
}
```

### Components

1. **protocol.ts** - Interface definitions and data types
2. **adapter.ts** - Registry and routing logic
3. **hybrid-tools.ts** - Wrappers that check local then API
4. **providers/** - Implementations for different formats
   - **csv.ts** - CSV file provider (reference implementation)
   - *(Future: sqlite.ts, parquet.ts, json.ts)*

### Data Flow

```
User Query
    ↓
Financial Search Tool
    ↓
Hybrid Tool Wrapper
    ↓
┌─────────────────┐
│ Check Local     │ → Has data? → Return local data
│ Data Providers  │
└─────────────────┘
    ↓ No data
┌─────────────────┐
│ Financial       │ → Return API data
│ Datasets API    │
└─────────────────┘
```

## Creating a Custom Provider

### Example: SQLite Provider

```typescript
import type { LocalDataProvider, DataResponse, PriceSnapshot } from '../protocol.js';
import Database from 'better-sqlite3';

export class SQLiteDataProvider implements LocalDataProvider {
  readonly providerId = 'sqlite-db';
  readonly providerName = 'SQLite Database';

  private db: Database.Database;

  constructor(private dbPath: string) {}

  async initialize(): Promise<void> {
    this.db = new Database(this.dbPath);
    console.log('[SQLite] Connected to database');
  }

  async close(): Promise<void> {
    this.db.close();
  }

  async hasTicker(ticker: string): Promise<boolean> {
    const result = this.db.prepare(
      'SELECT 1 FROM prices WHERE ticker = ? LIMIT 1'
    ).get(ticker);
    return Boolean(result);
  }

  async getPriceSnapshot(ticker: string): Promise<DataResponse<PriceSnapshot | null>> {
    const row = this.db.prepare(`
      SELECT ticker, close as price, volume, date as timestamp
      FROM prices
      WHERE ticker = ?
      ORDER BY date DESC
      LIMIT 1
    `).get(ticker) as any;

    if (!row) {
      return { data: null, sourceUrls: [] };
    }

    return {
      data: {
        ticker: row.ticker,
        price: row.price,
        volume: row.volume,
        timestamp: row.timestamp,
      },
      sourceUrls: [`sqlite://${this.dbPath}`],
    };
  }

  // Implement other methods as needed...
}
```

### Register Your Provider

```typescript
// In src/tools/finance/local/index.ts
import { SQLiteDataProvider } from './providers/sqlite.js';

export async function initializeLocalData(): Promise<void> {
  const localDataPath = process.env.LOCAL_DATA_PATH;
  if (!localDataPath) return;

  const providers = [];

  // Check for SQLite database
  if (localDataPath.endsWith('.db') || localDataPath.endsWith('.sqlite')) {
    providers.push(new SQLiteDataProvider(localDataPath));
  } else {
    // Default to CSV
    providers.push(new CSVDataProvider(localDataPath));
  }

  await configureLocalData(providers);
}
```

## Testing Your Integration

### 1. Verify Data Loading

```bash
bun start

# You should see:
# [LocalData] Initializing with path: /your/path
# [CSV] Found 10 tickers
# [LocalData] Initialization complete
```

### 2. Query Local Data

```bash
# In the Dexter prompt:
> What's the latest price of AAPL?

# You should see in logs:
# [Hybrid] Using local data for AAPL price snapshot
```

### 3. Test API Fallback

```bash
# Query a ticker not in local data:
> What's the latest price of NVDA?

# You should see:
# [Hybrid] Using API for NVDA price snapshot
```

## Advanced Usage

### Custom Queries

If your dataset has specialized data not covered by the standard protocol:

```typescript
// In your provider
async customQuery<T>(queryType: string, params: Record<string, unknown>): Promise<DataResponse<T>> {
  if (queryType === 'sector_performance') {
    const sector = params.sector as string;
    const data = this.calculateSectorPerformance(sector);
    return { data: data as T, sourceUrls: [] };
  }
  throw new Error(`Unknown query type: ${queryType}`);
}
```

### Multiple Providers

You can register multiple providers. The adapter will try them in order:

```typescript
await configureLocalData([
  new CSVDataProvider('/path/to/csv'),
  new SQLiteDataProvider('/path/to/db.sqlite'),
  new CustomAPIProvider('http://localhost:8000'),
]);
```

### Merging Local + API Data

```typescript
import { mergeDataSources } from './adapter.js';

const localResult = await queryLocalData('getPrices', ticker, dateRange);
const apiResult = await callApi('/prices/', params);

const merged = mergeDataSources(
  localResult,
  apiResult,
  (local, api) => {
    // Custom merge logic: combine arrays, deduplicate, etc.
    return [...local, ...api].sort((a, b) => a.date.localeCompare(b.date));
  }
);
```

## Performance Considerations

### CSV Provider
- **Best for**: Small to medium datasets (< 100MB)
- **Loads**: All data into memory on first access
- **Tip**: Use one CSV file per ticker for prices

### SQLite Provider (coming soon)
- **Best for**: Large datasets (100MB - 10GB)
- **Loads**: Data on-demand with indexing
- **Tip**: Create indexes on ticker and date columns

### Parquet Provider (planned)
- **Best for**: Very large datasets (> 10GB)
- **Loads**: Columnar data on-demand
- **Tip**: Partition by ticker and year

## Troubleshooting

### No local data is being used

1. Check `LOCAL_DATA_PATH` is set correctly
2. Verify directory structure matches expected format
3. Check file permissions
4. Look for initialization errors in logs

### CSV parsing errors

1. Ensure CSV has headers
2. Check for required columns (see format examples above)
3. Verify date format is YYYY-MM-DD
4. Remove any empty lines or trailing commas

### Performance issues

1. Add indexes if using database provider
2. Limit date ranges in queries
3. Consider partitioning large datasets
4. Use appropriate provider for your data size

## Future Enhancements

- [ ] SQLite provider implementation
- [ ] Parquet provider for large datasets
- [ ] JSON provider for simple datasets
- [ ] Data validation and schema checking
- [ ] Caching layer for frequently accessed data
- [ ] Data update/refresh mechanisms
- [ ] Multi-provider aggregation strategies
- [ ] Compression support for CSV files

## Contributing

To add support for a new data format:

1. Create a new provider in `providers/your-format.ts`
2. Implement the `LocalDataProvider` interface
3. Add detection logic to `index.ts`
4. Update this README with format examples
5. Submit a PR!

## License

Same as Dexter main project.
