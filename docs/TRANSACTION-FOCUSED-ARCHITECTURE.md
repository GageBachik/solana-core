# Transaction-Focused Architecture

Since you're handling blockchain data separately, here's a refined architecture focused purely on robust transaction creation.

## Core Design Principles

1. **No RPC Health Checks** - Provider health determined by transaction simulation success
2. **Interface Versioning** - Handle changing provider interfaces gracefully  
3. **Fast Failure Detection** - Quickly identify and bypass broken providers
4. **Transaction-Only Focus** - Pure transaction building, no blockchain queries

## Simplified Base Architecture

```typescript
// Core interfaces
interface ITransactionBuilder {
  name: string;
  buildTransaction(params: BuildParams): Promise<VersionedTransaction>;
}

interface BuildParams {
  tokenAddress: string;
  amount: bigint;
  slippage: number;
  userAddress: string;
  poolData: any; // From your data service
  recentBlockhash: string; // From your data service
}

// Base builder with version detection
abstract class BaseTransactionBuilder implements ITransactionBuilder {
  protected version: string = 'unknown';
  protected failureCount: number = 0;
  
  constructor(
    public readonly name: string,
    protected readonly simulationService: ISimulationService
  ) {}
  
  async buildTransaction(params: BuildParams): Promise<VersionedTransaction> {
    try {
      // Build transaction based on detected version
      const tx = await this.buildVersionedTransaction(params);
      
      // Test with simulation
      const simResult = await this.simulationService.simulate(tx);
      
      if (!simResult.success) {
        this.failureCount++;
        throw new TransactionBuildError(
          `Simulation failed: ${simResult.error}`,
          this.name,
          simResult.logs
        );
      }
      
      // Success - reset failure count
      this.failureCount = 0;
      return tx;
      
    } catch (error) {
      this.failureCount++;
      
      // If we've failed too many times, try detecting new version
      if (this.failureCount > 3) {
        await this.detectVersion(params);
      }
      
      throw error;
    }
  }
  
  protected abstract buildVersionedTransaction(params: BuildParams): Promise<VersionedTransaction>;
  protected abstract detectVersion(params: BuildParams): Promise<void>;
}
```

## Multi-Version Provider Implementation

```typescript
// Raydium with multiple version support
class RaydiumTransactionBuilder extends BaseTransactionBuilder {
  private builders: Map<string, IVersionBuilder> = new Map();
  
  constructor(simulationService: ISimulationService) {
    super('raydium', simulationService);
    
    // Register all known versions
    this.builders.set('v4', new RaydiumV4Builder());
    this.builders.set('v3', new RaydiumV3Builder());
    this.builders.set('legacy', new RaydiumLegacyBuilder());
  }
  
  protected async buildVersionedTransaction(params: BuildParams): Promise<VersionedTransaction> {
    // Try current version
    let builder = this.builders.get(this.version);
    
    if (!builder) {
      // No version set, try to detect
      await this.detectVersion(params);
      builder = this.builders.get(this.version);
    }
    
    if (!builder) {
      throw new Error(`No builder for version ${this.version}`);
    }
    
    try {
      return await builder.build(params);
    } catch (error) {
      // Version might have changed, try others
      return await this.tryFallbackVersions(params, error);
    }
  }
  
  protected async detectVersion(params: BuildParams): Promise<void> {
    // Try each version with a simple transaction
    for (const [version, builder] of this.builders) {
      try {
        const testTx = await builder.build(params);
        const simResult = await this.simulationService.simulate(testTx);
        
        if (simResult.success) {
          this.version = version;
          console.log(`Detected Raydium version: ${version}`);
          return;
        }
      } catch (error) {
        continue;
      }
    }
    
    throw new Error('Unable to detect working Raydium version');
  }
  
  private async tryFallbackVersions(
    params: BuildParams,
    originalError: Error
  ): Promise<VersionedTransaction> {
    for (const [version, builder] of this.builders) {
      if (version === this.version) continue; // Skip current version
      
      try {
        const tx = await builder.build(params);
        
        // Update version if this one works
        this.version = version;
        console.log(`Raydium version fallback to: ${version}`);
        
        return tx;
      } catch (error) {
        continue;
      }
    }
    
    throw originalError;
  }
}

// Version-specific builders
interface IVersionBuilder {
  build(params: BuildParams): Promise<VersionedTransaction>;
}

class RaydiumV4Builder implements IVersionBuilder {
  async build(params: BuildParams): Promise<VersionedTransaction> {
    const instructions: TransactionInstruction[] = [];
    
    // V4 specific instruction building
    instructions.push(
      new TransactionInstruction({
        programId: RAYDIUM_V4_PROGRAM,
        keys: this.buildV4Keys(params),
        data: this.buildV4Data(params)
      })
    );
    
    return this.createTransaction(instructions, params);
  }
  
  private buildV4Keys(params: BuildParams): AccountMeta[] {
    // V4 specific account layout
    return [
      { pubkey: new PublicKey(params.poolData.ammId), isSigner: false, isWritable: true },
      { pubkey: new PublicKey(params.poolData.ammAuthority), isSigner: false, isWritable: false },
      // ... more accounts
    ];
  }
  
  private buildV4Data(params: BuildParams): Buffer {
    // V4 instruction data encoding
    const layout = struct([
      u8('instruction'),
      u64('amountIn'),
      u64('minimumAmountOut')
    ]);
    
    return layout.encode({
      instruction: 9, // V4 swap instruction
      amountIn: params.amount,
      minimumAmountOut: this.calculateMinimumOut(params)
    });
  }
}
```

