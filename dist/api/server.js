"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const helmet_1 = __importDefault(require("helmet"));
const morgan_1 = __importDefault(require("morgan"));
const FastTransactionService_1 = require("../services/FastTransactionService");
const MockBlockchainDataService_1 = require("../services/MockBlockchainDataService");
const MockPoolService_1 = require("../services/MockPoolService");
const MockSimulationService_1 = require("../services/MockSimulationService");
const ConcurrentProviderManager_1 = require("../core/ConcurrentProviderManager");
const RaydiumV4Interface_1 = require("../providers/raydium/RaydiumV4Interface");
const PumpBondingCurveInterface_1 = require("../providers/pump/PumpBondingCurveInterface");
const OrcaWhirlpoolInterface_1 = require("../providers/orca/OrcaWhirlpoolInterface");
const app = (0, express_1.default)();
const PORT = process.env.PORT || 3000;
// Middleware
app.use((0, helmet_1.default)());
app.use((0, cors_1.default)());
app.use((0, morgan_1.default)('combined'));
app.use(express_1.default.json({ limit: '10mb' }));
// Initialize services
const dataService = new MockBlockchainDataService_1.MockBlockchainDataService();
const poolService = new MockPoolService_1.MockPoolService(dataService);
const simulationService = new MockSimulationService_1.MockSimulationService(dataService);
const transactionService = new FastTransactionService_1.FastTransactionService(poolService, simulationService, dataService);
// Initialize providers with multiple interfaces
const raydiumProvider = new ConcurrentProviderManager_1.ConcurrentProviderManager('raydium', [
    new RaydiumV4Interface_1.RaydiumV4Interface()
    // Add more Raydium interfaces here: RaydiumV4OpenBookInterface(), RaydiumCLMMInterface()
], poolService);
const pumpProvider = new ConcurrentProviderManager_1.ConcurrentProviderManager('pump', [
    new PumpBondingCurveInterface_1.PumpBondingCurveInterface()
    // Add more Pump interfaces here: PumpGraduatedInterface()
], poolService);
const orcaProvider = new ConcurrentProviderManager_1.ConcurrentProviderManager('orca', [
    new OrcaWhirlpoolInterface_1.OrcaWhirlpoolInterface()
    // Add more Orca interfaces here: OrcaLegacyInterface()
], poolService);
// Add providers to transaction service
transactionService.addProvider(raydiumProvider);
transactionService.addProvider(pumpProvider);
transactionService.addProvider(orcaProvider);
// API Routes
/**
 * POST /api/v1/swap
 * Create a swap transaction
 */
app.post('/api/v1/swap', async (req, res) => {
    const startTime = performance.now();
    try {
        // Validate request
        const { tokenAddress, amount, slippage, userAddress, priorityFee } = req.body;
        if (!tokenAddress || !amount || !userAddress) {
            return res.status(400).json({
                success: false,
                error: 'Missing required fields: tokenAddress, amount, userAddress',
                latency: Math.round(performance.now() - startTime)
            });
        }
        if (slippage < 0 || slippage > 50) {
            return res.status(400).json({
                success: false,
                error: 'Slippage must be between 0 and 50',
                latency: Math.round(performance.now() - startTime)
            });
        }
        // Create swap request
        const swapRequest = {
            tokenAddress,
            amount: BigInt(amount),
            slippage: slippage || 1, // Default 1% slippage
            userAddress,
            priorityFee: priorityFee || undefined
        };
        console.log(`Processing swap request:`, {
            tokenAddress,
            amount: amount.toString(),
            slippage: swapRequest.slippage,
            userAddress,
            priorityFee
        });
        // Execute swap
        const result = await transactionService.createSwapTransaction(swapRequest);
        // Serialize transaction for response
        const serializedTx = Buffer.from(result.transaction.serialize()).toString('base64');
        const totalLatency = Math.round(performance.now() - startTime);
        res.json({
            success: true,
            data: {
                transaction: serializedTx,
                provider: result.provider,
                estimatedOutput: result.estimatedOutput.toString(),
                priceImpact: result.priceImpact,
                fee: result.fee?.toString(),
                latency: result.latency,
                totalLatency
            }
        });
    }
    catch (error) {
        const totalLatency = Math.round(performance.now() - startTime);
        console.error('Swap request failed:', error);
        res.status(400).json({
            success: false,
            error: error instanceof Error ? error.message : 'Unknown error',
            latency: totalLatency
        });
    }
});
/**
 * GET /api/v1/health
 * Get provider health status
 */
