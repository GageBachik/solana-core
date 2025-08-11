# Quick Start Example - Layered Service Architecture

This example shows how to implement the Layered Service Architecture with real Solana integration.

## Project Structure
```
src/
├── domain/
│   ├── interfaces/
│   │   ├── ISwapService.ts
│   │   ├── IProviderAdapter.ts
│   │   └── IRoutingEngine.ts
│   └── models/
│       ├── SwapRequest.ts
│       └── SwapResult.ts
├── application/
│   ├── services/
│   │   └── SwapService.ts
│   └── routing/
│       └── SmartRoutingEngine.ts
├── infrastructure/
│   ├── providers/
│   │   ├── RaydiumAdapter.ts
│   │   ├── PumpAdapter.ts
│   │   └── BaseAdapter.ts
│   ├── monitoring/
│   │   └── MetricsCollector.ts
│   └── registry/
│       └── ProviderRegistry.ts
└── api/
    └── index.ts
```

## Core Implementation

### 1. Domain Models & Interfaces
```typescript
// src/domain/models/SwapRequest.ts
export interface SwapRequest {
  tokenAddress: string;
  amount: bigint;
  slippage: number;
  userAddress: string;
  priorityFee?: number;
}

// src/domain/models/SwapResult.ts
import { VersionedTransaction } from '@solana/web3.js';

export interface SwapResult {
  transaction: VersionedTransaction;
  provider: string;
  estimatedOutput: bigint;
  priceImpact: number;
  fee: bigint;
}

// src/domain/interfaces/IBlockchainDataService.ts
export interface IBlockchainDataService {
  getRecentBlockhash(): Promise<string>;
  getPoolInfo(provider: string, tokenAddress: string): Promise<any>;
  simulateTransaction(transaction: VersionedTransaction): Promise<{
    success: boolean;
    error?: string;
    logs?: string[];
  }>;
}
```

### 2. Base Provider Adapter
```typescript
// src/infrastructure/providers/BaseAdapter.ts
import { TransactionInstruction, VersionedTransaction } from '@solana/web3.js';
import { SwapRequest, SwapResult } from '../../domain/models';

export abstract class BaseAdapter {
  protected lastSuccessfulTx: Date | null = null;
  protected recentFailures: number = 0;
  
  constructor(
    public readonly name: string,
    protected readonly dataService: IBlockchainDataService
  ) {}
  
  async isHealthy(): Promise<boolean> {
    // Health is based on recent transaction creation success
    // If we've had more than 5 failures in a row, mark as unhealthy
    return this.recentFailures < 5;
  }
  
  async createSwapTransaction(request: SwapRequest): Promise<SwapResult> {
    try {
      const result = await this.buildSwapTransaction(request);
      
      // Simulate transaction to test if it would succeed
      const simulationResult = await this.dataService.simulateTransaction(result.transaction);
      
      if (!simulationResult.success) {
        throw new Error(`Transaction simulation failed: ${simulationResult.error}`);
      }
      
      // Reset failure count on success
      this.recentFailures = 0;
      this.lastSuccessfulTx = new Date();
      
      return result;
    } catch (error) {
      this.recentFailures++;
      throw error;
    }
  }
  
  protected abstract buildSwapTransaction(request: SwapRequest): Promise<SwapResult>;
  protected abstract getSwapInstructions(request: SwapRequest): Promise<TransactionInstruction[]>;
}
```

