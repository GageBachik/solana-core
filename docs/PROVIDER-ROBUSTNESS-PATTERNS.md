# Provider Interface Robustness Patterns

## Overview
Specific patterns and implementations to handle provider interface changes gracefully.

## 1. Version Detection and Migration

### Automatic Version Detection
```typescript
interface IProviderVersion {
  version: string;
  features: Set<string>;
  deprecated?: Set<string>;
}

abstract class BaseProviderAdapter {
  protected version: IProviderVersion | null = null;
  
  async detectVersion(): Promise<IProviderVersion> {
    // Try multiple detection strategies
    const strategies = [
      () => this.detectViaAPI(),
      () => this.detectViaProgram(),
      () => this.detectViaTransaction(),
      () => this.fallbackToKnownVersion()
    ];
    
    for (const strategy of strategies) {
      try {
        const version = await strategy();
        if (version) {
          this.version = version;
          return version;
        }
      } catch (error) {
        continue;
      }
    }
    
    throw new Error('Unable to detect provider version');
  }
  
  protected abstract detectViaAPI(): Promise<IProviderVersion | null>;
  protected abstract detectViaProgram(): Promise<IProviderVersion | null>;
  protected abstract detectViaTransaction(): Promise<IProviderVersion | null>;
}

// Example: Raydium version detection
class RaydiumAdapter extends BaseProviderAdapter {
  protected async detectViaProgram(): Promise<IProviderVersion | null> {
    try {
      const programData = await this.connection.getAccountInfo(RAYDIUM_PROGRAM_ID);
      
      // Check program data for version indicators
      if (programData?.data) {
        const dataView = new DataView(programData.data.buffer);
        
        // Different program versions have different data layouts
        if (dataView.byteLength > 1000) {
          return { version: 'v4', features: new Set(['concentrated_liquidity']) };
        } else if (dataView.byteLength > 500) {
          return { version: 'v3', features: new Set(['standard_amm']) };
        }
      }
    } catch (error) {
      return null;
    }
    
    return null;
  }
}
```

### Multi-Version Support
```typescript
interface ITransactionBuilder {
  build(params: SwapParams): Promise<Transaction>;
}

class MultiVersionProvider implements IProviderAdapter {
  private builders: Map<string, ITransactionBuilder> = new Map();
  private currentVersion: string | null = null;
  
  constructor(
    private connection: Connection,
    private versionDetector: IVersionDetector
  ) {
    // Register all known versions
    this.builders.set('v3', new V3TransactionBuilder(connection));
    this.builders.set('v4', new V4TransactionBuilder(connection));
    this.builders.set('legacy', new LegacyTransactionBuilder(connection));
  }
  
  async createTransaction(params: SwapParams): Promise<Transaction> {
    // Detect version if not known
    if (!this.currentVersion) {
      const version = await this.versionDetector.detect();
      this.currentVersion = version.version;
    }
    
    // Try current version first
    let builder = this.builders.get(this.currentVersion);
    if (builder) {
      try {
        return await builder.build(params);
      } catch (error) {
        // If current version fails, try fallback
        return await this.tryFallbackVersions(params, error);
      }
    }
    
    throw new Error('No compatible version found');
  }
  
  private async tryFallbackVersions(
    params: SwapParams, 
    originalError: Error
  ): Promise<Transaction> {
    const versions = Array.from(this.builders.keys())
      .filter(v => v !== this.currentVersion);
    
    for (const version of versions) {
      const builder = this.builders.get(version)!;
      try {
        const tx = await builder.build(params);
        
        // Update current version if fallback succeeds
        this.currentVersion = version;
        
        return tx;
      } catch (error) {
        continue;
      }
    }
    
    throw originalError;
  }
}
```

## 2. Schema Validation and Response Handling

### Runtime Schema Validation
```typescript
import { z } from 'zod';

// Define expected schemas
const PoolInfoSchemaV1 = z.object({
  address: z.string(),
  tokenA: z.string(),
  tokenB: z.string(),
  reserves: z.object({
    tokenA: z.string(),
    tokenB: z.string()
  })
});

const PoolInfoSchemaV2 = z.object({
  poolAddress: z.string(), // Note: field name changed
  baseToken: z.string(),   // Note: different naming
  quoteToken: z.string(),
  liquidity: z.object({
    base: z.string(),
    quote: z.string()
  })
});

class SchemaAdapter {
  private schemas = [PoolInfoSchemaV2, PoolInfoSchemaV1]; // Try newest first
  
  async parsePoolInfo(data: unknown): Promise<PoolInfo> {
    for (const schema of this.schemas) {
      try {
        const parsed = schema.parse(data);
        return this.normalizePoolInfo(parsed);
      } catch (error) {
        continue;
      }
    }
    
    throw new Error('Unable to parse pool info with any known schema');
  }
  
  private normalizePoolInfo(data: any): PoolInfo {
    // Normalize different schema versions to common format
    if ('poolAddress' in data) {
      // V2 schema
      return {
        address: data.poolAddress,
        tokenA: data.baseToken,
        tokenB: data.quoteToken,
        reserveA: data.liquidity.base,
        reserveB: data.liquidity.quote
      };
    } else {
      // V1 schema
      return {
        address: data.address,
        tokenA: data.tokenA,
        tokenB: data.tokenB,
        reserveA: data.reserves.tokenA,
        reserveB: data.reserves.tokenB
      };
    }
  }
}
```

