import { ISimulationService, IBlockchainDataService } from '../interfaces';
import { SimulationResult } from '../types';
import { VersionedTransaction } from '@solana/web3.js';

/**
 * Mock simulation service for testing
 * In production, this would use actual Solana RPC simulation
 */
export class MockSimulationService implements ISimulationService {
  private successRate: number = 0.9; // 90% success rate by default

  constructor(private dataService: IBlockchainDataService) {}

  async simulate(transaction: VersionedTransaction): Promise<SimulationResult> {
    // Add small delay to simulate network latency
    await new Promise(resolve => setTimeout(resolve, Math.random() * 20 + 10)); // 10-30ms
    
    // Use the data service simulation or our own logic
    if (this.dataService.simulateTransaction) {
      return await this.dataService.simulateTransaction(transaction);
    }
    
    // Fallback simulation logic
    const success = Math.random() < this.successRate;
    
    if (success) {
      return {
        success: true,
        logs: [
          'Program log: Instruction: Swap',
          'Program log: Swapping 1000000000 lamports for tokens',
          'Program log: Swap completed successfully',
          'Program log: Output: 950000000 tokens'
        ]
      };
    } else {
      const errorTypes = [
        'Insufficient funds',
        'Slippage exceeded',
        'Pool not found',
        'Invalid instruction',
        'Account not found'
      ];
      
      const error = errorTypes[Math.floor(Math.random() * errorTypes.length)];
      
      return {
        success: false,
        error: `Simulation failed: ${error}`,
        logs: [
          'Program log: Instruction: Swap',
          `Program log: Error: ${error}`,
          'Program log: Transaction failed'
        ]
      };
    }
  }

  /**
   * Set success rate for testing (0.0 to 1.0)
   */
  setSuccessRate(rate: number): void {
    this.successRate = Math.max(0, Math.min(1, rate));
  }

  /**
   * Get current success rate
   */
  getSuccessRate(): number {
    return this.successRate;
  }
}