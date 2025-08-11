# Provider Interface Examples

Real-world examples of how different providers would implement multiple interfaces.

## Raydium Provider with Multiple Interfaces

```typescript
// Pool service for Raydium
class RaydiumPoolService implements IPoolService {
  constructor(private dataService: IBlockchainDataService) {}
  
  async getPool(provider: string, tokenAddress: string): Promise<PoolInfo | null> {
    // Get the pool with highest liquidity for this token
    const pools = await this.dataService.getRaydiumPools(tokenAddress);
    
    if (!pools || pools.length === 0) return null;
    
    // Return pool with highest liquidity
    return pools.reduce((max, pool) => 
      pool.liquidity > max.liquidity ? pool : max
    );
  }
  
  async hasPool(tokenAddress: string): Promise<boolean> {
    const pools = await this.dataService.getRaydiumPools(tokenAddress);
    return pools && pools.length > 0;
  }
}

// Raydium V4 Standard AMM Interface
class RaydiumV4StandardInterface implements ITransactionInterface {
  name = 'raydium-v4-standard';
  
  async buildTransaction(params: TransactionParams): Promise<VersionedTransaction> {
    const { poolData, amount, userAddress, slippage } = params;
    
    // Build accounts for V4 standard AMM
    const keys: AccountMeta[] = [
      { pubkey: TOKEN_PROGRAM_ID, isSigner: false, isWritable: false },
      { pubkey: new PublicKey(poolData.ammId), isSigner: false, isWritable: true },
      { pubkey: new PublicKey(poolData.ammAuthority), isSigner: false, isWritable: false },
      { pubkey: new PublicKey(poolData.ammOpenOrders), isSigner: false, isWritable: true },
      { pubkey: new PublicKey(poolData.ammTargetOrders), isSigner: false, isWritable: true },
      { pubkey: new PublicKey(poolData.poolCoinTokenAccount), isSigner: false, isWritable: true },
      { pubkey: new PublicKey(poolData.poolPcTokenAccount), isSigner: false, isWritable: true },
      { pubkey: new PublicKey(poolData.serumProgramId), isSigner: false, isWritable: false },
      { pubkey: new PublicKey(poolData.serumMarket), isSigner: false, isWritable: true },
      { pubkey: new PublicKey(userAddress), isSigner: true, isWritable: false },
      // User token accounts...
    ];
    
    // Calculate minimum output with slippage
    const minimumAmountOut = this.calculateMinOut(poolData, amount, slippage);
    
    // Encode instruction data
    const data = this.encodeSwapInstruction({
      instruction: 9, // Swap instruction
      amountIn: amount,
      minimumAmountOut
    });
    
    const instruction = new TransactionInstruction({
      programId: RAYDIUM_AMM_V4,
      keys,
      data
    });
    
    return this.createTransaction([instruction], params);
  }
}

// Raydium V4 OpenBook Market Interface (different instruction format)
class RaydiumV4OpenBookInterface implements ITransactionInterface {
  name = 'raydium-v4-openbook';
  
  async buildTransaction(params: TransactionParams): Promise<VersionedTransaction> {
    const { poolData, amount, userAddress, slippage } = params;
    
    // Different account layout for OpenBook integration
    const keys: AccountMeta[] = [
      { pubkey: TOKEN_PROGRAM_ID, isSigner: false, isWritable: false },
      { pubkey: new PublicKey(poolData.ammId), isSigner: false, isWritable: true },
      { pubkey: new PublicKey(poolData.ammAuthority), isSigner: false, isWritable: false },
      { pubkey: new PublicKey(poolData.ammOpenOrders), isSigner: false, isWritable: true },
      // OpenBook specific accounts
      { pubkey: new PublicKey(poolData.openBookProgram), isSigner: false, isWritable: false },
      { pubkey: new PublicKey(poolData.openBookMarket), isSigner: false, isWritable: true },
      { pubkey: new PublicKey(poolData.bids), isSigner: false, isWritable: true },
      { pubkey: new PublicKey(poolData.asks), isSigner: false, isWritable: true },
      // ... more accounts
    ];
    
    // Different instruction encoding for OpenBook
    const data = this.encodeOpenBookSwap({
      instruction: 12, // OpenBook swap instruction
      amountIn: amount,
      minimumAmountOut: this.calculateMinOut(poolData, amount, slippage),
      side: 0 // Buy = 0, Sell = 1
    });
    
    const instruction = new TransactionInstruction({
      programId: RAYDIUM_AMM_V4,
      keys,
      data
    });
    
    return this.createTransaction([instruction], params);
  }
}

// Raydium CLMM (Concentrated Liquidity) Interface
class RaydiumCLMMInterface implements ITransactionInterface {
  name = 'raydium-clmm';
  
  async buildTransaction(params: TransactionParams): Promise<VersionedTransaction> {
    const { poolData, amount, userAddress, slippage } = params;
    
    // CLMM uses different program and account structure
    const keys: AccountMeta[] = [
      { pubkey: TOKEN_PROGRAM_ID, isSigner: false, isWritable: false },
      { pubkey: new PublicKey(poolData.poolId), isSigner: false, isWritable: true },
      { pubkey: new PublicKey(poolData.poolState), isSigner: false, isWritable: true },
      { pubkey: new PublicKey(poolData.tokenVault0), isSigner: false, isWritable: true },
      { pubkey: new PublicKey(poolData.tokenVault1), isSigner: false, isWritable: true },
      { pubkey: new PublicKey(poolData.tickArrayLower), isSigner: false, isWritable: true },
      { pubkey: new PublicKey(poolData.tickArrayUpper), isSigner: false, isWritable: true },
      // ... more CLMM specific accounts
    ];
    
    // CLMM specific instruction encoding
    const data = this.encodeCLMMSwap({
      instruction: 1, // CLMM swap instruction
      amount,
      otherAmountThreshold: this.calculateMinOut(poolData, amount, slippage),
      sqrtPriceLimitX64: new BN(0), // No price limit
      isBaseInput: true
    });
    
    const instruction = new TransactionInstruction({
      programId: RAYDIUM_CLMM_PROGRAM,
      keys,
      data
    });
    
    return this.createTransaction([instruction], params);
  }
}
```