### 3. Raydium Adapter Example
```typescript
// src/infrastructure/providers/RaydiumAdapter.ts
import { PublicKey, TransactionInstruction, ComputeBudgetProgram, TransactionMessage } from '@solana/web3.js';
import { BaseAdapter } from './BaseAdapter';

export class RaydiumAdapter extends BaseAdapter {
  private static readonly PROGRAM_ID = new PublicKey('675kPX9MHTjS2zt1qfr1NYHuzeLXfQM9H24wFSUt1Mp8');
  
  constructor(dataService: IBlockchainDataService) {
    super('raydium', dataService);
  }
  
  protected async buildSwapTransaction(request: SwapRequest): Promise<SwapResult> {
    // Get pool info from your data service
    const poolInfo = await this.dataService.getPoolInfo('raydium', request.tokenAddress);
    if (!poolInfo) {
      throw new Error('No pool found for token');
    }
    
    // Calculate amounts
    const { outputAmount, priceImpact } = this.calculateSwap(
      poolInfo,
      request.amount,
      request.slippage
    );
    
    // Build instructions
    const instructions = await this.getSwapInstructions(request);
    
    // Add priority fee if requested
    if (request.priorityFee) {
      instructions.unshift(
        ComputeBudgetProgram.setComputeUnitPrice({
          microLamports: request.priorityFee
        })
      );
    }
    
    // Get blockhash from your data service
    const blockhash = await this.dataService.getRecentBlockhash();
    
    // Create transaction
    const messageV0 = new TransactionMessage({
      payerKey: new PublicKey(request.userAddress),
      recentBlockhash: blockhash,
      instructions
    }).compileToV0Message();
    
    const transaction = new VersionedTransaction(messageV0);
    
    return {
      transaction,
      provider: this.name,
      estimatedOutput: outputAmount,
      priceImpact,
      fee: BigInt(5000) // 0.005 SOL
    };
  }
  
  protected async getSwapInstructions(request: SwapRequest): Promise<TransactionInstruction[]> {
    // Simplified - in reality, this would build actual Raydium swap instructions
    return [
      new TransactionInstruction({
        programId: RaydiumAdapter.PROGRAM_ID,
        keys: [
          // ... account keys
        ],
        data: Buffer.from([
          // ... instruction data
        ])
      })
    ];
  }
  
  private calculateSwap(
    pool: any,
    amountIn: bigint,
    slippage: number
  ): { outputAmount: bigint; priceImpact: number } {
    // Simplified constant product formula
    const k = pool.reserves.base * pool.reserves.quote;
    const newBaseReserve = pool.reserves.base + amountIn;
    const newQuoteReserve = k / newBaseReserve;
    const outputAmount = pool.reserves.quote - newQuoteReserve;
    
    // Apply slippage
    const minOutput = outputAmount * BigInt(100 - slippage) / BigInt(100);
    
    // Calculate price impact
    const priceImpact = Number(outputAmount) / Number(pool.reserves.quote) * 100;
    
    return { outputAmount: minOutput, priceImpact };
  }
}
```

### 4. Smart Routing Engine
```typescript
// src/application/routing/SmartRoutingEngine.ts
import { SwapRequest, SwapResult } from '../../domain/models';
import { BaseAdapter } from '../../infrastructure/providers/BaseAdapter';

interface RouteScore {
  provider: BaseAdapter;
  score: number;
  estimatedOutput?: bigint;
}

export class SmartRoutingEngine {
  constructor(
    private providers: BaseAdapter[],
    private performanceTracker: IPerformanceTracker
  ) {}
  
  async findBestRoute(request: SwapRequest): Promise<SwapResult> {
    // Get healthy providers
    const healthyProviders = await this.getHealthyProviders();
    
    if (healthyProviders.length === 0) {
      throw new Error('No healthy providers available');
    }
    
    // Score providers based on historical performance
    const scores = await this.scoreProviders(healthyProviders, request);
    
    // Try providers in order of score
    const errors: Error[] = [];
    
    for (const { provider } of scores) {
      try {
        const startTime = Date.now();
        const result = await provider.createSwapTransaction(request);
        
        // Record success
        this.performanceTracker.recordSuccess(
          provider.name,
          Date.now() - startTime
        );
        
        return result;
      } catch (error) {
        errors.push(error as Error);
        this.performanceTracker.recordFailure(provider.name);
        continue;
      }
    }
    
    throw new AggregateError(errors, 'All providers failed');
  }
  
  private async getHealthyProviders(): Promise<BaseAdapter[]> {
    const healthChecks = await Promise.all(
      this.providers.map(async p => ({
        provider: p,
        healthy: await p.isHealthy()
      }))
    );
    
    return healthChecks
      .filter(({ healthy }) => healthy)
      .map(({ provider }) => provider);
  }
  
  private async scoreProviders(
    providers: BaseAdapter[],
    request: SwapRequest
  ): Promise<RouteScore[]> {
    const scores = providers.map(provider => ({
      provider,
      score: this.calculateScore(provider, request)
    }));
    
    return scores.sort((a, b) => b.score - a.score);
  }
  
  private calculateScore(provider: BaseAdapter, request: SwapRequest): number {
    const metrics = this.performanceTracker.getMetrics(provider.name);
    
    // Weighted scoring
    const successRate = metrics.successRate * 0.4;
    const avgLatency = (1000 / metrics.avgLatency) * 0.3; // Inverse for lower = better
    const recentSuccess = metrics.recentSuccesses * 0.3;
    
    return successRate + avgLatency + recentSuccess;
  }
}
```

