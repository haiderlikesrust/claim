import { Connection, Keypair, LAMPORTS_PER_SOL, Transaction, TransactionInstruction, PublicKey } from '@solana/web3.js';
import { PumpSdk } from '@pump-fun/pump-sdk';
import bs58 from 'bs58';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

// Configuration
const RPC_URL = process.env.RPC_URL || 'https://api.mainnet-beta.solana.com';
const PRIVATE_KEY = process.env.PRIVATE_KEY;
const PRIORITY_FEE = 0.00001; // 0.00001 SOL in SOL units
const COLLECTION_INTERVAL = 30000; // 30 seconds in milliseconds

// Validate environment variables
if (!PRIVATE_KEY) {
    console.error('Error: PRIVATE_KEY environment variable is not set');
    console.error('Please set PRIVATE_KEY in your .env file');
    process.exit(1);
}

// Initialize connection
const connection = new Connection(RPC_URL, 'confirmed');

// Initialize wallet from private key
let wallet;
try {
    const privateKeyArray = bs58.decode(PRIVATE_KEY);
    wallet = Keypair.fromSecretKey(privateKeyArray);
    console.log(`Wallet initialized: ${wallet.publicKey.toString()}`);
} catch (error) {
    console.error('Error: Invalid private key format. Please use base58 encoded private key.');
    process.exit(1);
}

// Initialize Pump SDK
let sdk;
async function initializeSDK() {
    try {
        const pumpSdk = await import('@pump-fun/pump-sdk');
        const OnlinePumpSdk = pumpSdk.OnlinePumpSdk || pumpSdk.default?.OnlinePumpSdk || pumpSdk.PumpSdk || PumpSdk;
        sdk = new OnlinePumpSdk(connection);
        return sdk;
    } catch (error) {
        console.error('Error importing Pump SDK:', error);
        throw error;
    }
}

/**
 * Collect creator fees
 */
async function collectCreatorFees() {
    try {
        // Check how much creator fees are available
        const totalFees = await sdk.getCreatorVaultBalanceBothPrograms(wallet.publicKey);
        const feesInSol = Number(totalFees) / LAMPORTS_PER_SOL;

        console.log(`\n[${new Date().toISOString()}] Checking creator fees...`);
        console.log(`Total fees available: ${feesInSol.toFixed(9)} SOL`);

        // Only collect if there are fees available
        if (feesInSol > 0) {
            console.log('Collecting creator fees...');

            // Get collect instructions
            const instructions = await sdk.collectCoinCreatorFeeInstructions(wallet.publicKey);

            // Create transaction
            const transaction = new Transaction().add(...instructions);

            // Get recent blockhash
            const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash('confirmed');
            transaction.recentBlockhash = blockhash;
            transaction.lastValidBlockHeight = lastValidBlockHeight;
            transaction.feePayer = wallet.publicKey;

            // Add priority fee instruction
            // Priority fee is in micro-lamports per compute unit
            // 0.00001 SOL total fee ≈ 50,000 micro-lamports per compute unit (assuming ~200k CU)
            const microLamportsPerComputeUnit = 50_000; // Results in ~0.00001 SOL total priority fee
            const priceBuffer = Buffer.allocUnsafe(8);
            priceBuffer.writeBigUInt64LE(BigInt(microLamportsPerComputeUnit), 0);
            const priorityFeeInstruction = new TransactionInstruction({
                keys: [],
                programId: new PublicKey('ComputeBudget111111111111111111111111111111'),
                data: Buffer.concat([Buffer.from([3]), priceBuffer]), // 3 = SetComputeUnitPrice
            });
            transaction.instructions.unshift(priorityFeeInstruction);

            // Sign and send transaction
            transaction.sign(wallet);

            const signature = await connection.sendRawTransaction(transaction.serialize(), {
                skipPreflight: false,
                maxRetries: 3,
            });

            console.log(`Transaction sent: ${signature}`);

            // Wait for confirmation
            const confirmation = await connection.confirmTransaction(
                {
                    signature,
                    blockhash,
                    lastValidBlockHeight,
                },
                'confirmed'
            );

            if (confirmation.value.err) {
                console.error('Transaction failed:', confirmation.value.err);
            } else {
                console.log(`✅ Successfully collected ${feesInSol.toFixed(9)} SOL in fees!`);
                console.log(`Transaction confirmed: https://solscan.io/tx/${signature}`);
            }
        } else {
            console.log('No fees available to collect.');
        }
    } catch (error) {
        console.error('Error collecting creator fees:', error);
        if (error.message) {
            console.error('Error message:', error.message);
        }
    }
}

/**
 * Main function to run the fee collection loop
 */
async function main() {
    // Initialize SDK
    await initializeSDK();
    
    console.log('🚀 Creator Fee Collector Started');
    console.log(`Wallet: ${wallet.publicKey.toString()}`);
    console.log(`RPC URL: ${RPC_URL}`);
    console.log(`Collection interval: ${COLLECTION_INTERVAL / 1000} seconds`);
    console.log(`Priority fee: ${PRIORITY_FEE} SOL`);
    console.log('\n---\n');

    // Run immediately on start
    await collectCreatorFees();

    // Then run every 30 seconds
    setInterval(async () => {
        await collectCreatorFees();
    }, COLLECTION_INTERVAL);
}

// Handle graceful shutdown
process.on('SIGINT', () => {
    console.log('\n\nShutting down gracefully...');
    process.exit(0);
});

process.on('SIGTERM', () => {
    console.log('\n\nShutting down gracefully...');
    process.exit(0);
});

// Start the application
main().catch((error) => {
    console.error('Fatal error:', error);
    process.exit(1);
});

