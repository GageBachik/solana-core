import { VersionedTransaction } from '@solana/web3.js';

// Core request/response types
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

// Transaction parameters for provider interfaces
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

// Pool information from data service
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
  // Provider-specific data
  [key: string]: any;
}

// Simulation result
export interface SimulationResult {
  success: boolean;
  error?: string;
  logs?: string[];
}

// Health tracking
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

// Error types
export class TransactionCreationError extends Error {
  constructor(
    message: string,
    public readonly provider?: string,
    public readonly latency?: number,
    public readonly request?: SwapRequest
  ) {
    super(message);
    this.name = 'TransactionCreationError';
  }
}

export class NoHealthyInterfacesError extends Error {
  constructor(provider: string) {
    super(`No healthy interfaces available for provider: ${provider}`);
    this.name = 'NoHealthyInterfacesError';
  }
}

export class AllInterfacesFailedError extends Error {
  constructor(provider: string) {
    super(`All interfaces failed for provider: ${provider}`);
    this.name = 'AllInterfacesFailedError';
  }
}

export class InsufficientLiquidityError extends Error {
  constructor(tokenAddress: string, amount: bigint) {
    super(`Insufficient liquidity for token ${tokenAddress}, amount: ${amount}`);
    this.name = 'InsufficientLiquidityError';
  }
}