### Graceful Degradation
```typescript
class DegradableProvider implements IProviderAdapter {
  private capabilities: Set<string> = new Set();
  
  async initialize() {
    // Test capabilities at startup
    this.capabilities = await this.detectCapabilities();
  }
  
  private async detectCapabilities(): Promise<Set<string>> {
    const caps = new Set<string>();
    
    // Test each capability
    const tests = [
      { name: 'price_impact', test: () => this.testPriceImpact() },
      { name: 'slippage_protection', test: () => this.testSlippageProtection() },
      { name: 'multi_hop', test: () => this.testMultiHop() },
      { name: 'referral_fees', test: () => this.testReferralFees() }
    ];
    
    for (const { name, test } of tests) {
      try {
        const supported = await test();
        if (supported) {
          caps.add(name);
        }
      } catch (error) {
        // Capability not supported
      }
    }
    
    return caps;
  }
  
  async createTransaction(params: SwapParams): Promise<Transaction> {
    // Build transaction with available capabilities
    const builder = new TransactionBuilder();
    
    // Core swap (always available)
    builder.addSwapInstruction(params);
    
    // Optional features
    if (this.capabilities.has('slippage_protection')) {
      builder.addSlippageProtection(params.slippage);
    }
    
    if (this.capabilities.has('referral_fees') && params.referral) {
      builder.addReferralFee(params.referral);
    }
    
    return builder.build();
  }
}
```

## 3. Error Classification and Recovery

### Smart Error Classification
```typescript
enum ErrorCategory {
  TRANSIENT = 'transient',        // Retry immediately
  RATE_LIMITED = 'rate_limited',  // Retry with backoff
  BAD_REQUEST = 'bad_request',    // Don't retry, fix request
  PROVIDER_ERROR = 'provider_error', // Try different provider
  VERSION_MISMATCH = 'version_mismatch', // Update version
  UNKNOWN = 'unknown'
}

class ErrorClassifier {
  classify(error: Error): ErrorCategory {
    const message = error.message.toLowerCase();
    
    // Network errors
    if (message.includes('timeout') || 
        message.includes('econnrefused') ||
        message.includes('network')) {
      return ErrorCategory.TRANSIENT;
    }
    
    // Rate limiting
    if (message.includes('rate limit') ||
        message.includes('too many requests') ||
        message.includes('429')) {
      return ErrorCategory.RATE_LIMITED;
    }
    
    // Invalid request
    if (message.includes('invalid') ||
        message.includes('malformed') ||
        message.includes('missing required')) {
      return ErrorCategory.BAD_REQUEST;
    }
    
    // Version issues
    if (message.includes('unknown instruction') ||
        message.includes('deprecated') ||
        message.includes('not supported')) {
      return ErrorCategory.VERSION_MISMATCH;
    }
    
    // Provider-specific errors
    if (message.includes('insufficient liquidity') ||
        message.includes('pool not found')) {
      return ErrorCategory.PROVIDER_ERROR;
    }
    
    return ErrorCategory.UNKNOWN;
  }
}

class SmartRetryStrategy {
  constructor(
    private classifier: ErrorClassifier,
    private maxRetries: number = 3
  ) {}
  
  async execute<T>(
    fn: () => Promise<T>,
    context: { provider: string }
  ): Promise<T> {
    let lastError: Error;
    
    for (let attempt = 0; attempt < this.maxRetries; attempt++) {
      try {
        return await fn();
      } catch (error) {
        lastError = error as Error;
        const category = this.classifier.classify(lastError);
        
        switch (category) {
          case ErrorCategory.TRANSIENT:
            // Retry immediately
            continue;
            
          case ErrorCategory.RATE_LIMITED:
            // Exponential backoff
            await this.sleep(Math.pow(2, attempt) * 1000);
            continue;
            
          case ErrorCategory.BAD_REQUEST:
            // Don't retry
            throw error;
            
          case ErrorCategory.PROVIDER_ERROR:
            // Signal to try different provider
            throw new ProviderUnavailableError(context.provider, error);
            
          case ErrorCategory.VERSION_MISMATCH:
            // Signal version update needed
            throw new VersionMismatchError(context.provider, error);
            
          default:
            // Retry with backoff for unknown errors
            await this.sleep(Math.pow(2, attempt) * 500);
        }
      }
    }
    
    throw lastError!;
  }
  
  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}
```

## 4. Dynamic Provider Loading

