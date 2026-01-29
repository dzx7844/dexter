/**
 * Local Data Setup
 *
 * Initialize local data providers during application startup.
 * Call this before starting the agent.
 */

import { configureLocalData } from './adapter.js';
import { CSVDataProvider } from './providers/csv.js';

/**
 * Initialize local data providers based on environment configuration.
 * Checks LOCAL_DATA_PATH and sets up appropriate providers.
 *
 * @returns Promise that resolves when initialization is complete
 */
export async function initializeLocalData(): Promise<void> {
  const localDataPath = process.env.LOCAL_DATA_PATH;

  if (!localDataPath) {
    console.log('[LocalData] LOCAL_DATA_PATH not configured, skipping local data setup');
    return;
  }

  console.log(`[LocalData] Initializing with path: ${localDataPath}`);

  try {
    const providers = [];

    // Auto-detect provider type based on directory structure
    // For now, default to CSV provider
    // Future: Add SQLite, Parquet, JSON providers

    const csvProvider = new CSVDataProvider(localDataPath);
    providers.push(csvProvider);

    await configureLocalData(providers);

    console.log('[LocalData] Initialization complete');
  } catch (error) {
    console.error('[LocalData] Failed to initialize:', error);
    throw error;
  }
}

// Export everything from the local data system
export { configureLocalData, hasLocalData, queryLocalData } from './adapter.js';
export { getHybridTools } from './hybrid-tools.js';
export * from './protocol.js';
export { CSVDataProvider } from './providers/csv.js';
