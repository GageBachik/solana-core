import { VersionedTransaction } from '@solana/web3.js';
import { ITransactionInterface } from '../../interfaces';
import { TransactionParams } from '../../types';
/**
 * Orca Whirlpool (CLMM) Interface
 * Implements Orca concentrated liquidity market maker swaps
 */
export declare class OrcaWhirlpoolInterface implements ITransactionInterface {
    name: string;
    buildTransaction(params: TransactionParams): Promise<VersionedTransaction>;
    private buildSwapInstruction;
    private encodeSwapInstruction;
    private calculateMinimumAmountOut;
    /**
     * Calculate tick arrays needed for the swap
     * This is a simplified version - real implementation would need proper tick math
     */
    private calculateRequiredTickArrays;
}
//# sourceMappingURL=OrcaWhirlpoolInterface.d.ts.map