### Provider Discovery
```typescript
interface IProviderManifest {
  name: string;
  version: string;
  endpoint?: string;
  programId: string;
  features: string[];
  healthCheck: {
    method: 'rpc' | 'http' | 'websocket';
    endpoint: string;
    timeout: number;
  };
}

class ProviderDiscovery {
  private manifests: Map<string, IProviderManifest> = new Map();
  
  async discoverProviders(): Promise<IProviderManifest[]> {
    const sources = [
      () => this.loadFromConfig(),
      () => this.loadFromRegistry(),
      () => this.loadFromChain(),
      () => this.loadFromEnvironment()
    ];
    
    const allManifests: IProviderManifest[] = [];
    
    for (const source of sources) {
      try {
        const manifests = await source();
        allManifests.push(...manifests);
      } catch (error) {
        // Continue with other sources
      }
    }
    
    // Deduplicate and validate
    return this.validateManifests(allManifests);
  }
  
  private async loadFromChain(): Promise<IProviderManifest[]> {
    // Query on-chain registry for provider information
    const registryData = await this.connection.getAccountInfo(PROVIDER_REGISTRY);
    
    if (registryData) {
      // Parse provider list from chain
      return this.parseRegistryData(registryData.data);
    }
    
    return [];
  }
}

// Hot-reloadable provider
class HotReloadableProvider {
  private currentImplementation: IProviderAdapter | null = null;
  private watcher: FSWatcher | null = null;
  
  constructor(
    private manifest: IProviderManifest,
    private loader: IProviderLoader
  ) {}
  
  async initialize() {
    await this.loadImplementation();
    this.watchForChanges();
  }
  
  private async loadImplementation() {
    const newImpl = await this.loader.load(this.manifest);
    
    // Validate new implementation
    if (await this.validateImplementation(newImpl)) {
      const oldImpl = this.currentImplementation;
      this.currentImplementation = newImpl;
      
      // Graceful shutdown of old implementation
      if (oldImpl) {
        await oldImpl.shutdown();
      }
    }
  }
  
  private watchForChanges() {
    if (this.manifest.watchPath) {
      this.watcher = watch(this.manifest.watchPath, async () => {
        await this.loadImplementation();
      });
    }
  }
}
```

## 5. Performance Monitoring and Adaptation

### Adaptive Provider Selection
```typescript
class PerformanceTracker {
  private metrics: Map<string, ProviderMetrics> = new Map();
  
  recordSuccess(provider: string, latency: number, gasUsed: number) {
    const metrics = this.getMetrics(provider);
    
    metrics.successCount++;
    metrics.totalLatency += latency;
    metrics.totalGas += gasUsed;
    
    // Update moving averages
    metrics.avgLatency = metrics.totalLatency / metrics.successCount;
    metrics.avgGas = metrics.totalGas / metrics.successCount;
    
    // Update success rate
    metrics.successRate = metrics.successCount / 
      (metrics.successCount + metrics.failureCount);
  }
  
  recordFailure(provider: string, errorType: string) {
    const metrics = this.getMetrics(provider);
    
    metrics.failureCount++;
    metrics.errorTypes[errorType] = (metrics.errorTypes[errorType] || 0) + 1;
    
    // Update success rate
    metrics.successRate = metrics.successCount / 
      (metrics.successCount + metrics.failureCount);
  }
  
  getProviderScore(provider: string): number {
    const metrics = this.getMetrics(provider);
    
    // Weighted scoring
    const successWeight = 0.4;
    const latencyWeight = 0.3;
    const gasWeight = 0.2;
    const uptimeWeight = 0.1;
    
    const successScore = metrics.successRate * successWeight;
    const latencyScore = (1 / (metrics.avgLatency || Infinity)) * latencyWeight;
    const gasScore = (1 / (metrics.avgGas || Infinity)) * gasWeight;
    const uptimeScore = this.calculateUptime(provider) * uptimeWeight;
    
    return successScore + latencyScore + gasScore + uptimeScore;
  }
}

class AdaptiveRouter {
  constructor(
    private tracker: PerformanceTracker,
    private providers: Map<string, IProviderAdapter>
  ) {}
  
  async route(request: SwapRequest): Promise<SwapResult> {
    // Get providers sorted by performance
    const sortedProviders = this.getSortedProviders();
    
    for (const [name, provider] of sortedProviders) {
      const startTime = Date.now();
      
      try {
        const result = await provider.createTransaction(request);
        
        // Record success
        this.tracker.recordSuccess(
          name,
          Date.now() - startTime,
          result.estimatedGas
        );
        
        return result;
      } catch (error) {
        // Record failure
        this.tracker.recordFailure(name, error.constructor.name);
        continue;
      }
    }
    
    throw new Error('All providers failed');
  }
  
  private getSortedProviders(): Array<[string, IProviderAdapter]> {
    return Array.from(this.providers.entries())
      .sort(([a], [b]) => {
        const scoreA = this.tracker.getProviderScore(a);
        const scoreB = this.tracker.getProviderScore(b);
        return scoreB - scoreA;
      });
  }
}
```

## Summary

These patterns provide multiple layers of robustness:

1. **Version Detection**: Automatically detect and adapt to interface changes
2. **Schema Validation**: Handle response format changes gracefully
3. **Error Classification**: Smart retry strategies based on error types
4. **Dynamic Loading**: Hot-reload providers without downtime
5. **Performance Adaptation**: Route to best-performing providers

Combined with the architectures in the main document, these patterns ensure your routing API remains functional even as provider interfaces evolve.