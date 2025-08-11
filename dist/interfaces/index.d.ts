import { VersionedTransaction } from '@solana/web3.js';
import { TransactionParams, PoolInfo, SimulationResult, SwapRequest, SwapResult, ProviderHealth, InterfaceHealth } from '../types';
export interface ITransactionInterface {
    name: string;
    buildTransaction(params: TransactionParams): Promise<VersionedTransaction>;
}
export interface IPoolService {
    getPool(provider: string, tokenAddress: string): Promise<PoolInfo | null>;
    hasPool(provider: string, tokenAddress: string): Promise<boolean>;
    getPoolLiquidity(provider: string, tokenAddress: string): Promise<bigint>;
}
export interface ISimulationService {
    simulate(transaction: VersionedTransaction): Promise<SimulationResult>;
}
export interface IBlockchainDataService {
    getRecentBlockhash(): Promise<string>;
    getRaydiumPools(tokenAddress: string): Promise<PoolInfo[]>;
    getPumpPools(tokenAddress: string): Promise<PoolInfo[]>;
    getOrcaPools(tokenAddress: string): Promise<PoolInfo[]>;
    simulateTransaction(transaction: VersionedTransaction): Promise<SimulationResult>;
}
export interface IProviderManager {
    name: string;
    hasPool(tokenAddress: string): Promise<boolean>;
    getPoolLiquidity(tokenAddress: string): Promise<bigint>;
    createTransaction(params: TransactionParams): Promise<VersionedTransaction>;
    getHealth(): ProviderHealth;
    getInterfaceHealth(): InterfaceHealth[];
}
export interface ITokenRouter {
    route(tokenAddress: string, amount: bigint): Promise<string>;
    discoverProviders(tokenAddress: string): Promise<string[]>;
    getLiquidity(tokenAddress: string, provider: string): Promise<bigint>;
}
export interface ITransactionService {
    createSwapTransaction(request: SwapRequest): Promise<SwapResult>;
    getProviderHealth(): Record<string, ProviderHealth>;
}
export interface IPerformanceTracker {
    recordSuccess(provider: string, latency: number): void;
    recordFailure(provider: string, error: Error): void;
    recordHealth(provider: string, healthScore: number): void;
    getMetrics(provider: string): {
        successRate: number;
        avgLatency: number;
        recentSuccesses: number;
        totalRequests: number;
    };
}
//# sourceMappingURL=index.d.ts.map