"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MockBlockchainDataService = void 0;
/**
 * Mock blockchain data service for testing and development
 * In production, this would connect to your actual data service
 */
class MockBlockchainDataService {
    mockPools = new Map();
    constructor() {
        this.initializeMockData();
    }
    async getRecentBlockhash() {
        // Return a mock blockhash
        return 'EkSnNWid2cvwEVnVx9aBqawnmiCNiDgp3gUdkDPTKN1N';
    }
    async getRaydiumPools(tokenAddress) {
        const key = `raydium:${tokenAddress}`;
        return this.mockPools.get(key) || [];
    }
    async getPumpPools(tokenAddress) {
        const key = `pump:${tokenAddress}`;
        return this.mockPools.get(key) || [];
    }
    async getOrcaPools(tokenAddress) {
        const key = `orca:${tokenAddress}`;
        return this.mockPools.get(key) || [];
    }
    async simulateTransaction(transaction) {
        // Mock simulation - randomly succeed or fail for testing
        const success = Math.random() > 0.1; // 90% success rate
        if (success) {
            return {
                success: true,
                logs: ['Program log: Instruction: Swap', 'Program log: Swap successful']
            };
        }
        else {
            return {
                success: false,
                error: 'Simulation failed: Insufficient funds',
                logs: ['Program log: Instruction: Swap', 'Program log: Error: Insufficient funds']
            };
        }
    }
    /**
     * Initialize mock pool data for testing
     */
    initializeMockData() {
        // Mock SOL pools
        const solAddress = 'So11111111111111111111111111111111111111112';
        // Raydium SOL pools
        this.mockPools.set(`raydium:${solAddress}`, [
            {
                id: 'raydium-sol-usdc',
                provider: 'raydium',
                tokenA: solAddress,
                tokenB: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', // USDC
                liquidity: BigInt('50000000000000'), // 50M SOL equivalent
                reserves: {
                    tokenA: BigInt('25000000000000'), // 25M SOL
                    tokenB: BigInt('5000000000000000') // 5B USDC (assuming 1 SOL = 200 USDC)
                },
                fee: 0.0025,
                // Raydium-specific data
                ammId: '58oQChx4yWmvKdwLLZzBi4ChoCc2fqCUWBkwMihLYQo2',
                ammAuthority: '5Q544fKrFoe6tsEbD7S8EmxGTJYAKtTVhAW5Q5pge4j1',
                ammOpenOrders: 'HRk9CMrpq7Jn9sh7mzxE8CChHG2dGZjkRE4WbKS5gDiB',
                ammTargetOrders: 'CZza3Ej4Mc58MnxWA385itCC9jCo3L1D7zc3LKy1bZMR',
                poolCoinTokenAccount: '6VK1ksrmYGMBWUUZfygGF8tHRGpNxQEWv8pfvzQTdgfA',
                poolPcTokenAccount: '6w4QVkZk8ic9nxyH9VWWzjUK3wmEsTZJgfKsNcgzMqxr'
            }
        ]);
        // Pump SOL pools  
        this.mockPools.set(`pump:${solAddress}`, [
            {
                id: 'pump-sol-bonk',
                provider: 'pump',
                tokenA: solAddress,
                tokenB: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263', // BONK
                liquidity: BigInt('30000000000000'), // 30M SOL equivalent
                reserves: {
                    tokenA: BigInt('15000000000000'), // 15M SOL
                    tokenB: BigInt('3000000000000000000') // 3T BONK
                },
                fee: 0.003,
                // Pump-specific data
                mint: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263',
                bondingCurve: '4wTV1YmiEkRvAtNtsSGPtUrqRYQMe5SKy2uB4Jjaxnjf',
                associatedBondingCurve: 'CEhMCmFVs2XSGJVdPDrHgo5iEp8VyoNsf7XT4G1f5uLo'
            }
        ]);
        // Orca SOL pools
        this.mockPools.set(`orca:${solAddress}`, [
            {
                id: 'orca-sol-usdt',
                provider: 'orca',
                tokenA: solAddress,
                tokenB: 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB', // USDT
                liquidity: BigInt('20000000000000'), // 20M SOL equivalent
                reserves: {
                    tokenA: BigInt('10000000000000'), // 10M SOL
                    tokenB: BigInt('2000000000000000') // 2B USDT
                },
                fee: 0.003,
                // Orca-specific data
                whirlpool: '7qbRF6YsyGuLUVs6Y1q64bdVrfe4ZcUUz1JRdoVNUJnm',
                tokenVaultA: '5uogfMJHDu2KJTNDgu1EidaXJd4qPo3YCdEnVRt7Jhfc',
                tokenVaultB: '6EPMZe9YrHfVqNjXGZRpCqWLBbwccxYJ4jy8pEh4uQe3',
                tickArray0: '4vSRZeqmjGNKm44VuR3qZMrZZZk8SrRdPQ4EHkd6UcV3',
                tickArray1: '6JZq5r3nFmBmNy7nkc4pXkHvQvVgKxVKC6HfGjhwt9mr',
                tickArray2: '8K6q4vKG7sNrBJdVT1x9nNz4ZyKHGdQPw3Uv6VkPrm9Q',
                oracle: '9DjaxRsqnLzM9B9FMnwMhzKJPCmX9KWMpKX5r9p7RkJv'
            }
        ]);
        console.log('Mock blockchain data initialized');
    }
    /**
     * Add mock pool for testing
     */
    addMockPool(provider, tokenAddress, pool) {
        const key = `${provider}:${tokenAddress}`;
        const pools = this.mockPools.get(key) || [];
        pools.push(pool);
        this.mockPools.set(key, pools);
    }
    /**
     * Clear all mock data
     */
    clearMockData() {
        this.mockPools.clear();
    }
}
exports.MockBlockchainDataService = MockBlockchainDataService;
//# sourceMappingURL=MockBlockchainDataService.js.map