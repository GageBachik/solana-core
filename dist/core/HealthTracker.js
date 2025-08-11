"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.HealthTracker = void 0;
/**
 * Lightweight health tracking with array-based storage for maximum performance
 * Part of Architecture 2: Concurrent Interface Manager
 */
class HealthTracker {
    successCounts;
    failureCounts;
    lastSuccess;
    totalLatency;
    interfaceNames;
    interfaceNameMap = new Map();
    constructor(interfaces) {
        const count = interfaces.length;
        this.successCounts = new Array(count).fill(0);
        this.failureCounts = new Array(count).fill(0);
        this.lastSuccess = new Array(count).fill(Date.now());
        this.totalLatency = new Array(count).fill(0);
        this.interfaceNames = [...interfaces];
        // Create name to index mapping for fast lookups
        interfaces.forEach((name, index) => {
            this.interfaceNameMap.set(name, index);
        });
    }
    /**
     * Record successful transaction - O(1) operation
     */
    recordSuccess(interfaceName, latency) {
        const index = this.interfaceNameMap.get(interfaceName);
        if (index === undefined)
            return;
        this.successCounts[index]++;
        this.lastSuccess[index] = Date.now();
        if (latency !== undefined) {
            this.totalLatency[index] += latency;
        }
        // Reset failure count on success (circuit breaker pattern)
        this.failureCounts[index] = 0;
    }
    /**
     * Record failed transaction - O(1) operation
     */
    recordFailure(interfaceName) {
        const index = this.interfaceNameMap.get(interfaceName);
        if (index === undefined)
            return;
        this.failureCounts[index]++;
    }
    /**
     * Get success rate for interface (0.0 to 1.0)
     */
    getSuccessRate(interfaceName) {
        const index = this.interfaceNameMap.get(interfaceName);
        if (index === undefined)
            return 0;
        const total = this.successCounts[index] + this.failureCounts[index];
        if (total === 0)
            return 1.0; // No data = assume healthy
        return this.successCounts[index] / total;
    }
    /**
     * Get average latency for interface
     */
    getAverageLatency(interfaceName) {
        const index = this.interfaceNameMap.get(interfaceName);
        if (index === undefined)
            return 0;
        const successCount = this.successCounts[index];
        if (successCount === 0)
            return 0;
        return this.totalLatency[index] / successCount;
    }
    /**
     * Check if interface should be considered healthy
     * Healthy if: success rate > 50% OR less than 3 consecutive failures
     */
    isHealthyInterface(interfaceName) {
        const index = this.interfaceNameMap.get(interfaceName);
        if (index === undefined)
            return false;
        // More than 3 consecutive failures = unhealthy
        if (this.failureCounts[index] > 3) {
            return false;
        }
        // Check success rate if we have enough data
        const total = this.successCounts[index] + this.failureCounts[index];
        if (total >= 10) {
            return this.getSuccessRate(interfaceName) > 0.5;
        }
        // Not enough data = assume healthy
        return true;
    }
    /**
     * Get detailed health information for interface
     */
    getInterfaceHealth(interfaceName) {
        const index = this.interfaceNameMap.get(interfaceName);
        if (index === undefined) {
            return {
                name: interfaceName,
                healthy: false,
                successCount: 0,
                failureCount: 0,
                avgLatency: 0
            };
        }
        return {
            name: interfaceName,
            healthy: this.isHealthyInterface(interfaceName),
            successCount: this.successCounts[index],
            failureCount: this.failureCounts[index],
            lastSuccess: this.lastSuccess[index] ? new Date(this.lastSuccess[index]) : undefined,
            avgLatency: this.getAverageLatency(interfaceName)
        };
    }
    /**
     * Get health information for all interfaces
     */
    getAllInterfaceHealth() {
        return this.interfaceNames.map(name => this.getInterfaceHealth(name));
    }
    /**
     * Reset statistics for interface (useful for testing)
     */
    resetInterface(interfaceName) {
        const index = this.interfaceNameMap.get(interfaceName);
        if (index === undefined)
            return;
        this.successCounts[index] = 0;
        this.failureCounts[index] = 0;
        this.lastSuccess[index] = Date.now();
        this.totalLatency[index] = 0;
    }
    /**
     * Get performance score for interface (0-100)
     * Higher score = better performance
     */
    getPerformanceScore(interfaceName) {
        const successRate = this.getSuccessRate(interfaceName);
        const avgLatency = this.getAverageLatency(interfaceName);
        // Base score from success rate (0-70 points)
        let score = successRate * 70;
        // Latency bonus (0-30 points, inverse relationship)
        // < 50ms = 30 points, 50-100ms = 20 points, 100-200ms = 10 points, >200ms = 0 points
        if (avgLatency < 50) {
            score += 30;
        }
        else if (avgLatency < 100) {
            score += 20;
        }
        else if (avgLatency < 200) {
            score += 10;
        }
        return Math.min(100, Math.max(0, score));
    }
}
exports.HealthTracker = HealthTracker;
//# sourceMappingURL=HealthTracker.js.map