## Transaction Router with Simulation-Based Health

```typescript
class TransactionRouter {
  private builders: Map<string, ITransactionBuilder> = new Map();
  private healthScores: Map<string, number> = new Map();
  
  constructor(
    private simulationService: ISimulationService,
    private performanceTracker: IPerformanceTracker
  ) {}
  
  registerBuilder(builder: ITransactionBuilder) {
    this.builders.set(builder.name, builder);
    this.healthScores.set(builder.name, 100); // Start at 100% health
  }
  
  async createTransaction(request: TransactionRequest): Promise<TransactionResult> {
    const errors: Error[] = [];
    
    // Get builders sorted by health score
    const sortedBuilders = this.getSortedBuilders();
    
    for (const [name, builder] of sortedBuilders) {
      try {
        const startTime = Date.now();
        
        // Build transaction
        const transaction = await builder.buildTransaction({
          ...request,
          poolData: await this.getPoolData(name, request.tokenAddress),
          recentBlockhash: await this.getBlockhash()
        });
        
        // Record success
        const latency = Date.now() - startTime;
        this.updateHealth(name, true, latency);
        
        return {
          transaction,
          provider: name,
          estimatedOutput: this.calculateOutput(request),
          priceImpact: this.calculatePriceImpact(request)
        };
        
      } catch (error) {
        errors.push(error as Error);
        this.updateHealth(name, false);
        
        // Log detailed error for debugging
        console.error(`${name} failed:`, {
          error: error.message,
          logs: error.logs || []
        });
        
        continue;
      }
    }
    
    throw new AggregateError(errors, 'All providers failed to build transaction');
  }
  
  private getSortedBuilders(): Array<[string, ITransactionBuilder]> {
    return Array.from(this.builders.entries())
      .filter(([name]) => this.healthScores.get(name)! > 0)
      .sort(([a], [b]) => {
        const scoreA = this.healthScores.get(a)!;
        const scoreB = this.healthScores.get(b)!;
        return scoreB - scoreA;
      });
  }
  
  private updateHealth(provider: string, success: boolean, latency?: number) {
    const currentScore = this.healthScores.get(provider) || 100;
    
    if (success) {
      // Increase health score, max 100
      const increase = latency && latency < 100 ? 10 : 5;
      this.healthScores.set(provider, Math.min(100, currentScore + increase));
    } else {
      // Decrease health score, min 0
      this.healthScores.set(provider, Math.max(0, currentScore - 20));
    }
    
    // Track metrics
    this.performanceTracker.recordHealth(provider, this.healthScores.get(provider)!);
  }
}
```

## Error Classification for Transaction Failures

