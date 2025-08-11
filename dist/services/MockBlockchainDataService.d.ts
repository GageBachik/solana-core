import { IBlockchainDataService } from '../interfaces';
import { PoolInfo, SimulationResult } from '../types';
import { VersionedTransaction } from '@solana/web3.js';
/**
 * Mock blockchain data service for testing and development
 * In production, this would connect to your actual data service
 */
export declare class MockBlockchainDataService implements IBlockchainDataService {
    private mockPools;
    constructor();
    getRecentBlockhash(): Promise<string>;
    getRaydiumPools(tokenAddress: string): Promise<PoolInfo[]>;
    getPumpPools(tokenAddress: string): Promise<PoolInfo[]>;
    getOrcaPools(tokenAddress: string): Promise<PoolInfo[]>;
    simulateTransaction(transaction: VersionedTransaction): Promise<SimulationResult>;
    /**
     * Initialize mock pool data for testing
     */
    private initializeMockData;
    /**
     * Add mock pool for testing
     */
    addMockPool(provider: string, tokenAddress: string, pool: PoolInfo): void;
    /**
     * Clear all mock data
     */
    clearMockData(): void;
}
//# sourceMappingURL=MockBlockchainDataService.d.ts.map