import { ISimulationService, IBlockchainDataService } from '../interfaces';
import { SimulationResult } from '../types';
import { VersionedTransaction } from '@solana/web3.js';
/**
 * Mock simulation service for testing
 * In production, this would use actual Solana RPC simulation
 */
export declare class MockSimulationService implements ISimulationService {
    private dataService;
    private successRate;
    constructor(dataService: IBlockchainDataService);
    simulate(transaction: VersionedTransaction): Promise<SimulationResult>;
    /**
     * Set success rate for testing (0.0 to 1.0)
     */
    setSuccessRate(rate: number): void;
    /**
     * Get current success rate
     */
    getSuccessRate(): number;
}
//# sourceMappingURL=MockSimulationService.d.ts.map