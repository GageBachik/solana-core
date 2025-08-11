"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.RaydiumV4Interface = void 0;
const web3_js_1 = require("@solana/web3.js");
// Raydium program constants
const RAYDIUM_V4_PROGRAM = new web3_js_1.PublicKey('675kPX9MHTjS2zt1qfr1NYHuzeLXfQM9H24wFSUt1Mp8');
const TOKEN_PROGRAM_ID = new web3_js_1.PublicKey('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA');
/**
 * Raydium V4 Standard AMM Interface
 * Implements the standard Raydium AMM swap instruction
 */
class RaydiumV4Interface {
    name = 'raydium-v4-standard';
    async buildTransaction(params) {
        const { poolData, amount, userAddress, slippage, recentBlockhash, priorityFee, minimumAmountOut } = params;
        const instructions = [];
        // Add priority fee if specified
        if (priorityFee && priorityFee > 0) {
            instructions.push(web3_js_1.ComputeBudgetProgram.setComputeUnitPrice({
                microLamports: priorityFee
            }));
        }
        // Build Raydium V4 swap instruction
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
        // Build accounts for V4 standard AMM
        const keys = [
            // Token program
            { pubkey: TOKEN_PROGRAM_ID, isSigner: false, isWritable: false },
            // AMM accounts
            { pubkey: new web3_js_1.PublicKey(poolData.ammId), isSigner: false, isWritable: true },
            { pubkey: new web3_js_1.PublicKey(poolData.ammAuthority), isSigner: false, isWritable: false },
            { pubkey: new web3_js_1.PublicKey(poolData.ammOpenOrders), isSigner: false, isWritable: true },
            { pubkey: new web3_js_1.PublicKey(poolData.ammTargetOrders), isSigner: false, isWritable: true },
            // Pool token accounts
            { pubkey: new web3_js_1.PublicKey(poolData.poolCoinTokenAccount), isSigner: false, isWritable: true },
            { pubkey: new web3_js_1.PublicKey(poolData.poolPcTokenAccount), isSigner: false, isWritable: true },
            // Serum market (if available)
            ...(poolData.serumProgramId ? [
                { pubkey: new web3_js_1.PublicKey(poolData.serumProgramId), isSigner: false, isWritable: false },
                { pubkey: new web3_js_1.PublicKey(poolData.serumMarket), isSigner: false, isWritable: true }
            ] : []),
            // User accounts
            { pubkey: new web3_js_1.PublicKey(userAddress), isSigner: true, isWritable: false },
            // User token accounts (would need to derive these in real implementation)
            { pubkey: new web3_js_1.PublicKey(userAddress), isSigner: false, isWritable: true }, // User source token account
            { pubkey: new web3_js_1.PublicKey(userAddress), isSigner: false, isWritable: true } // User destination token account
        ];
        // Encode instruction data
        const data = this.encodeSwapInstruction({
            instruction: 9, // Raydium swap instruction ID
            amountIn: amount,
            minimumAmountOut: minimumAmountOut || this.calculateMinimumAmountOut(amount, params.slippage, poolData)
        });
        return new web3_js_1.TransactionInstruction({
            programId: RAYDIUM_V4_PROGRAM,
            keys,
            data
        });
    }
    encodeSwapInstruction(params) {
        // Create buffer manually (1 byte instruction + 8 bytes amountIn + 8 bytes minimumAmountOut)
        const buffer = Buffer.alloc(17);
        // Write instruction (1 byte)
        buffer.writeUInt8(params.instruction, 0);
        // Write amountIn (8 bytes, little endian)
        buffer.writeBigUInt64LE(params.amountIn, 1);
        // Write minimumAmountOut (8 bytes, little endian)
        buffer.writeBigUInt64LE(params.minimumAmountOut, 9);
        return buffer;
    }
    calculateMinimumAmountOut(amountIn, slippage, poolData) {
        if (!poolData.reserves) {
            // Conservative fallback
            return amountIn * BigInt(100 - slippage) / BigInt(100);
        }
        // Constant product formula with fee
        const { tokenA: reserveIn, tokenB: reserveOut } = poolData.reserves;
        const fee = BigInt(Math.floor((poolData.fee || 0.0025) * 1000)); // Convert to basis points
        const amountInWithFee = amountIn * (BigInt(1000) - fee);
        const numerator = amountInWithFee * reserveOut;
        const denominator = reserveIn * BigInt(1000) + amountInWithFee;
        const amountOut = numerator / denominator;
        // Apply slippage protection
        return amountOut * BigInt(100 - slippage) / BigInt(100);
    }
}
exports.RaydiumV4Interface = RaydiumV4Interface;
//# sourceMappingURL=RaydiumV4Interface.js.map