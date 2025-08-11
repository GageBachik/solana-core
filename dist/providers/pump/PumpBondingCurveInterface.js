"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PumpBondingCurveInterface = void 0;
const web3_js_1 = require("@solana/web3.js");
// Pump.fun program constants
const PUMP_PROGRAM_ID = new web3_js_1.PublicKey('6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P');
const TOKEN_PROGRAM_ID = new web3_js_1.PublicKey('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA');
const ASSOCIATED_TOKEN_PROGRAM_ID = new web3_js_1.PublicKey('ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL');
/**
 * Pump.fun Bonding Curve Interface
 * Implements Pump.fun bonding curve buy/sell operations
 */
class PumpBondingCurveInterface {
    name = 'pump-bonding-curve';
    async buildTransaction(params) {
        const { poolData, amount, userAddress, slippage, recentBlockhash, priorityFee } = params;
        const instructions = [];
        // Add priority fee if specified
        if (priorityFee && priorityFee > 0) {
            instructions.push(web3_js_1.ComputeBudgetProgram.setComputeUnitPrice({
                microLamports: priorityFee
            }));
        }
        // Build Pump buy instruction
        const buyInstruction = await this.buildBuyInstruction(params);
        instructions.push(buyInstruction);
        // Create versioned transaction
        const messageV0 = new web3_js_1.TransactionMessage({
            payerKey: new web3_js_1.PublicKey(userAddress),
            recentBlockhash,
            instructions
        }).compileToV0Message();
        return new web3_js_1.VersionedTransaction(messageV0);
    }
    async buildBuyInstruction(params) {
        const { poolData, amount, userAddress, slippage } = params;
        // Build accounts for Pump bonding curve
        const keys = [
            // Global account (pump program state)
            { pubkey: new web3_js_1.PublicKey('4wTV1YmiEkRvAtNtsSGPtUrqRYQMe5SKy2uB4Jjaxnjf'), isSigner: false, isWritable: false },
            // Fee recipient
            { pubkey: new web3_js_1.PublicKey('CebN5WGQ4jvEPvsVU4EoHEpgzq1VV7AbicfhtW4xC9iM'), isSigner: false, isWritable: true },
            // Token mint
            { pubkey: new web3_js_1.PublicKey(poolData.mint), isSigner: false, isWritable: false },
            // Bonding curve accounts
            { pubkey: new web3_js_1.PublicKey(poolData.bondingCurve), isSigner: false, isWritable: true },
            { pubkey: new web3_js_1.PublicKey(poolData.associatedBondingCurve), isSigner: false, isWritable: true },
            // User accounts
            { pubkey: new web3_js_1.PublicKey(userAddress), isSigner: true, isWritable: true },
            // User associated token account (derived)
            { pubkey: new web3_js_1.PublicKey(userAddress), isSigner: false, isWritable: true }, // Placeholder - would derive in real implementation
            // System programs
            { pubkey: web3_js_1.SystemProgram.programId, isSigner: false, isWritable: false },
            { pubkey: TOKEN_PROGRAM_ID, isSigner: false, isWritable: false },
            { pubkey: ASSOCIATED_TOKEN_PROGRAM_ID, isSigner: false, isWritable: false },
            // Event authority
            { pubkey: new web3_js_1.PublicKey('Ce6TQqeHC9p8KetsN6JsjHK7UTZk7nasjjnr7XxXp9F1'), isSigner: false, isWritable: false },
            // Program
            { pubkey: PUMP_PROGRAM_ID, isSigner: false, isWritable: false }
        ];
        // Calculate expected tokens out using bonding curve
        const tokensOut = this.calculateBondingCurveOutput(poolData, amount);
        const minTokensOut = tokensOut * BigInt(100 - slippage) / BigInt(100);
        // Encode instruction data
        const data = this.encodeBuyInstruction({
            instruction: 6, // Buy instruction
            amount,
            maxSolCost: amount
        });
        return new web3_js_1.TransactionInstruction({
            programId: PUMP_PROGRAM_ID,
            keys,
            data
        });
    }
    encodeBuyInstruction(params) {
        // Create buffer manually (1 byte instruction + 8 bytes amount + 8 bytes maxSolCost)
        const buffer = Buffer.alloc(17);
        // Write instruction (1 byte)
        buffer.writeUInt8(params.instruction, 0);
        // Write amount (8 bytes, little endian)
        buffer.writeBigUInt64LE(params.amount, 1);
        // Write maxSolCost (8 bytes, little endian)
        buffer.writeBigUInt64LE(params.maxSolCost, 9);
        return buffer;
    }
    /**
     * Calculate tokens out using bonding curve formula
     * Pump.fun uses a specific bonding curve algorithm
     */
    calculateBondingCurveOutput(poolData, solIn) {
        // Simplified bonding curve calculation
        // In reality, Pump uses a more complex curve with virtual reserves
        if (poolData.reserves) {
            const { tokenA: virtualSolReserves, tokenB: virtualTokenReserves } = poolData.reserves;
            // Bonding curve: tokens_out = virtual_token_reserves * sol_in / (virtual_sol_reserves + sol_in)
            const tokensOut = virtualTokenReserves * solIn / (virtualSolReserves + solIn);
            return tokensOut;
        }
        // Fallback: assume 1 SOL = 1M tokens (highly simplified)
        return solIn * BigInt(1000000);
    }
    /**
     * Check if token has graduated to Raydium
     * Graduated tokens should use Raydium interface instead
     */
    isGraduated(poolData) {
        // Check if bonding curve is complete (simplified check)
        return poolData.graduated === true || poolData.liquidity > BigInt('1000000000000'); // 1M SOL threshold
    }
}
exports.PumpBondingCurveInterface = PumpBondingCurveInterface;
//# sourceMappingURL=PumpBondingCurveInterface.js.map