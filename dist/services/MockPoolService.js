"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MockPoolService = void 0;
/**
 * Mock pool service that aggregates data from blockchain data service
 * In production, this would implement caching and optimization
 */
class MockPoolService {
    dataService;
    constructor(dataService) {
        this.dataService = dataService;
    }
    async getPool(provider, tokenAddress) {
        let pools = [];
        switch (provider) {
            case 'raydium':
                pools = await this.dataService.getRaydiumPools(tokenAddress);
                break;
            case 'pump':
                pools = await this.dataService.getPumpPools(tokenAddress);
                break;
            case 'orca':
                pools = await this.dataService.getOrcaPools(tokenAddress);
                break;
            default:
                return null;
        }
        if (pools.length === 0) {
            return null;
        }
        // Return pool with highest liquidity
        return pools.reduce((max, pool) => pool.liquidity > max.liquidity ? pool : max);
    }
    async hasPool(provider, tokenAddress) {
        const pool = await this.getPool(provider, tokenAddress);
        return pool !== null;
    }
    async getPoolLiquidity(provider, tokenAddress) {
        const pool = await this.getPool(provider, tokenAddress);
        return pool?.liquidity || 0n;
    }
}
exports.MockPoolService = MockPoolService;
//# sourceMappingURL=MockPoolService.js.map