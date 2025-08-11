import { IPoolService, IBlockchainDataService } from '../interfaces';
import { PoolInfo } from '../types';
/**
 * Mock pool service that aggregates data from blockchain data service
 * In production, this would implement caching and optimization
 */
export declare class MockPoolService implements IPoolService {
    private dataService;
    constructor(dataService: IBlockchainDataService);
    getPool(provider: string, tokenAddress: string): Promise<PoolInfo | null>;
    hasPool(provider: string, tokenAddress: string): Promise<boolean>;
    getPoolLiquidity(provider: string, tokenAddress: string): Promise<bigint>;
}
//# sourceMappingURL=MockPoolService.d.ts.map