## Pump.fun Provider Interfaces

```typescript
// Pump.fun bonding curve interface
class PumpBondingCurveInterface implements ITransactionInterface {
  name = 'pump-bonding-curve';
  
  async buildTransaction(params: TransactionParams): Promise<VersionedTransaction> {
    const { poolData, amount, userAddress, slippage } = params;
    
    // Pump.fun bonding curve accounts
    const keys: AccountMeta[] = [
      { pubkey: new PublicKey(userAddress), isSigner: true, isWritable: true },
      { pubkey: new PublicKey(poolData.mint), isSigner: false, isWritable: false },
      { pubkey: new PublicKey(poolData.bondingCurve), isSigner: false, isWritable: true },
      { pubkey: new PublicKey(poolData.associatedBondingCurve), isSigner: false, isWritable: true },
      { pubkey: TOKEN_PROGRAM_ID, isSigner: false, isWritable: false },
      { pubkey: ASSOCIATED_TOKEN_PROGRAM_ID, isSigner: false, isWritable: false },
      { pubkey: SYSTEM_PROGRAM_ID, isSigner: false, isWritable: false }
    ];
    
    // Calculate tokens out using bonding curve formula
    const tokensOut = this.calculateBondingCurveOutput(poolData, amount);
    const minTokensOut = tokensOut * BigInt(100 - slippage) / BigInt(100);
    
    const data = this.encodePumpBuy({
      instruction: 6, // Buy instruction
      amount,
      maxSolCost: amount // For buy orders
    });
    
    const instruction = new TransactionInstruction({
      programId: PUMP_PROGRAM_ID,
      keys,
      data
    });
    
    return this.createTransaction([instruction], params);
  }
}

// Pump.fun graduated pools (when token moves to Raydium)
class PumpGraduatedInterface implements ITransactionInterface {
  name = 'pump-graduated';
  
  async buildTransaction(params: TransactionParams): Promise<VersionedTransaction> {
    // When pump token graduates, it creates a Raydium pool
    // Use Raydium interface for graduated tokens
    const raydiumInterface = new RaydiumV4StandardInterface();
    return raydiumInterface.buildTransaction(params);
  }
}
```

