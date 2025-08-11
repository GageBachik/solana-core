import { IPoolService, IBlockchainDataService } from '../interfaces';
import { PoolInfo } from '../types';

/**
 * Mock pool service that aggregates data from blockchain data service
 * In production, this would implement caching and optimization
 */
export class MockPoolService implements IPoolService {
  constructor(private dataService: IBlockchainDataService) {}

  async getPool(provider: string, tokenAddress: string): Promise<PoolInfo | null> {
    let pools: PoolInfo[] = [];
    
    switch (provider) {
      case 'raydium':
        pools = await this.dataService.getRaydiumPools(tokenAddress);
        break;
      case 'pump':
        pools = await this.dataService.getPumpPools(tokenAddress);
        break;
      case 'orca':
        pools = await this.dataService.getOrcaPools(tokenAddress);
        break;
      default:
        return null;
    }
    
    if (pools.length === 0) {
      return null;
    }
    
    // Return pool with highest liquidity
    return pools.reduce((max, pool) => 
      pool.liquidity > max.liquidity ? pool : max
    );
  }

  async hasPool(provider: string, tokenAddress: string): Promise<boolean> {
    const pool = await this.getPool(provider, tokenAddress);
    return pool !== null;
  }

  async getPoolLiquidity(provider: string, tokenAddress: string): Promise<bigint> {
    const pool = await this.getPool(provider, tokenAddress);
    return pool?.liquidity || 0n;
  }
}