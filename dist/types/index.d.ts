import { VersionedTransaction } from '@solana/web3.js';
export interface SwapRequest {
    tokenAddress: string;
    amount: bigint;
    slippage: number;
    userAddress: string;
    priorityFee?: number;
}
export interface SwapResult {
    transaction: VersionedTransaction;
    provider: string;
    latency: number;
    estimatedOutput: bigint;
    priceImpact?: number;
    fee?: bigint;
}
export interface TransactionParams {
    tokenAddress: string;
    amount: bigint;
    slippage: number;
    userAddress: string;
    poolData: PoolInfo;
    recentBlockhash: string;
    priorityFee?: number;
    minimumAmountOut?: bigint;
}
export interface PoolInfo {
    id: string;
    provider: string;
    tokenA: string;
    tokenB: string;
    liquidity: bigint;
    reserves?: {
        tokenA: bigint;
        tokenB: bigint;
    };
    fee?: number;
    [key: string]: any;
}
export interface SimulationResult {
    success: boolean;
    error?: string;
    logs?: string[];
}
export interface ProviderHealth {
    name: string;
    healthy: boolean;
    interfaces: InterfaceHealth[];
    lastSuccess?: Date;
    successRate: number;
    avgLatency: number;
}
export interface InterfaceHealth {
    name: string;
    healthy: boolean;
    successCount: number;
    failureCount: number;
    lastSuccess?: Date;
    avgLatency: number;
}
export declare class TransactionCreationError extends Error {
    readonly provider?: string | undefined;
    readonly latency?: number | undefined;
    readonly request?: SwapRequest | undefined;
    constructor(message: string, provider?: string | undefined, latency?: number | undefined, request?: SwapRequest | undefined);
}
export declare class NoHealthyInterfacesError extends Error {
    constructor(provider: string);
}
export declare class AllInterfacesFailedError extends Error {
    constructor(provider: string);
}
export declare class InsufficientLiquidityError extends Error {
    constructor(tokenAddress: string, amount: bigint);
}
//# sourceMappingURL=index.d.ts.map