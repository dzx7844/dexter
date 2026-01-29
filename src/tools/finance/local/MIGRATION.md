# Migration Guide: Adding Local Dataset Support

This guide explains how to integrate the local dataset support into your Dexter installation.

## Step 1: Update Financial Search to Use Hybrid Tools

The `financial-search.ts` router needs to use hybrid tools instead of direct API tools.

### Before (current code in src/tools/finance/financial-search.ts):

```typescript
// Import all finance tools directly
import { getPriceSnapshot, getPrices } from './prices.js';
import { getIncomeStatements, getBalanceSheets, getCashFlowStatements } from './fundamentals.js';
// ... etc

const FINANCE_TOOLS: StructuredToolInterface[] = [
  getPriceSnapshot,
  getPrices,
  getIncomeStatements,
  // ... etc
];
```

### After (modified):

```typescript
// Import hybrid tools system
import { getHybridTools } from './local/hybrid-tools.js';

// Import remaining non-hybrid tools
import { getAllFinancialStatements } from './fundamentals.js';
import { getFinancialMetrics } from './metrics.js';
import { getFilings, get10KFilingItems, get10QFilingItems, get8KFilingItems } from './filings.js';
import { getNews } from './news.js';
import { getAnalystEstimates } from './estimates.js';
import { getSegmentedRevenues } from './segments.js';
import { getCryptoPriceSnapshot, getCryptoPrices, getCryptoTickers } from './crypto.js';
import { getInsiderTrades } from './insider_trades.js';
import { getCompanyFacts } from './company_facts.js';

// Get hybrid tools (automatically uses local data if configured)
const hybridTools = getHybridTools();

const FINANCE_TOOLS: StructuredToolInterface[] = [
  // Hybrid tools (check local data first)
  hybridTools.getPriceSnapshot,
  hybridTools.getPrices,
  hybridTools.getIncomeStatements,
  hybridTools.getBalanceSheets,
  hybridTools.getCashFlowStatements,
  hybridTools.getFinancialMetricsSnapshot,

  // API-only tools (no local data support yet)
  getAllFinancialStatements,
  getFinancialMetrics,
  getCryptoPriceSnapshot,
  getCryptoPrices,
  getCryptoTickers,
  getFilings,
  get10KFilingItems,
  get10QFilingItems,
  get8KFilingItems,
  getNews,
  getInsiderTrades,
  getAnalystEstimates,
  getSegmentedRevenues,
  getCompanyFacts,
];
```

## Step 2: Initialize Local Data at Startup

The application entry point needs to initialize local data providers before starting the agent.

### Update src/cli.tsx:

Add initialization before the React app renders:

```typescript
import { initializeLocalData } from './tools/finance/local/index.js';

// At the top of the file, before ReactInk.render()
async function main() {
  // Initialize local data if configured
  try {
    await initializeLocalData();
  } catch (error) {
    console.error('Failed to initialize local data:', error);
    // Continue anyway - will fall back to API
  }

  // Render the CLI
  ReactInk.render(<App />);
}

main();
```

## Step 3: Update Environment Variables

Add the new optional environment variable to `.env.example`:

```bash
# Existing variables...
OPENAI_API_KEY=sk-...
FINANCIAL_DATASETS_API_KEY=...

# Local data support (optional)
# If set, Dexter will check local data first before querying the API
LOCAL_DATA_PATH=/path/to/your/local/data
```

## Step 4: Update Documentation

### Update CLAUDE.md:

Add to the Environment Setup section:

```markdown
### Environment Setup
Required API keys in `.env`:
- `OPENAI_API_KEY` or `ANTHROPIC_API_KEY` or `GOOGLE_API_KEY` or `XAI_API_KEY` (at least one)
- `FINANCIAL_DATASETS_API_KEY` (required for financial data)
- `EXASEARCH_API_KEY` or `TAVILY_API_KEY` (optional, for web search - Exa preferred)
- `OLLAMA_BASE_URL` (optional, for local Ollama models)
- `LOCAL_DATA_PATH` (optional, for local financial datasets - see src/tools/finance/local/README.md)
```

### Update main README.md:

Add a new section on local data:

```markdown
## Local Data Support

Dexter can use local financial datasets with automatic fallback to the Financial Datasets API.

To enable:

1. Organize your data following the format in `.dexter/local-data-example/`
2. Set `LOCAL_DATA_PATH=/path/to/your/data` in `.env`
3. Restart Dexter

See [Local Dataset Integration Guide](src/tools/finance/local/README.md) for details.
```

## Step 5: Add Package Dependencies (if needed)

The CSV provider uses `csv-parse` which should already be installed. Verify:

```bash
bun add csv-parse
```

For TypeScript types:

```bash
bun add -d @types/node
```

## Step 6: Test the Integration

### Test 1: Verify initialization

```bash
export LOCAL_DATA_PATH=/Users/zjx/Documents/dexter/.dexter/local-data-example
bun start
```

Expected output:
```
[LocalData] Initializing with path: /Users/zjx/Documents/dexter/.dexter/local-data-example
[CSV] Found 2 tickers
[LocalData] Initialization complete
```

### Test 2: Query local data

```bash
# In Dexter prompt:
> What's the latest price of AAPL?
```

Expected log output:
```
[Hybrid] Using local data for AAPL price snapshot
```

### Test 3: Query non-local data (API fallback)

```bash
> What's the latest price of NVDA?
```

Expected log output:
```
[Hybrid] Using API for NVDA price snapshot
```

## Optional: Gradual Migration

If you want to test without breaking existing functionality:

1. Keep the original tools in `financial-search.ts`
2. Add a feature flag in the code:

```typescript
const USE_LOCAL_DATA = Boolean(process.env.LOCAL_DATA_PATH);

const FINANCE_TOOLS = USE_LOCAL_DATA
  ? [
      getHybridTools().getPriceSnapshot,
      // ... hybrid tools
    ]
  : [
      getPriceSnapshot,
      // ... original tools
    ];
```

## Rollback Plan

If you encounter issues, you can rollback by:

1. Remove the `initializeLocalData()` call from `cli.tsx`
2. Revert `financial-search.ts` to use original tools
3. Unset `LOCAL_DATA_PATH` environment variable
4. Restart Dexter

The local data files are independent and won't affect the API functionality.

## Next Steps

After successful integration:

1. Add your own local datasets
2. Consider implementing additional providers (SQLite, Parquet)
3. Extend the protocol to support custom data types
4. Set up data refresh pipelines

## Troubleshooting

### "Cannot find module './local/hybrid-tools.js'"

Make sure all local data files are created in the correct directory structure.

### "Provider must implement at least one data method"

The provider validation is working correctly. Implement at least one data method in your provider.

### Local data not being used

1. Check that `LOCAL_DATA_PATH` is set
2. Verify CSV files have correct format
3. Check initialization logs for errors
4. Verify ticker symbols match (case-insensitive)

## Questions?

See the [Local Dataset Integration README](../README.md) for more details.
