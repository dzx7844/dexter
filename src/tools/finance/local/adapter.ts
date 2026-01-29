/**
 * Local Data Adapter
 *
 * Routes financial data queries to local dataset providers when available,
 * with fallback to Financial Datasets API.
 *
 * Architecture:
 * 1. Check if LOCAL_DATA_PATH is configured
 * 2. Load registered local data providers
 * 3. For each query, try local providers first, fall back to API if needed
 */

import { LocalDataProvider, validateProvider, DataResponse } from './protocol.js';

/**
 * Registry of local data providers
 */
class LocalDataRegistry {
  private providers: Map<string, LocalDataProvider> = new Map();
  private initialized = false;

  /**
   * Register a local data provider
   */
  register(provider: LocalDataProvider): void {
    validateProvider(provider);
    this.providers.set(provider.providerId, provider);
  }

  /**
   * Initialize all registered providers
   */
  async initialize(): Promise<void> {
    if (this.initialized) return;

    for (const provider of this.providers.values()) {
      try {
        await provider.initialize();
        console.log(`[LocalData] Initialized provider: ${provider.providerName}`);
      } catch (error) {
        console.error(
          `[LocalData] Failed to initialize provider ${provider.providerId}:`,
          error
        );
        // Remove failed provider
        this.providers.delete(provider.providerId);
      }
    }

    this.initialized = true;
  }

  /**
   * Get all initialized providers
   */
  getProviders(): LocalDataProvider[] {
    return Array.from(this.providers.values());
  }

  /**
   * Get a specific provider by ID
   */
  getProvider(providerId: string): LocalDataProvider | undefined {
    return this.providers.get(providerId);
  }

  /**
   * Check if any providers are available
   */
  hasProviders(): boolean {
    return this.providers.size > 0;
  }

  /**
   * Close all providers
   */
  async close(): Promise<void> {
    for (const provider of this.providers.values()) {
      if (provider.close) {
        try {
          await provider.close();
        } catch (error) {
          console.error(`[LocalData] Error closing provider ${provider.providerId}:`, error);
        }
      }
    }
    this.providers.clear();
    this.initialized = false;
  }
}

// Singleton registry instance
const registry = new LocalDataRegistry();

/**
 * Configure local data providers.
 * Call this during application startup.
 *
 * @example
 * ```ts
 * import { configureLocalData } from './tools/finance/local/adapter.js';
 * import { CSVDataProvider } from './tools/finance/local/providers/csv.js';
 *
 * // At startup
 * await configureLocalData([
 *   new CSVDataProvider('/path/to/data')
 * ]);
 * ```
 */
export async function configureLocalData(providers: LocalDataProvider[]): Promise<void> {
  for (const provider of providers) {
    registry.register(provider);
  }
  await registry.initialize();
}

/**
 * Get the local data registry (for testing/inspection)
 */
export function getLocalDataRegistry(): LocalDataRegistry {
  return registry;
}

/**
 * Check if local data is available for a specific ticker
 */
export async function hasLocalData(ticker: string): Promise<boolean> {
  if (!registry.hasProviders()) return false;

  for (const provider of registry.getProviders()) {
    try {
      if (await provider.hasTicker(ticker)) {
        return true;
      }
    } catch (error) {
      console.error(`[LocalData] Error checking ticker in ${provider.providerId}:`, error);
    }
  }

  return false;
}

/**
 * Query local data providers with automatic provider selection.
 * Tries each provider in order until one returns data.
 *
 * @param methodName - The provider method to call (e.g., 'getPriceSnapshot')
 * @param args - Arguments to pass to the method
 * @returns Data response or null if no provider has data
 */
export async function queryLocalData<T>(
  methodName: keyof LocalDataProvider,
  ...args: unknown[]
): Promise<DataResponse<T> | null> {
  if (!registry.hasProviders()) {
    return null;
  }

  for (const provider of registry.getProviders()) {
    const method = provider[methodName];
    if (typeof method !== 'function') {
      continue; // Provider doesn't implement this method
    }

    try {
      // Call the method with proper context binding
      const result = await (method as (...args: unknown[]) => Promise<DataResponse<T>>).apply(
        provider,
        args
      );

      // If we got data, return it
      if (result.data !== null && result.data !== undefined) {
        return result;
      }
    } catch (error) {
      console.error(
        `[LocalData] Error querying ${String(methodName)} from ${provider.providerId}:`,
        error
      );
      // Continue to next provider
    }
  }

  return null; // No provider had data
}

/**
 * Utility: Merge data from local and API sources
 * Useful for combining local data with API data for comprehensive results
 */
export function mergeDataSources<T>(
  localData: DataResponse<T> | null,
  apiData: DataResponse<T> | null,
  mergeFn?: (local: T, api: T) => T
): DataResponse<T> | null {
  // If only one source has data, return it
  if (!localData) return apiData;
  if (!apiData) return localData;

  // Both have data - merge
  const mergedData = mergeFn
    ? mergeFn(localData.data, apiData.data)
    : localData.data; // Default: prefer local

  return {
    data: mergedData,
    sourceUrls: [
      ...(localData.sourceUrls || []),
      ...(apiData.sourceUrls || []),
    ],
  };
}

/**
 * Shutdown local data providers
 * Call during application cleanup
 */
export async function shutdownLocalData(): Promise<void> {
  await registry.close();
}
