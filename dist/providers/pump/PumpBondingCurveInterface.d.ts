import { VersionedTransaction } from '@solana/web3.js';
import { ITransactionInterface } from '../../interfaces';
import { TransactionParams } from '../../types';
/**
 * Pump.fun Bonding Curve Interface
 * Implements Pump.fun bonding curve buy/sell operations
 */
export declare class PumpBondingCurveInterface implements ITransactionInterface {
    name: string;
    buildTransaction(params: TransactionParams): Promise<VersionedTransaction>;
    private buildBuyInstruction;
    private encodeBuyInstruction;
    /**
     * Calculate tokens out using bonding curve formula
     * Pump.fun uses a specific bonding curve algorithm
     */
    private calculateBondingCurveOutput;
    /**
     * Check if token has graduated to Raydium
     * Graduated tokens should use Raydium interface instead
     */
    private isGraduated;
}
//# sourceMappingURL=PumpBondingCurveInterface.d.ts.map