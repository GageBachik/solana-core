import { VersionedTransaction } from '@solana/web3.js';
import { ITransactionInterface } from '../../interfaces';
import { TransactionParams } from '../../types';
/**
 * Raydium V4 Standard AMM Interface
 * Implements the standard Raydium AMM swap instruction
 */
export declare class RaydiumV4Interface implements ITransactionInterface {
    name: string;
    buildTransaction(params: TransactionParams): Promise<VersionedTransaction>;
    private buildSwapInstruction;
    private encodeSwapInstruction;
    private calculateMinimumAmountOut;
}
//# sourceMappingURL=RaydiumV4Interface.d.ts.map