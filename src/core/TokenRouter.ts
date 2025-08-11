import { ITokenRouter, IPoolService } from '../interfaces';
import { InsufficientLiquidityError } from '../types';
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
export class TokenRouter implements ITokenRouter {
  private routingTable: Map<string, string[]> = new Map(); // token → providers
  private liquidityCache: Map<string, Map<string, bigint>> = new Map(); // token → provider → liquidity
  private lastCacheUpdate: Map<string, number> = new Map(); // token → timestamp
  
  private readonly CACHE_TTL = 5000; // 5 seconds

  constructor(
    private providerManagers: Map<string, ConcurrentProviderManager>,
    private poolService: IPoolService
  ) {}

  /**
   * Route token to best provider based on liquidity
   * Returns provider name with highest liquidity
   */
  async route(tokenAddress: string, amount: bigint): Promise<string> {
    // Get providers for this token
    let providers = this.routingTable.get(tokenAddress);
    
    if (!providers) {
      // Discover providers in parallel (only on first request)
      providers = await this.discoverProviders(tokenAddress);
      this.routingTable.set(tokenAddress, providers);
    }

    if (providers.length === 0) {
      throw new InsufficientLiquidityError(tokenAddress, amount);
    }

    // Get liquidity for each provider in parallel
    const liquidityPromises = providers.map(async provider => ({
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
      
      throw new InsufficientLiquidityError(tokenAddress, amount);
    }
    
    return sorted[0].provider;
  }

  /**
   * Discover which providers have pools for this token
   * Called only once per token for maximum performance
   */
  async discoverProviders(tokenAddress: string): Promise<string[]> {
    const providers = Array.from(this.providerManagers.keys());
    
    // Check which providers have pools for this token in parallel
    const checks = await Promise.all(
      providers.map(async provider => ({
        provider,
        hasPool: await this.providerManagers.get(provider)!.hasPool(tokenAddress)
      }))
    );
    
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
  async getLiquidity(tokenAddress: string, provider: string): Promise<bigint> {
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
    
    let liquidity: bigint;
    try {
      liquidity = await manager.getPoolLiquidity(tokenAddress);
    } catch (error) {
      console.warn(`Failed to get liquidity for ${provider}:${tokenAddress}:`, error);
      liquidity = 0n;
    }
    
    // Update cache
    if (!this.liquidityCache.has(tokenAddress)) {
      this.liquidityCache.set(tokenAddress, new Map());
    }
    this.liquidityCache.get(tokenAddress)!.set(provider, liquidity);
    this.lastCacheUpdate.set(tokenAddress, Date.now());
    
    return liquidity;
  }

  /**
   * Get all liquidity information for a token (for debugging/monitoring)
   */
  async getAllLiquidity(tokenAddress: string): Promise<LiquidityInfo[]> {
    const providers = await this.discoverProviders(tokenAddress);
    
    const liquidityPromises = providers.map(async provider => ({
      provider,
      liquidity: await this.getLiquidity(tokenAddress, provider)
    }));
    
    return await Promise.all(liquidityPromises);
  }

  /**
   * Clear cache for a specific token (useful for testing)
   */
  clearCache(tokenAddress?: string): void {
    if (tokenAddress) {
      this.liquidityCache.delete(tokenAddress);
      this.lastCacheUpdate.delete(tokenAddress);
      this.routingTable.delete(tokenAddress);
    } else {
      this.liquidityCache.clear();
      this.lastCacheUpdate.clear();
      this.routingTable.clear();
    }
  }

  /**
   * Get cache statistics (for monitoring)
   */
  getCacheStats(): {
    tokensCached: number;
    providersPerToken: Record<string, number>;
    cacheAges: Record<string, number>;
  } {
    const stats = {
      tokensCached: this.routingTable.size,
      providersPerToken: {} as Record<string, number>,
      cacheAges: {} as Record<string, number>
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
  async preloadTokens(tokenAddresses: string[]): Promise<void> {
    const promises = tokenAddresses.map(async tokenAddress => {
      try {
        await this.discoverProviders(tokenAddress);
        
        // Preload liquidity data
        const providers = this.routingTable.get(tokenAddress) || [];
        await Promise.all(
          providers.map(provider => this.getLiquidity(tokenAddress, provider))
        );
      } catch (error) {
        console.warn(`Failed to preload token ${tokenAddress}:`, error);
      }
    });
    
    await Promise.all(promises);
    console.log(`Preloaded routing data for ${tokenAddresses.length} tokens`);
  }
}