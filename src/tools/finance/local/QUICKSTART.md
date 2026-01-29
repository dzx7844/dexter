# Quick Start: Test Local Data in 5 Minutes

Follow these steps to test the local dataset integration immediately.

## Step 1: Update Financial Search Tool (1 minute)

Edit `src/tools/finance/financial-search.ts`:

```typescript
// Add this import at the top
import { getHybridTools } from './local/hybrid-tools.js';

// Replace the imports of individual tools with:
// (Keep only the tools not yet supported by hybrid)
import { getAllFinancialStatements } from './fundamentals.js';
import { getFinancialMetrics } from './metrics.js';
import { getFilings, get10KFilingItems, get10QFilingItems, get8KFilingItems } from './filings.js';
import { getNews } from './news.js';
import { getAnalystEstimates } from './estimates.js';
import { getSegmentedRevenues } from './segments.js';
import { getCryptoPriceSnapshot, getCryptoPrices, getCryptoTickers } from './crypto.js';
import { getInsiderTrades } from './insider_trades.js';
import { getCompanyFacts } from './company_facts.js';

// Add this before FINANCE_TOOLS array
const hybridTools = getHybridTools();

// Update FINANCE_TOOLS to use hybrid tools:
const FINANCE_TOOLS: StructuredToolInterface[] = [
  // Hybrid tools
  hybridTools.getPriceSnapshot,
  hybridTools.getPrices,
  hybridTools.getIncomeStatements,
  hybridTools.getBalanceSheets,
  hybridTools.getCashFlowStatements,
  hybridTools.getFinancialMetricsSnapshot,
  // API-only tools (unchanged)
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

## Step 2: Update CLI Initialization (1 minute)

Edit `src/cli.tsx`:

Find the main execution point (usually at the bottom of the file) and wrap it:

```typescript
import { initializeLocalData } from './tools/finance/local/index.js';

// Before rendering the app, add:
async function main() {
  // Initialize local data support
  try {
    await initializeLocalData();
  } catch (error) {
    console.error('[LocalData] Initialization failed, using API only:', error);
  }

  // Existing render code
  ReactInk.render(<App />);
}

// Call main instead of directly rendering
main();
```

## Step 3: Add Environment Variable (30 seconds)

Edit `.env`:

```bash
# Add this line
LOCAL_DATA_PATH=/Users/zjx/Documents/dexter/.dexter/local-data-example
```

## Step 4: Install CSV Parser (30 seconds)

```bash
bun add csv-parse
```

## Step 5: Test! (2 minutes)

Start Dexter:

```bash
bun start
```

You should see:
```
[LocalData] Initializing with path: /Users/zjx/Documents/dexter/.dexter/local-data-example
[CSV] Found 2 tickers
[LocalData] Initialization complete
```

Now test some queries:

### Test 1: Local data (AAPL)
```
> What's the latest price of AAPL?
```

Expected in logs:
```
[Hybrid] Using local data for AAPL price snapshot
```

### Test 2: Local fundamentals
```
> Show me AAPL's recent income statements
```

Expected in logs:
```
[Hybrid] Using local data for AAPL income statements
```

### Test 3: API fallback (NVDA - not in local data)
```
> What's the latest price of NVDA?
```

Expected in logs:
```
[Hybrid] Using API for NVDA price snapshot
```

### Test 4: Metrics
```
> What's AAPL's P/E ratio?
```

Expected in logs:
```
[Hybrid] Using local data for AAPL financial metrics
```

## Troubleshooting

### "Cannot find module"
Make sure all files in `src/tools/finance/local/` were created correctly.

### "CSV parse error"
Check that example CSV files are in the correct location with proper formatting.

### No initialization message
- Verify `LOCAL_DATA_PATH` is set in `.env`
- Check that the path exists
- Make sure `initializeLocalData()` is being called

### Data not being used
- Check ticker symbols match (case doesn't matter: AAPL = aapl)
- Verify CSV files have data for the requested ticker
- Check the date range if querying historical prices

## Next Steps

Once it works:

1. **Add your own data**: Follow CSV format in example files
2. **Expand coverage**: Add more tickers to CSV files
3. **Custom provider**: Implement SQLite or custom data source
4. **Monitor usage**: Check logs to see local vs API usage

## Rollback

If something breaks:

```bash
# Remove or comment out in .env:
# LOCAL_DATA_PATH=/path/to/data

# Restart Dexter - it will use API only
bun start
```

## Performance Check

After testing, verify performance is acceptable:

```bash
# Check initialization time (should be < 1 second for example data)
time bun start

# Monitor memory usage
# Example data should use < 10MB additional memory
```

## Success Criteria

✅ You see initialization logs
✅ Local data is used for AAPL queries
✅ API fallback works for non-local tickers
✅ No errors in the console
✅ Agent responds correctly to all queries

## Need Help?

See detailed documentation:
- [README.md](README.md) - Full usage guide
- [MIGRATION.md](MIGRATION.md) - Integration details
- [IMPLEMENTATION_SUMMARY.md](IMPLEMENTATION_SUMMARY.md) - Architecture overview
