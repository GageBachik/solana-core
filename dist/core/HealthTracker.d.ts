import { InterfaceHealth } from '../types';
/**
 * Lightweight health tracking with array-based storage for maximum performance
 * Part of Architecture 2: Concurrent Interface Manager
 */
export declare class HealthTracker {
    private successCounts;
    private failureCounts;
    private lastSuccess;
    private totalLatency;
    private interfaceNames;
    private interfaceNameMap;
    constructor(interfaces: string[]);
    /**
     * Record successful transaction - O(1) operation
     */
    recordSuccess(interfaceName: string, latency?: number): void;
    /**
     * Record failed transaction - O(1) operation
     */
    recordFailure(interfaceName: string): void;
    /**
     * Get success rate for interface (0.0 to 1.0)
     */
    getSuccessRate(interfaceName: string): number;
    /**
     * Get average latency for interface
     */
    getAverageLatency(interfaceName: string): number;
    /**
     * Check if interface should be considered healthy
     * Healthy if: success rate > 50% OR less than 3 consecutive failures
     */
    isHealthyInterface(interfaceName: string): boolean;
    /**
     * Get detailed health information for interface
     */
    getInterfaceHealth(interfaceName: string): InterfaceHealth;
    /**
     * Get health information for all interfaces
     */
    getAllInterfaceHealth(): InterfaceHealth[];
    /**
     * Reset statistics for interface (useful for testing)
     */
    resetInterface(interfaceName: string): void;
    /**
     * Get performance score for interface (0-100)
     * Higher score = better performance
     */
    getPerformanceScore(interfaceName: string): number;
}
//# sourceMappingURL=HealthTracker.d.ts.map