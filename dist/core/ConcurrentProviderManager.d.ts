import { VersionedTransaction } from '@solana/web3.js';
import { ITransactionInterface, IPoolService } from '../interfaces';
import { TransactionParams, PoolInfo, ProviderHealth, InterfaceHealth } from '../types';
/**
 * Concurrent Provider Manager - tries all healthy interfaces in parallel
 * This is the core of Architecture 2: Ultra-Fast Implementation
 *
 * Key features:
 * - Parallel interface execution for sub-35ms response times
 * - O(1) health checking with bit masks
 * - Returns first successful transaction
 * - 3000-6000 req/sec throughput
 */
export declare class ConcurrentProviderManager {
    readonly name: string;
    private poolService;
    private interfacePool;
    private healthTracker;
    private lastSuccessTime;
    constructor(name: string, interfaces: ITransactionInterface[], poolService: IPoolService);
    /**
     * Check if this provider has pools for the given token
     */
    hasPool(tokenAddress: string): Promise<boolean>;
    /**
     * Get pool liquidity for the given token
     */
    getPoolLiquidity(tokenAddress: string): Promise<bigint>;
    /**
     * Get pool data for transaction building
     */
    getPoolData(tokenAddress: string): Promise<PoolInfo | null>;
    /**
     * Create transaction using concurrent interface execution
     * This is the core method that implements the parallel strategy
     */
    createTransaction(params: TransactionParams): Promise<VersionedTransaction>;
    /**
     * Get provider health information
     */
    getHealth(): ProviderHealth;
    /**
     * Get interface health details
     */
    getInterfaceHealth(): InterfaceHealth[];
    /**
     * Get last successful transaction time
     */
    getLastSuccessTime(): Date | null;
    /**
     * Manual interface control (for testing/debugging)
     */
    markInterfaceHealthy(interfaceName: string): void;
    markInterfaceUnhealthy(interfaceName: string): void;
    /**
     * Get performance metrics for monitoring
     */
    getPerformanceMetrics(): Record<string, any>;
}
//# sourceMappingURL=ConcurrentProviderManager.d.ts.map