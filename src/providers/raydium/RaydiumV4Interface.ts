import {
  type AccountMeta,
  ComputeBudgetProgram,
  PublicKey,
  TransactionInstruction,
  TransactionMessage,
  VersionedTransaction,
} from "@solana/web3.js";
// Removed buffer-layout for simplicity
import type { ITransactionInterface } from "../../interfaces";
import type { TransactionParams } from "../../types";

// Raydium program constants
const RAYDIUM_V4_PROGRAM = new PublicKey(
  "675kPX9MHTjS2zt1qfr1NYHuzeLXfQM9H24wFSUt1Mp8",
);
const TOKEN_PROGRAM_ID = new PublicKey(
  "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA",
);

/**
 * Raydium V4 Standard AMM Interface
 * Implements the standard Raydium AMM swap instruction
 */
export class RaydiumV4Interface implements ITransactionInterface {
  name = "raydium-v4-standard";

  async buildTransaction(
    params: TransactionParams,
  ): Promise<VersionedTransaction> {
    const {
      poolData,
      amount,
      userAddress,
      slippage,
      recentBlockhash,
      priorityFee,
      minimumAmountOut,
    } = params;

    const instructions: TransactionInstruction[] = [];

    // Add priority fee if specified
    if (priorityFee && priorityFee > 0) {
      instructions.push(
        ComputeBudgetProgram.setComputeUnitPrice({
          microLamports: priorityFee,
        }),
      );
    }

    // Build Raydium V4 swap instruction
    const swapInstruction = await this.buildSwapInstruction(params);
    instructions.push(swapInstruction);

    // Create versioned transaction
    const messageV0 = new TransactionMessage({
      payerKey: new PublicKey(userAddress),
      recentBlockhash,
      instructions,
    }).compileToV0Message();

    return new VersionedTransaction(messageV0);
  }

  private async buildSwapInstruction(
    params: TransactionParams,
  ): Promise<TransactionInstruction> {
    const { poolData, amount, userAddress, minimumAmountOut } = params;

    // Build accounts for V4 standard AMM
    const keys: AccountMeta[] = [
      // Token program
      { pubkey: TOKEN_PROGRAM_ID, isSigner: false, isWritable: false },

      // AMM accounts
      {
        pubkey: new PublicKey(poolData.ammId),
        isSigner: false,
        isWritable: true,
      },
      {
        pubkey: new PublicKey(poolData.ammAuthority),
        isSigner: false,
        isWritable: false,
      },
      {
        pubkey: new PublicKey(poolData.ammOpenOrders),
        isSigner: false,
        isWritable: true,
      },
      {
        pubkey: new PublicKey(poolData.ammTargetOrders),
        isSigner: false,
        isWritable: true,
      },

      // Pool token accounts
      {
        pubkey: new PublicKey(poolData.poolCoinTokenAccount),
        isSigner: false,
        isWritable: true,
      },
      {
        pubkey: new PublicKey(poolData.poolPcTokenAccount),
        isSigner: false,
        isWritable: true,
      },

      // Serum market (if available)
      ...(poolData.serumProgramId
        ? [
          {
            pubkey: new PublicKey(poolData.serumProgramId),
            isSigner: false,
            isWritable: false,
          },
          {
            pubkey: new PublicKey(poolData.serumMarket),
            isSigner: false,
            isWritable: true,
          },
        ]
        : []),

      // User accounts
      { pubkey: new PublicKey(userAddress), isSigner: true, isWritable: false },

      // User token accounts (would need to derive these in real implementation)
      { pubkey: new PublicKey(userAddress), isSigner: false, isWritable: true }, // User source token account
      { pubkey: new PublicKey(userAddress), isSigner: false, isWritable: true }, // User destination token account
    ];

    // Encode instruction data
    const data = this.encodeSwapInstruction({
      instruction: 9, // Raydium swap instruction ID
      amountIn: amount,
      minimumAmountOut:
        minimumAmountOut ||
        this.calculateMinimumAmountOut(amount, params.slippage, poolData),
    });

    return new TransactionInstruction({
      programId: RAYDIUM_V4_PROGRAM,
      keys,
      data,
    });
  }

  private encodeSwapInstruction(params: {
    instruction: number;
    amountIn: bigint;
    minimumAmountOut: bigint;
  }): Buffer {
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

  private calculateMinimumAmountOut(
    amountIn: bigint,
    slippage: number,
    poolData: any,
  ): bigint {
    if (!poolData.reserves) {
      // Conservative fallback
      return (amountIn * BigInt(100 - slippage)) / BigInt(100);
    }

    // Constant product formula with fee
    const { tokenA: reserveIn, tokenB: reserveOut } = poolData.reserves;
    const fee = BigInt(Math.floor((poolData.fee || 0.0025) * 1000)); // Convert to basis points

    const amountInWithFee = amountIn * (BigInt(1000) - fee);
    const numerator = amountInWithFee * reserveOut;
    const denominator = reserveIn * BigInt(1000) + amountInWithFee;
    const amountOut = numerator / denominator;

    // Apply slippage protection
    return (amountOut * BigInt(100 - slippage)) / BigInt(100);
  }
}