### 5. Main Service
```typescript
// src/application/services/SwapService.ts
import { SwapRequest, SwapResult } from '../../domain/models';
import { SmartRoutingEngine } from '../routing/SmartRoutingEngine';
import { CircuitBreaker } from '../../infrastructure/resilience/CircuitBreaker';

export class SwapService {
  private circuitBreaker: CircuitBreaker;
  
  constructor(
    private routingEngine: SmartRoutingEngine,
    private logger: ILogger
  ) {
    this.circuitBreaker = new CircuitBreaker({
      failureThreshold: 5,
      resetTimeout: 60000 // 1 minute
    });
  }
  
  async executeSwap(request: SwapRequest): Promise<SwapResult> {
    // Validate request
    this.validateRequest(request);
    
    try {
      // Execute with circuit breaker
      const result = await this.circuitBreaker.execute(async () => {
        return await this.routingEngine.findBestRoute(request);
      });
      
      this.logger.info('Swap executed successfully', {
        provider: result.provider,
        tokenAddress: request.tokenAddress,
        amount: request.amount.toString()
      });
      
      return result;
    } catch (error) {
      this.logger.error('Swap execution failed', {
        error: error.message,
        request
      });
      
      throw error;
    }
  }
  
  private validateRequest(request: SwapRequest): void {
    if (!request.tokenAddress || !PublicKey.isOnCurve(request.tokenAddress)) {
      throw new Error('Invalid token address');
    }
    
    if (request.amount <= 0n) {
      throw new Error('Amount must be positive');
    }
    
    if (request.slippage < 0 || request.slippage > 50) {
      throw new Error('Slippage must be between 0 and 50');
    }
  }
}
```

### 6. API Endpoint
```typescript
// src/api/index.ts
import express from 'express';
import { SwapService } from '../application/services/SwapService';
import { container } from '../infrastructure/container';

const app = express();
app.use(express.json());

const swapService = container.resolve<SwapService>('SwapService');

app.post('/api/v1/swap', async (req, res) => {
  try {
    const request = {
      tokenAddress: req.body.tokenAddress,
      amount: BigInt(req.body.amount),
      slippage: req.body.slippage,
      userAddress: req.body.userAddress,
      priorityFee: req.body.priorityFee
    };
    
    const result = await swapService.executeSwap(request);
    
    // Serialize transaction for response
    const serializedTx = Buffer.from(result.transaction.serialize()).toString('base64');
    
    res.json({
      success: true,
      data: {
        transaction: serializedTx,
        provider: result.provider,
        estimatedOutput: result.estimatedOutput.toString(),
        priceImpact: result.priceImpact,
        fee: result.fee.toString()
      }
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      error: error.message
    });
  }
});

// Health check endpoint
app.get('/health', async (req, res) => {
  const providers = container.resolve<BaseAdapter[]>('Providers');
  const health = await Promise.all(
    providers.map(async p => ({
      name: p.name,
      healthy: await p.isHealthy()
    }))
  );
  
  res.json({ providers: health });
});

app.listen(3000, () => {
  console.log('Transaction routing API running on port 3000');
});
```

### 7. Dependency Injection Setup
```typescript
// src/infrastructure/container.ts
import { Container } from 'inversify';
import { RaydiumAdapter } from './providers/RaydiumAdapter';
import { PumpAdapter } from './providers/PumpAdapter';
import { SmartRoutingEngine } from '../application/routing/SmartRoutingEngine';
import { SwapService } from '../application/services/SwapService';

const container = new Container();

// Register providers
container.bind<BaseAdapter>('Provider').to(RaydiumAdapter);
container.bind<BaseAdapter>('Provider').to(PumpAdapter);

// Register routing engine
container.bind<SmartRoutingEngine>('RoutingEngine').toDynamicValue((context) => {
  const providers = context.container.getAll<BaseAdapter>('Provider');
  const tracker = context.container.get<IPerformanceTracker>('PerformanceTracker');
  return new SmartRoutingEngine(providers, tracker);
});

// Register main service
container.bind<SwapService>('SwapService').to(SwapService);

export { container };
```

## Usage Example

```typescript
// Client code
const response = await fetch('http://localhost:3000/api/v1/swap', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    tokenAddress: 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA',
    amount: '1000000000', // 1 SOL in lamports
    slippage: 1, // 1%
    userAddress: 'YourWalletPublicKey',
    priorityFee: 10000 // Optional: 10k microlamports
  })
});

const result = await response.json();

if (result.success) {
  // Deserialize and sign transaction
  const transaction = VersionedTransaction.deserialize(
    Buffer.from(result.data.transaction, 'base64')
  );
  
  // Sign with wallet
  const signedTx = await wallet.signTransaction(transaction);
  
  // Send to network
  const signature = await connection.sendTransaction(signedTx);
}
```

## Next Steps

1. **Add More Providers**: Implement adapters for Pump, Meteor, BonkSwap
2. **Enhance Monitoring**: Add Prometheus metrics, distributed tracing
3. **Implement Caching**: Cache pool data, token info
4. **Add WebSocket Support**: Real-time price updates
5. **Deploy with Docker**: Containerize for easy deployment

This example provides a solid foundation that you can extend based on your specific needs.