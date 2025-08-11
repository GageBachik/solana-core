"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MockSimulationService = void 0;
/**
 * Mock simulation service for testing
 * In production, this would use actual Solana RPC simulation
 */
class MockSimulationService {
    dataService;
    successRate = 0.9; // 90% success rate by default
    constructor(dataService) {
        this.dataService = dataService;
    }
    async simulate(transaction) {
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
        }
        else {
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
    setSuccessRate(rate) {
        this.successRate = Math.max(0, Math.min(1, rate));
    }
    /**
     * Get current success rate
     */
    getSuccessRate() {
        return this.successRate;
    }
}
exports.MockSimulationService = MockSimulationService;
//# sourceMappingURL=MockSimulationService.js.map