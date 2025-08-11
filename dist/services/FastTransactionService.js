"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.FastTransactionService = void 0;
const types_1 = require("../types");
const TokenRouter_1 = require("../core/TokenRouter");
/**
 * Fast Transaction Service - Main orchestrator for Architecture 2
 *
 * Features:
 * - Sub-35ms transaction creation
 * - Concurrent interface execution
 * - Token → Provider → Interface routing
 * - 3000-6000 req/sec throughput
 */
class FastTransactionService {
    poolService;
    simulationService;
    dataService;
    tokenRouter;
    providerManagers = new Map();
    constructor(poolService, simulationService, dataService) {
        this.poolService = poolService;
        this.simulationService = simulationService;
        this.dataService = dataService;
        // Initialize providers will be called after construction
        this.tokenRouter = new TokenRouter_1.TokenRouter(this.providerManagers, this.poolService);
    }
    /**
     * Add a provider manager to the service
     */
    addProvider(manager) {
        this.providerManagers.set(manager.name, manager);
        console.log(`Added provider: ${manager.name}`);
    }
    /**
     * Main transaction creation method
     * This implements the full Architecture 2 flow:
     * 1. Route token to best provider (sub-5ms)
     * 2. Get pool data for transaction building
     * 3. Use concurrent interface execution (sub-30ms)
     */
    async createSwapTransaction(request) {
        const startTime = performance.now();
        try {
            // Step 1: Route to best provider based on liquidity (sub-5ms)
            const providerName = await this.tokenRouter.route(request.tokenAddress, request.amount);
            console.log(`Routed token ${request.tokenAddress} to provider: ${providerName}`);
            // Step 2: Get provider manager
            const provider = this.providerManagers.get(providerName);
            if (!provider) {
                throw new Error(`Provider ${providerName} not found`);
            }
            // Step 3: Get pool data for transaction building
            const poolData = await provider.getPoolData(request.tokenAddress);
            if (!poolData) {
                throw new Error(`No pool data found for token ${request.tokenAddress} on ${providerName}`);
            }
            // Step 4: Get recent blockhash from data service
            const recentBlockhash = await this.dataService.getRecentBlockhash();
            // Step 5: Calculate minimum amount out based on slippage
            const minimumAmountOut = this.calculateMinimumAmountOut(request.amount, request.slippage, poolData);
            // Step 6: Build transaction with provider's concurrent interface execution (sub-30ms)
            const transaction = await provider.createTransaction({
                tokenAddress: request.tokenAddress,
                amount: request.amount,
                slippage: request.slippage,
                userAddress: request.userAddress,
                poolData,
                recentBlockhash,
                priorityFee: request.priorityFee,
                minimumAmountOut
            });
            const latency = performance.now() - startTime;
            console.log(`Transaction created in ${Math.round(latency)}ms using provider: ${providerName}`);
            // Step 7: Return result
            return {
                transaction,
                provider: providerName,
                latency: Math.round(latency),
                estimatedOutput: minimumAmountOut, // Conservative estimate
                priceImpact: this.calculatePriceImpact(request.amount, poolData),
                fee: this.calculateFee(request.amount, poolData)
            };
        }
        catch (error) {
            const latency = performance.now() - startTime;
            console.error(`Transaction creation failed in ${Math.round(latency)}ms:`, error);
            throw new types_1.TransactionCreationError(error instanceof Error ? error.message : 'Unknown error', undefined, Math.round(latency), request);
        }
    }
    /**
     * Get health status of all providers
     */
    getProviderHealth() {
        const health = {};
        for (const [name, manager] of this.providerManagers) {
            health[name] = manager.getHealth();
        }
        return health;
    }
    /**
     * Get performance metrics for monitoring
     */
    getPerformanceMetrics() {
        const metrics = {};
        for (const [name, manager] of this.providerManagers) {
            metrics[name] = manager.getPerformanceMetrics();
        }
        // Add router statistics
        metrics._router = this.tokenRouter.getCacheStats();
        return metrics;
    }
    /**
     * Preload common tokens for better performance
     */
    async preloadCommonTokens() {
        // Common Solana tokens
        const commonTokens = [
            'So11111111111111111111111111111111111111112', // SOL
            'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', // USDC
            'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB', // USDT
            '4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R', // RAY
            'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263', // BONK
            'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN' // JUP
        ];
        console.log('Preloading common tokens...');
        await this.tokenRouter.preloadTokens(commonTokens);
        console.log('Common tokens preloaded');
    }
    /**
     * Calculate minimum amount out based on slippage
     */
    calculateMinimumAmountOut(amountIn, slippage, poolData) {
        // Simple calculation - in reality this would use pool-specific math
        // This is a placeholder that should be implemented per provider
        if (!poolData.reserves) {
            // Conservative estimate: assume 1:1 ratio minus slippage
            return amountIn * BigInt(100 - slippage) / BigInt(100);
        }
        // Constant product formula: (x * y = k)
        const { tokenA: reserveIn, tokenB: reserveOut } = poolData.reserves;
        const amountInWithFee = amountIn * BigInt(997); // 0.3% fee
        const numerator = amountInWithFee * reserveOut;
        const denominator = reserveIn * BigInt(1000) + amountInWithFee;
        const amountOut = numerator / denominator;
        // Apply slippage tolerance
        return amountOut * BigInt(100 - slippage) / BigInt(100);
    }
    /**
     * Calculate price impact
     */
    calculatePriceImpact(amountIn, poolData) {
        if (!poolData.reserves) {
            return 0.1; // 0.1% default price impact
        }
        const { tokenA: reserveIn, tokenB: reserveOut } = poolData.reserves;
        const priceImpact = Number(amountIn) / Number(reserveIn) * 100;
        return Math.min(priceImpact, 50); // Cap at 50%
    }
    /**
     * Calculate transaction fee
     */
    calculateFee(amountIn, poolData) {
        // Default 0.3% trading fee
        const tradingFee = amountIn * BigInt(3) / BigInt(1000);
        // Add Solana network fee (5000 lamports = 0.000005 SOL)
        const networkFee = BigInt(5000);
        return tradingFee + networkFee;
    }
    /**
     * Get detailed provider information
     */
    getProviderInfo() {
        const info = {};
        for (const [name, manager] of this.providerManagers) {
            const health = manager.getHealth();
            info[name] = {
                name,
                healthy: health.healthy,
                interfaceCount: health.interfaces.length,
                healthyInterfaces: health.interfaces.filter(i => i.healthy).length,
                successRate: health.successRate,
                avgLatency: health.avgLatency,
                lastSuccess: health.lastSuccess
            };
        }
        return info;
    }
    /**
     * Clear all caches (useful for testing)
     */
    clearCaches() {
        this.tokenRouter.clearCache();
        console.log('All caches cleared');
    }
}
exports.FastTransactionService = FastTransactionService;
//# sourceMappingURL=FastTransactionService.js.map