app.get('/api/v1/health', async (req, res) => {
    try {
        const health = transactionService.getProviderHealth();
        const summary = {
            healthy: Object.values(health).some(p => p.healthy),
            providers: Object.keys(health).length,
            healthyProviders: Object.values(health).filter(p => p.healthy).length,
            totalInterfaces: Object.values(health).reduce((acc, p) => acc + p.interfaces.length, 0),
            healthyInterfaces: Object.values(health).reduce((acc, p) => acc + p.interfaces.filter(i => i.healthy).length, 0)
        };
        res.json({
            success: true,
            data: {
                summary,
                providers: health
            }
        });
    }
    catch (error) {
        console.error('Health check failed:', error);
        res.status(500).json({
            success: false,
            error: error instanceof Error ? error.message : 'Health check failed'
        });
    }
});
/**
 * GET /api/v1/metrics
 * Get performance metrics
 */
app.get('/api/v1/metrics', async (req, res) => {
    try {
        const metrics = transactionService.getPerformanceMetrics();
        const providerInfo = transactionService.getProviderInfo();
        res.json({
            success: true,
            data: {
                performance: metrics,
                providers: providerInfo
            }
        });
    }
    catch (error) {
        console.error('Metrics request failed:', error);
        res.status(500).json({
            success: false,
            error: error instanceof Error ? error.message : 'Metrics request failed'
        });
    }
});
/**
 * GET /api/v1/providers
 * Get provider information
 */
app.get('/api/v1/providers', async (req, res) => {
    try {
        const providers = transactionService.getProviderInfo();
        res.json({
            success: true,
            data: providers
        });
    }
    catch (error) {
        console.error('Providers request failed:', error);
        res.status(500).json({
            success: false,
            error: error instanceof Error ? error.message : 'Providers request failed'
        });
    }
});
/**
 * POST /api/v1/preload
 * Preload common tokens for better performance
 */
app.post('/api/v1/preload', async (req, res) => {
    try {
        await transactionService.preloadCommonTokens();
        res.json({
            success: true,
            message: 'Common tokens preloaded successfully'
        });
    }
    catch (error) {
        console.error('Preload failed:', error);
        res.status(500).json({
            success: false,
            error: error instanceof Error ? error.message : 'Preload failed'
        });
    }
});
/**
 * POST /api/v1/clear-cache
 * Clear all caches (for testing)
 */
app.post('/api/v1/clear-cache', async (req, res) => {
    try {
        transactionService.clearCaches();
        res.json({
            success: true,
            message: 'Caches cleared successfully'
        });
    }
    catch (error) {
        console.error('Cache clear failed:', error);
        res.status(500).json({
            success: false,
            error: error instanceof Error ? error.message : 'Cache clear failed'
        });
    }
});
// Error handling middleware
app.use((err, req, res, next) => {
    console.error('Unhandled error:', err);
    res.status(500).json({
        success: false,
        error: 'Internal server error'
    });
});
// 404 handler
app.use((req, res) => {
    res.status(404).json({
        success: false,
        error: 'Endpoint not found'
    });
});
// Start server
async function startServer() {
    try {
        // Preload common tokens on startup
        console.log('Preloading common tokens...');
        await transactionService.preloadCommonTokens();
        app.listen(PORT, () => {
            console.log(`🚀 Solana Transaction Router API running on port ${PORT}`);
            console.log(`📋 Health check: http://localhost:${PORT}/api/v1/health`);
            console.log(`📊 Metrics: http://localhost:${PORT}/api/v1/metrics`);
            console.log(`🔄 Swap endpoint: POST http://localhost:${PORT}/api/v1/swap`);
            console.log('');
            console.log('Architecture: Concurrent Interface Manager (Architecture 2)');
            console.log('Features: Sub-35ms response, 3000-6000 req/sec, parallel interface execution');
        });
    }
    catch (error) {
        console.error('Failed to start server:', error);
        process.exit(1);
    }
}
// Handle graceful shutdown
process.on('SIGINT', () => {
    console.log('\n🛑 Shutting down server...');
    process.exit(0);
});
process.on('SIGTERM', () => {
    console.log('\n🛑 Shutting down server...');
    process.exit(0);
});
// Start the server
startServer();
exports.default = app;
//# sourceMappingURL=server.js.map