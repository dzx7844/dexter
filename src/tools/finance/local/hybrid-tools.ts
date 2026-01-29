/**
 * Hybrid Financial Tools
 *
 * Wraps existing Financial Datasets API tools to check local data first,
 * falling back to API if local data is unavailable.
 *
 * Usage:
 * 1. Import createHybridTools instead of individual tools
 * 2. Tools automatically check local data before hitting the API
 * 3. Configure local data path via LOCAL_DATA_PATH env variable
 */

import { DynamicStructuredTool } from '@langchain/core/tools';
import { z } from 'zod';
import { queryLocalData, hasLocalData } from './adapter.js';
import { formatToolResult } from '../../types.js';
import type { DataResponse } from './protocol.js';

// Import original API tools
import * as apiTools from '../prices.js';
import * as fundamentalTools from '../fundamentals.js';
import * as metricTools from '../metrics.js';

/**
 * Create a hybrid version of getPriceSnapshot that checks local data first
 */
export function createHybridPriceSnapshot(
  originalTool: typeof apiTools.getPriceSnapshot
): DynamicStructuredTool {
  return new DynamicStructuredTool({
    name: originalTool.name,
    description: originalTool.description + ' (checks local data first, falls back to API)',
    schema: originalTool.schema,
    func: async (input) => {
      const ticker = input.ticker;

      // Try local data first
      const localResult = await queryLocalData('getPriceSnapshot', ticker);
      if (localResult && localResult.data) {
        console.log(`[Hybrid] Using local data for ${ticker} price snapshot`);
        return formatToolResult(localResult.data, localResult.sourceUrls);
      }

      // Fall back to API
      console.log(`[Hybrid] Using API for ${ticker} price snapshot`);
      return await originalTool.invoke(input);
    },
  });
}

/**
 * Create a hybrid version of getPrices
 */
export function createHybridPrices(
  originalTool: typeof apiTools.getPrices
): DynamicStructuredTool {
  return new DynamicStructuredTool({
    name: originalTool.name,
    description: originalTool.description + ' (checks local data first, falls back to API)',
    schema: originalTool.schema,
    func: async (input) => {
      const ticker = input.ticker;
      const dateRange = {
        startDate: input.start_date,
        endDate: input.end_date,
      };
      const interval = input.interval || 'day';

      // Try local data first
      const localResult = await queryLocalData('getPrices', ticker, dateRange, interval);
      if (localResult && localResult.data && Array.isArray(localResult.data) && localResult.data.length > 0) {
        console.log(`[Hybrid] Using local data for ${ticker} prices`);
        return formatToolResult(localResult.data, localResult.sourceUrls);
      }

      // Fall back to API
      console.log(`[Hybrid] Using API for ${ticker} prices`);
      return await originalTool.invoke(input);
    },
  });
}

/**
 * Create a hybrid version of getIncomeStatements
 */
export function createHybridIncomeStatements(
  originalTool: typeof fundamentalTools.getIncomeStatements
): DynamicStructuredTool {
  return new DynamicStructuredTool({
    name: originalTool.name,
    description: originalTool.description + ' (checks local data first, falls back to API)',
    schema: originalTool.schema,
    func: async (input) => {
      const ticker = input.ticker;
      const limit = input.limit ?? 4;
      const period = input.period ?? 'all';

      // Try local data first
      const localResult = await queryLocalData('getIncomeStatements', ticker, limit, period);
      if (localResult && localResult.data && Array.isArray(localResult.data) && localResult.data.length > 0) {
        console.log(`[Hybrid] Using local data for ${ticker} income statements`);
        return formatToolResult(localResult.data, localResult.sourceUrls);
      }

      // Fall back to API
      console.log(`[Hybrid] Using API for ${ticker} income statements`);
      return await originalTool.invoke(input);
    },
  });
}

/**
 * Create a hybrid version of getBalanceSheets
 */
