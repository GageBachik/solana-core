import { ITransactionInterface } from '../interfaces';
/**
 * High-performance interface pool with O(1) health checking using bit masks
 * Part of Architecture 2: Concurrent Interface Manager
 */
export declare class InterfacePool {
    private interfaces;
    private healthMask;
    private interfaceNameMap;
    constructor(interfaces: ITransactionInterface[]);
    /**
     * Get all currently healthy interfaces
     * O(n) where n is number of interfaces (typically 2-4)
     */
    getHealthyInterfaces(): ITransactionInterface[];
    /**
     * Mark interface as unhealthy - O(1) operation
     * Auto-recovery after 30 seconds
     */
    markUnhealthy(interfaceName: string): void;
    /**
     * Mark interface as healthy - O(1) operation
     */
    markHealthy(interfaceName: string): void;
    /**
     * Check if interface is healthy - O(1) operation
     */
    isHealthy(interfaceName: string): boolean;
    /**
     * Get health status of all interfaces
     */
    getHealthStatus(): Record<string, boolean>;
    /**
     * Get total number of healthy interfaces
     */
    getHealthyCount(): number;
    /**
     * Get all interfaces (including unhealthy ones)
     */
    getAllInterfaces(): ITransactionInterface[];
}
//# sourceMappingURL=InterfacePool.d.ts.map