## Orca Provider Interfaces

```typescript
// Orca Whirlpool (CLMM) Interface
class OrcaWhirlpoolInterface implements ITransactionInterface {
  name = 'orca-whirlpool';
  
  async buildTransaction(params: TransactionParams): Promise<VersionedTransaction> {
    const { poolData, amount, userAddress, slippage } = params;
    
    const keys: AccountMeta[] = [
      { pubkey: TOKEN_PROGRAM_ID, isSigner: false, isWritable: false },
      { pubkey: new PublicKey(poolData.whirlpool), isSigner: false, isWritable: true },
      { pubkey: new PublicKey(poolData.tokenProgram), isSigner: false, isWritable: false },
      { pubkey: new PublicKey(poolData.tokenAuthority), isSigner: true, isWritable: false },
      { pubkey: new PublicKey(poolData.tokenVaultA), isSigner: false, isWritable: true },
      { pubkey: new PublicKey(poolData.tokenVaultB), isSigner: false, isWritable: true },
      { pubkey: new PublicKey(poolData.tickArray0), isSigner: false, isWritable: true },
      { pubkey: new PublicKey(poolData.tickArray1), isSigner: false, isWritable: true },
      { pubkey: new PublicKey(poolData.tickArray2), isSigner: false, isWritable: true },
      { pubkey: new PublicKey(poolData.oracle), isSigner: false, isWritable: false }
    ];
    
    const data = this.encodeWhirlpoolSwap({
      amount,
      otherAmountThreshold: this.calculateMinOut(poolData, amount, slippage),
      sqrtPriceLimit: new BN(0),
      amountSpecifiedIsInput: true,
      aToB: true // Assuming SOL -> Token
    });
    
    const instruction = new TransactionInstruction({
      programId: ORCA_WHIRLPOOL_PROGRAM,
      keys,
      data
    });
    
    return this.createTransaction([instruction], params);
  }
}

// Orca Legacy AMM Interface
class OrcaLegacyInterface implements ITransactionInterface {
  name = 'orca-legacy';
  
  async buildTransaction(params: TransactionParams): Promise<VersionedTransaction> {
    // Legacy Orca pool implementation
    const { poolData, amount, userAddress, slippage } = params;
    
    const keys: AccountMeta[] = [
      { pubkey: new PublicKey(userAddress), isSigner: true, isWritable: false },
      { pubkey: new PublicKey(poolData.swapProgram), isSigner: false, isWritable: false },
      { pubkey: new PublicKey(poolData.poolAccount), isSigner: false, isWritable: false },
      { pubkey: new PublicKey(poolData.poolAuthority), isSigner: false, isWritable: false },
      { pubkey: new PublicKey(poolData.inputTokenAccount), isSigner: false, isWritable: true },
      { pubkey: new PublicKey(poolData.outputTokenAccount), isSigner: false, isWritable: true },
      { pubkey: new PublicKey(poolData.poolTokenMint), isSigner: false, isWritable: true },
      { pubkey: new PublicKey(poolData.feeAccount), isSigner: false, isWritable: true }
    ];
    
    const data = this.encodeOrcaSwap({
      instruction: 1, // Swap instruction
      amountIn: amount,
      minimumAmountOut: this.calculateMinOut(poolData, amount, slippage)
    });
    
    const instruction = new TransactionInstruction({
      programId: ORCA_SWAP_PROGRAM,
      keys,
      data
    });
    
    return this.createTransaction([instruction], params);
  }
}
```

