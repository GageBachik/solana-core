import { ITokenRouter, IPoolService } from '../interfaces';
import { ConcurrentProviderManager } from './ConcurrentProviderManager';
interface LiquidityInfo {
    provider: string;
    liquidity: bigint;
}
/**
 * Fast in-memory token routing with liquidity-based provider selection
 * Part of Architecture 2: Concurrent Interface Manager
 *
 * Features:
 * - Token → Provider routing based on highest liquidity
 * - In-memory routing tables with 5-second cache
 * - Parallel liquidity queries for sub-8ms routing
 * - Provider discovery on first request only
 */
export declare class TokenRouter implements ITokenRouter {
    private providerManagers;
    private poolService;
    private routingTable;
    private liquidityCache;
    private lastCacheUpdate;
    private readonly CACHE_TTL;
    constructor(providerManagers: Map<string, ConcurrentProviderManager>, poolService: IPoolService);
    /**
     * Route token to best provider based on liquidity
     * Returns provider name with highest liquidity
     */
    route(tokenAddress: string, amount: bigint): Promise<string>;
    /**
     * Discover which providers have pools for this token
     * Called only once per token for maximum performance
     */
    discoverProviders(tokenAddress: string): Promise<string[]>;
    /**
     * Get liquidity for a specific provider with caching
     * 5-second cache for optimal performance
     */
    getLiquidity(tokenAddress: string, provider: string): Promise<bigint>;
    /**
     * Get all liquidity information for a token (for debugging/monitoring)
     */
    getAllLiquidity(tokenAddress: string): Promise<LiquidityInfo[]>;
    /**
     * Clear cache for a specific token (useful for testing)
     */
    clearCache(tokenAddress?: string): void;
    /**
     * Get cache statistics (for monitoring)
     */
    getCacheStats(): {
        tokensCached: number;
        providersPerToken: Record<string, number>;
        cacheAges: Record<string, number>;
    };
    /**
     * Preload routing data for common tokens (optimization)
     */
    preloadTokens(tokenAddresses: string[]): Promise<void>;
}
export {};
//# sourceMappingURL=TokenRouter.d.ts.map