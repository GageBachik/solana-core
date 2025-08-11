import { ITransactionService, IPoolService, ISimulationService, IBlockchainDataService } from '../interfaces';
import { SwapRequest, SwapResult, ProviderHealth } from '../types';
import { ConcurrentProviderManager } from '../core/ConcurrentProviderManager';
/**
 * Fast Transaction Service - Main orchestrator for Architecture 2
 *
 * Features:
 * - Sub-35ms transaction creation
 * - Concurrent interface execution
 * - Token → Provider → Interface routing
 * - 3000-6000 req/sec throughput
 */
export declare class FastTransactionService implements ITransactionService {
    private poolService;
    private simulationService;
    private dataService;
    private tokenRouter;
    private providerManagers;
    constructor(poolService: IPoolService, simulationService: ISimulationService, dataService: IBlockchainDataService);
    /**
     * Add a provider manager to the service
     */
    addProvider(manager: ConcurrentProviderManager): void;
    /**
     * Main transaction creation method
     * This implements the full Architecture 2 flow:
     * 1. Route token to best provider (sub-5ms)
     * 2. Get pool data for transaction building
     * 3. Use concurrent interface execution (sub-30ms)
     */
    createSwapTransaction(request: SwapRequest): Promise<SwapResult>;
    /**
     * Get health status of all providers
     */
    getProviderHealth(): Record<string, ProviderHealth>;
    /**
     * Get performance metrics for monitoring
     */
    getPerformanceMetrics(): Record<string, any>;
    /**
     * Preload common tokens for better performance
     */
    preloadCommonTokens(): Promise<void>;
    /**
     * Calculate minimum amount out based on slippage
     */
    private calculateMinimumAmountOut;
    /**
     * Calculate price impact
     */
    private calculatePriceImpact;
    /**
     * Calculate transaction fee
     */
    private calculateFee;
    /**
     * Get detailed provider information
     */
    getProviderInfo(): Record<string, any>;
    /**
     * Clear all caches (useful for testing)
     */
    clearCaches(): void;
}
//# sourceMappingURL=FastTransactionService.d.ts.map