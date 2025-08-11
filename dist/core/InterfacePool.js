"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.InterfacePool = void 0;
/**
 * High-performance interface pool with O(1) health checking using bit masks
 * Part of Architecture 2: Concurrent Interface Manager
 */
class InterfacePool {
    interfaces;
    healthMask = 0; // Bit mask for O(1) health checking
    interfaceNameMap = new Map();
    constructor(interfaces) {
        this.interfaces = interfaces;
        // Initially all interfaces are healthy
        this.healthMask = (1 << interfaces.length) - 1;
        // Create name to index mapping for fast lookups
        interfaces.forEach((iface, index) => {
            this.interfaceNameMap.set(iface.name, index);
        });
    }
    /**
     * Get all currently healthy interfaces
     * O(n) where n is number of interfaces (typically 2-4)
     */
    getHealthyInterfaces() {
        const healthy = [];
        for (let i = 0; i < this.interfaces.length; i++) {
            if (this.healthMask & (1 << i)) {
                healthy.push(this.interfaces[i]);
            }
        }
        return healthy;
    }
    /**
     * Mark interface as unhealthy - O(1) operation
     * Auto-recovery after 30 seconds
     */
    markUnhealthy(interfaceName) {
        const index = this.interfaceNameMap.get(interfaceName);
        if (index !== undefined) {
            this.healthMask &= ~(1 << index); // Clear bit
            // Auto-recover after 30 seconds
            setTimeout(() => {
                this.healthMask |= (1 << index); // Set bit
            }, 30000);
        }
    }
    /**
     * Mark interface as healthy - O(1) operation
     */
    markHealthy(interfaceName) {
        const index = this.interfaceNameMap.get(interfaceName);
        if (index !== undefined) {
            this.healthMask |= (1 << index); // Set bit
        }
    }
    /**
     * Check if interface is healthy - O(1) operation
     */
    isHealthy(interfaceName) {
        const index = this.interfaceNameMap.get(interfaceName);
        if (index === undefined)
            return false;
        return (this.healthMask & (1 << index)) !== 0;
    }
    /**
     * Get health status of all interfaces
     */
    getHealthStatus() {
        const status = {};
        this.interfaces.forEach((iface, index) => {
            status[iface.name] = (this.healthMask & (1 << index)) !== 0;
        });
        return status;
    }
    /**
     * Get total number of healthy interfaces
     */
    getHealthyCount() {
        let count = 0;
        let mask = this.healthMask;
        // Count set bits
        while (mask) {
            count += mask & 1;
            mask >>= 1;
        }
        return count;
    }
    /**
     * Get all interfaces (including unhealthy ones)
     */
    getAllInterfaces() {
        return [...this.interfaces];
    }
}
exports.InterfacePool = InterfacePool;
//# sourceMappingURL=InterfacePool.js.map