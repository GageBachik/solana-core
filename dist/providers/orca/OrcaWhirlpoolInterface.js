"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.OrcaWhirlpoolInterface = void 0;
const web3_js_1 = require("@solana/web3.js");
// Orca Whirlpool program constants
const ORCA_WHIRLPOOL_PROGRAM = new web3_js_1.PublicKey('whirLbMiicVdio4qvUfM5KAg6Ct8VwpYzGff3uctyCc');
const TOKEN_PROGRAM_ID = new web3_js_1.PublicKey('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA');
/**
 * Orca Whirlpool (CLMM) Interface
 * Implements Orca concentrated liquidity market maker swaps
 */
class OrcaWhirlpoolInterface {
    name = 'orca-whirlpool';
    async buildTransaction(params) {
        const { poolData, amount, userAddress, slippage, recentBlockhash, priorityFee, minimumAmountOut } = params;
        const instructions = [];
        // Add priority fee if specified
        if (priorityFee && priorityFee > 0) {
            instructions.push(web3_js_1.ComputeBudgetProgram.setComputeUnitPrice({
                microLamports: priorityFee
            }));
        }
        // Build Orca Whirlpool swap instruction
        const swapInstruction = await this.buildSwapInstruction(params);
        instructions.push(swapInstruction);
        // Create versioned transaction
        const messageV0 = new web3_js_1.TransactionMessage({
            payerKey: new web3_js_1.PublicKey(userAddress),
            recentBlockhash,
            instructions
        }).compileToV0Message();
        return new web3_js_1.VersionedTransaction(messageV0);
    }
    async buildSwapInstruction(params) {
        const { poolData, amount, userAddress, minimumAmountOut } = params;
        // Build accounts for Whirlpool swap
        const keys = [
            // Token program
            { pubkey: TOKEN_PROGRAM_ID, isSigner: false, isWritable: false },
            // User and authority
            { pubkey: new web3_js_1.PublicKey(userAddress), isSigner: true, isWritable: false },
            // Whirlpool
            { pubkey: new web3_js_1.PublicKey(poolData.whirlpool), isSigner: false, isWritable: true },
            // User token accounts
            { pubkey: new web3_js_1.PublicKey(userAddress), isSigner: false, isWritable: true }, // User token account A
            { pubkey: new web3_js_1.PublicKey(userAddress), isSigner: false, isWritable: true }, // User token account B
            // Pool token vaults
            { pubkey: new web3_js_1.PublicKey(poolData.tokenVaultA), isSigner: false, isWritable: true },
            { pubkey: new web3_js_1.PublicKey(poolData.tokenVaultB), isSigner: false, isWritable: true },
            // Tick arrays (for CLMM)
            { pubkey: new web3_js_1.PublicKey(poolData.tickArray0), isSigner: false, isWritable: true },
            { pubkey: new web3_js_1.PublicKey(poolData.tickArray1), isSigner: false, isWritable: true },
            { pubkey: new web3_js_1.PublicKey(poolData.tickArray2), isSigner: false, isWritable: true },
            // Oracle (if available)
            ...(poolData.oracle ? [
                { pubkey: new web3_js_1.PublicKey(poolData.oracle), isSigner: false, isWritable: false }
            ] : [])
        ];
        // Encode instruction data
        const data = this.encodeSwapInstruction({
            amount,
            otherAmountThreshold: minimumAmountOut || this.calculateMinimumAmountOut(amount, params.slippage, poolData),
            sqrtPriceLimit: BigInt(0), // No price limit
            amountSpecifiedIsInput: true,
            aToB: true // Assuming A -> B swap
        });
        return new web3_js_1.TransactionInstruction({
            programId: ORCA_WHIRLPOOL_PROGRAM,
            keys,
            data
        });
    }
    encodeSwapInstruction(params) {
        // Create buffer manually (1 + 8 + 8 + 16 + 1 + 1 = 35 bytes)
        const buffer = Buffer.alloc(35);
        let offset = 0;
        // Write instruction (1 byte)
        buffer.writeUInt8(1, offset); // Whirlpool swap instruction = 1
        offset += 1;
        // Write amount (8 bytes, little endian)
        buffer.writeBigUInt64LE(params.amount, offset);
        offset += 8;
        // Write otherAmountThreshold (8 bytes, little endian)
        buffer.writeBigUInt64LE(params.otherAmountThreshold, offset);
        offset += 8;
        // Write sqrtPriceLimit as u128 (16 bytes, little endian) - simplified to two u64s
        buffer.writeBigUInt64LE(params.sqrtPriceLimit, offset); // Low part
        offset += 8;
        buffer.writeBigUInt64LE(BigInt(0), offset); // High part (always 0 for simplicity)
        offset += 8;
        // Write amountSpecifiedIsInput (1 byte)
        buffer.writeUInt8(params.amountSpecifiedIsInput ? 1 : 0, offset);
        offset += 1;
        // Write aToB (1 byte)
        buffer.writeUInt8(params.aToB ? 1 : 0, offset);
        return buffer;
    }
    calculateMinimumAmountOut(amountIn, slippage, poolData) {
        if (!poolData.reserves) {
            // Conservative fallback
            return amountIn * BigInt(100 - slippage) / BigInt(100);
        }
        // Simplified CLMM calculation (in reality, this is much more complex)
        const { tokenA: reserveA, tokenB: reserveB } = poolData.reserves;
        const fee = BigInt(Math.floor((poolData.fee || 0.003) * 1000));
        // Basic constant product approximation for CLMM
        const amountInWithFee = amountIn * (BigInt(1000) - fee);
        const numerator = amountInWithFee * reserveB;
        const denominator = reserveA * BigInt(1000) + amountInWithFee;
        const amountOut = numerator / denominator;
        // Apply slippage protection
        return amountOut * BigInt(100 - slippage) / BigInt(100);
    }
    /**
     * Calculate tick arrays needed for the swap
     * This is a simplified version - real implementation would need proper tick math
     */
    calculateRequiredTickArrays(poolData, amount) {
        // In a real implementation, this would calculate which tick arrays are needed
        // based on the current price and the swap amount
        return [
            poolData.tickArray0,
            poolData.tickArray1,
            poolData.tickArray2
        ].filter(Boolean);
    }
}
exports.OrcaWhirlpoolInterface = OrcaWhirlpoolInterface;
//# sourceMappingURL=OrcaWhirlpoolInterface.js.map