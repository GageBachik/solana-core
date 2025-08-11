"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TokenRouter = void 0;
const types_1 = require("../types");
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
class TokenRouter {
    providerManagers;
    poolService;
    routingTable = new Map(); // token → providers
    liquidityCache = new Map(); // token → provider → liquidity
    lastCacheUpdate = new Map(); // token → timestamp
    CACHE_TTL = 5000; // 5 seconds
    constructor(providerManagers, poolService) {
        this.providerManagers = providerManagers;
        this.poolService = poolService;
    }
    /**
     * Route token to best provider based on liquidity
     * Returns provider name with highest liquidity
     */
    async route(tokenAddress, amount) {
        // Get providers for this token
        let providers = this.routingTable.get(tokenAddress);
        if (!providers) {
            // Discover providers in parallel (only on first request)
            providers = await this.discoverProviders(tokenAddress);
            this.routingTable.set(tokenAddress, providers);
        }
        if (providers.length === 0) {
            throw new types_1.InsufficientLiquidityError(tokenAddress, amount);
        }
        // Get liquidity for each provider in parallel
        const liquidityPromises = providers.map(async (provider) => ({
            provider,
            liquidity: await this.getLiquidity(tokenAddress, provider)
        }));
        const liquidities = await Promise.all(liquidityPromises);
        // Sort by liquidity, return highest
        const sorted = liquidities
            .filter(l => l.liquidity > amount) // Must have enough liquidity
            .sort((a, b) => Number(b.liquidity - a.liquidity));
        if (sorted.length === 0) {
            // If no provider has enough liquidity, return the one with most liquidity
            const maxLiquidity = liquidities
                .sort((a, b) => Number(b.liquidity - a.liquidity))[0];
            if (maxLiquidity && maxLiquidity.liquidity > 0n) {
                return maxLiquidity.provider;
            }
            throw new types_1.InsufficientLiquidityError(tokenAddress, amount);
        }
        return sorted[0].provider;
    }
    /**
     * Discover which providers have pools for this token
     * Called only once per token for maximum performance
     */
    async discoverProviders(tokenAddress) {
        const providers = Array.from(this.providerManagers.keys());
        // Check which providers have pools for this token in parallel
        const checks = await Promise.all(providers.map(async (provider) => ({
            provider,
            hasPool: await this.providerManagers.get(provider).hasPool(tokenAddress)
        })));
        const availableProviders = checks
            .filter(c => c.hasPool)
            .map(c => c.provider);
        console.log(`Token ${tokenAddress}: Found ${availableProviders.length} providers: ${availableProviders.join(', ')}`);
        return availableProviders;
    }
    /**
     * Get liquidity for a specific provider with caching
     * 5-second cache for optimal performance
     */
    async getLiquidity(tokenAddress, provider) {
        // Check cache first (5 second TTL)
        const lastUpdate = this.lastCacheUpdate.get(tokenAddress) || 0;
        const cached = this.liquidityCache.get(tokenAddress)?.get(provider);
        if (cached !== undefined && Date.now() - lastUpdate < this.CACHE_TTL) {
            return cached;
        }
        // Fetch from provider
        const manager = this.providerManagers.get(provider);
        if (!manager) {
            return 0n;
        }
        let liquidity;
        try {
            liquidity = await manager.getPoolLiquidity(tokenAddress);
        }
        catch (error) {
            console.warn(`Failed to get liquidity for ${provider}:${tokenAddress}:`, error);
            liquidity = 0n;
        }
        // Update cache
        if (!this.liquidityCache.has(tokenAddress)) {
            this.liquidityCache.set(tokenAddress, new Map());
        }
        this.liquidityCache.get(tokenAddress).set(provider, liquidity);
        this.lastCacheUpdate.set(tokenAddress, Date.now());
        return liquidity;
    }
    /**
     * Get all liquidity information for a token (for debugging/monitoring)
     */
    async getAllLiquidity(tokenAddress) {
        const providers = await this.discoverProviders(tokenAddress);
        const liquidityPromises = providers.map(async (provider) => ({
            provider,
            liquidity: await this.getLiquidity(tokenAddress, provider)
        }));
        return await Promise.all(liquidityPromises);
    }
    /**
     * Clear cache for a specific token (useful for testing)
     */
    clearCache(tokenAddress) {
        if (tokenAddress) {
            this.liquidityCache.delete(tokenAddress);
            this.lastCacheUpdate.delete(tokenAddress);
            this.routingTable.delete(tokenAddress);
        }
        else {
            this.liquidityCache.clear();
            this.lastCacheUpdate.clear();
            this.routingTable.clear();
        }
    }
    /**
     * Get cache statistics (for monitoring)
     */
    getCacheStats() {
        const stats = {
            tokensCached: this.routingTable.size,
            providersPerToken: {},
            cacheAges: {}
        };
        for (const [token, providers] of this.routingTable) {
            stats.providersPerToken[token] = providers.length;
            const lastUpdate = this.lastCacheUpdate.get(token) || 0;
            stats.cacheAges[token] = Date.now() - lastUpdate;
        }
        return stats;
    }
    /**
     * Preload routing data for common tokens (optimization)
     */
    async preloadTokens(tokenAddresses) {
        const promises = tokenAddresses.map(async (tokenAddress) => {
            try {
                await this.discoverProviders(tokenAddress);
                // Preload liquidity data
                const providers = this.routingTable.get(tokenAddress) || [];
                await Promise.all(providers.map(provider => this.getLiquidity(tokenAddress, provider)));
            }
            catch (error) {
                console.warn(`Failed to preload token ${tokenAddress}:`, error);
            }
        });
        await Promise.all(promises);
        console.log(`Preloaded routing data for ${tokenAddresses.length} tokens`);
    }
}
exports.TokenRouter = TokenRouter;
//# sourceMappingURL=TokenRouter.js.map