```typescript
enum TransactionErrorType {
  INSTRUCTION_ERROR = 'instruction_error',     // Wrong instruction format
  ACCOUNT_ERROR = 'account_error',            // Missing/wrong accounts
  VERSION_ERROR = 'version_error',            // Interface changed
  SIMULATION_ERROR = 'simulation_error',      // Would fail on chain
  SLIPPAGE_ERROR = 'slippage_error',         // Price moved too much
  UNKNOWN = 'unknown'
}

class TransactionErrorClassifier {
  classify(error: Error, logs?: string[]): TransactionErrorType {
    const message = error.message.toLowerCase();
    const logsText = logs?.join(' ').toLowerCase() || '';
    
    // Check simulation logs first
    if (logs && logs.length > 0) {
      if (logsText.includes('insufficient funds')) {
        return TransactionErrorType.SIMULATION_ERROR;
      }
      if (logsText.includes('unknown instruction') || 
          logsText.includes('invalid instruction')) {
        return TransactionErrorType.VERSION_ERROR;
      }
      if (logsText.includes('slippage')) {
        return TransactionErrorType.SLIPPAGE_ERROR;
      }
    }
    
    // Check error message
    if (message.includes('account') || message.includes('pubkey')) {
      return TransactionErrorType.ACCOUNT_ERROR;
    }
    if (message.includes('instruction') || message.includes('program')) {
      return TransactionErrorType.INSTRUCTION_ERROR;
    }
    
    return TransactionErrorType.UNKNOWN;
  }
  
  shouldRetryProvider(errorType: TransactionErrorType): boolean {
    switch (errorType) {
      case TransactionErrorType.VERSION_ERROR:
      case TransactionErrorType.INSTRUCTION_ERROR:
      case TransactionErrorType.ACCOUNT_ERROR:
        return false; // Provider is broken, don't retry
        
      case TransactionErrorType.SLIPPAGE_ERROR:
      case TransactionErrorType.SIMULATION_ERROR:
        return true; // Transient error, can retry
        
      default:
        return true;
    }
  }
}
```

## Minimal API Example

```typescript
// API that focuses only on transaction creation
class TransactionAPI {
  constructor(
    private router: TransactionRouter,
    private dataService: IBlockchainDataService
  ) {}
  
  async createSwapTransaction(request: {
    tokenAddress: string;
    amount: string;
    slippage: number;
    userAddress: string;
  }): Promise<{
    transaction: string; // base64 encoded
    provider: string;
    estimatedOutput: string;
  }> {
    // Create transaction
    const result = await this.router.createTransaction({
      tokenAddress: request.tokenAddress,
      amount: BigInt(request.amount),
      slippage: request.slippage,
      userAddress: request.userAddress
    });
    
    // Return serialized transaction
    return {
      transaction: Buffer.from(result.transaction.serialize()).toString('base64'),
      provider: result.provider,
      estimatedOutput: result.estimatedOutput.toString()
    };
  }
  
  // Health endpoint shows which providers are working
  async getHealth(): Promise<Record<string, number>> {
    return this.router.getHealthScores();
  }
}
```

## Key Benefits of This Approach

1. **No RPC Dependencies** - Uses your data service for all blockchain data
2. **Simulation-Based Health** - Provider health based on actual transaction success
3. **Automatic Version Detection** - Detects interface changes via simulation
4. **Fast Failure** - Quickly identifies and bypasses broken providers
5. **Clean Separation** - Transaction building completely separate from data fetching

## Usage

```typescript
// Initialize with your services
const simulationService = new YourSimulationService();
const dataService = new YourDataService();

// Create router
const router = new TransactionRouter(simulationService, performanceTracker);

// Register providers
router.registerBuilder(new RaydiumTransactionBuilder(simulationService));
router.registerBuilder(new PumpTransactionBuilder(simulationService));
router.registerBuilder(new MeteorTransactionBuilder(simulationService));

// Create transaction
const result = await router.createTransaction({
  tokenAddress: 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA',
  amount: BigInt('1000000000'),
  slippage: 1,
  userAddress: 'UserWalletAddress'
});

// result.transaction is ready to sign and send
```