export function createHybridBalanceSheets(
  originalTool: typeof fundamentalTools.getBalanceSheets
): DynamicStructuredTool {
  return new DynamicStructuredTool({
    name: originalTool.name,
    description: originalTool.description + ' (checks local data first, falls back to API)',
    schema: originalTool.schema,
    func: async (input) => {
      const ticker = input.ticker;
      const limit = input.limit ?? 4;
      const period = input.period ?? 'all';

      const localResult = await queryLocalData('getBalanceSheets', ticker, limit, period);
      if (localResult && localResult.data && Array.isArray(localResult.data) && localResult.data.length > 0) {
        console.log(`[Hybrid] Using local data for ${ticker} balance sheets`);
        return formatToolResult(localResult.data, localResult.sourceUrls);
      }

      console.log(`[Hybrid] Using API for ${ticker} balance sheets`);
      return await originalTool.invoke(input);
    },
  });
}

/**
 * Create a hybrid version of getCashFlowStatements
 */
export function createHybridCashFlowStatements(
  originalTool: typeof fundamentalTools.getCashFlowStatements
): DynamicStructuredTool {
  return new DynamicStructuredTool({
    name: originalTool.name,
    description: originalTool.description + ' (checks local data first, falls back to API)',
    schema: originalTool.schema,
    func: async (input) => {
      const ticker = input.ticker;
      const limit = input.limit ?? 4;
      const period = input.period ?? 'all';

      const localResult = await queryLocalData('getCashFlowStatements', ticker, limit, period);
      if (localResult && localResult.data && Array.isArray(localResult.data) && localResult.data.length > 0) {
        console.log(`[Hybrid] Using local data for ${ticker} cash flow statements`);
        return formatToolResult(localResult.data, localResult.sourceUrls);
      }

      console.log(`[Hybrid] Using API for ${ticker} cash flow statements`);
      return await originalTool.invoke(input);
    },
  });
}

/**
 * Create a hybrid version of getFinancialMetricsSnapshot
 */
export function createHybridFinancialMetricsSnapshot(
  originalTool: typeof metricTools.getFinancialMetricsSnapshot
): DynamicStructuredTool {
  return new DynamicStructuredTool({
    name: originalTool.name,
    description: originalTool.description + ' (checks local data first, falls back to API)',
    schema: originalTool.schema,
    func: async (input) => {
      const ticker = input.ticker;

      const localResult = await queryLocalData('getFinancialMetrics', ticker);
      if (localResult && localResult.data) {
        console.log(`[Hybrid] Using local data for ${ticker} financial metrics`);
        return formatToolResult(localResult.data, localResult.sourceUrls);
      }

      console.log(`[Hybrid] Using API for ${ticker} financial metrics`);
      return await originalTool.invoke(input);
    },
  });
}

/**
 * Get all hybrid tools as replacements for the original tools.
 * Only enables hybrid mode if local data is configured.
 *
 * @returns Object with hybrid tool instances or original tools
 */
export function getHybridTools() {
  const isLocalDataEnabled = Boolean(process.env.LOCAL_DATA_PATH);

  if (!isLocalDataEnabled) {
    // Return original tools
    return {
      getPriceSnapshot: apiTools.getPriceSnapshot,
      getPrices: apiTools.getPrices,
      getIncomeStatements: fundamentalTools.getIncomeStatements,
      getBalanceSheets: fundamentalTools.getBalanceSheets,
      getCashFlowStatements: fundamentalTools.getCashFlowStatements,
      getFinancialMetricsSnapshot: metricTools.getFinancialMetricsSnapshot,
    };
  }

  // Return hybrid tools
  return {
    getPriceSnapshot: createHybridPriceSnapshot(apiTools.getPriceSnapshot),
    getPrices: createHybridPrices(apiTools.getPrices),
    getIncomeStatements: createHybridIncomeStatements(fundamentalTools.getIncomeStatements),
    getBalanceSheets: createHybridBalanceSheets(fundamentalTools.getBalanceSheets),
    getCashFlowStatements: createHybridCashFlowStatements(fundamentalTools.getCashFlowStatements),
    getFinancialMetricsSnapshot: createHybridFinancialMetricsSnapshot(
      metricTools.getFinancialMetricsSnapshot
    ),
  };
}