## Provider Registration Example

```typescript
// How to register all providers with their interfaces
class ProviderRegistry {
  private providers: Map<string, ProviderManager> = new Map();
  
  initialize(
    poolService: IPoolService,
    simulationService: ISimulationService
  ) {
    // Raydium with 3 interfaces
    this.providers.set('raydium', new ProviderManager(
      'raydium',
      [
        new RaydiumV4StandardInterface(),
        new RaydiumV4OpenBookInterface(),
        new RaydiumCLMMInterface()
      ],
      new RaydiumPoolService(poolService),
      simulationService
    ));
    
    // Pump.fun with 2 interfaces
    this.providers.set('pump', new ProviderManager(
      'pump',
      [
        new PumpBondingCurveInterface(),
        new PumpGraduatedInterface()
      ],
      new PumpPoolService(poolService),
      simulationService
    ));
    
    // Orca with 2 interfaces
    this.providers.set('orca', new ProviderManager(
      'orca',
      [
        new OrcaWhirlpoolInterface(),
        new OrcaLegacyInterface()
      ],
      new OrcaPoolService(poolService),
      simulationService
    ));
    
    // More providers...
    this.providers.set('jupiter', new ProviderManager(/* ... */));
    this.providers.set('meteora', new ProviderManager(/* ... */));
    this.providers.set('bonkswap', new ProviderManager(/* ... */));
  }
  
  getProvider(name: string): ProviderManager | undefined {
    return this.providers.get(name);
  }
  
  getAllProviders(): ProviderManager[] {
    return Array.from(this.providers.values());
  }
}
```

## Usage Flow Example

```typescript
// Real usage flow
async function createSwapTransaction(request: SwapRequest) {
  // 1. Route token to best provider (highest liquidity)
  const providerName = await tokenRouter.route(request.tokenAddress, request.amount);
  // Result: "raydium" (because it has highest liquidity for this token)
  
  // 2. Get the provider manager
  const provider = providerRegistry.getProvider(providerName);
  
  // 3. Provider tries its interfaces in order:
  //    - First: RaydiumV4StandardInterface
  //    - If fails: RaydiumV4OpenBookInterface  
  //    - If fails: RaydiumCLMMInterface
  
  // 4. Return transaction from first working interface
  const result = await provider.createTransaction({
    tokenAddress: request.tokenAddress,
    amount: request.amount,
    slippage: request.slippage,
    userAddress: request.userAddress,
    poolData: await provider.getPoolData(request.tokenAddress),
    recentBlockhash: await getBlockhash()
  });
  
  return result;
}
```

## Interface Testing on Startup

```typescript
// Optional: Test all interfaces on startup to determine which work
class InterfaceTester {
  async testAllInterfaces(
    providerRegistry: ProviderRegistry,
    testTokenAddress: string = "So11111111111111111111111111111111111111112" // SOL
  ) {
    const results: Record<string, Record<string, boolean>> = {};
    
    for (const provider of providerRegistry.getAllProviders()) {
      results[provider.name] = {};
      
      // Test each interface with a small test transaction
      for (const interface of provider.getInterfaces()) {
        try {
          const testTx = await interface.buildTransaction({
            tokenAddress: testTokenAddress,
            amount: BigInt(1000), // 0.000001 SOL
            slippage: 5,
            userAddress: "11111111111111111111111111111111", // Dummy address
            poolData: await provider.getPoolData(testTokenAddress),
            recentBlockhash: "11111111111111111111111111111111111111111111"
          });
          
          // Quick simulation test
          const simResult = await simulationService.simulate(testTx);
          results[provider.name][interface.name] = simResult.success;
          
        } catch (error) {
          results[provider.name][interface.name] = false;
        }
      }
    }
    
    console.log('Interface test results:', results);
    return results;
  }
}
```

This shows how each provider can have multiple interfaces that handle different instruction formats, account layouts, or versions while maintaining the same external API.