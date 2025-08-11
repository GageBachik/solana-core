"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.InsufficientLiquidityError = exports.AllInterfacesFailedError = exports.NoHealthyInterfacesError = exports.TransactionCreationError = void 0;
// Error types
class TransactionCreationError extends Error {
    provider;
    latency;
    request;
    constructor(message, provider, latency, request) {
        super(message);
        this.provider = provider;
        this.latency = latency;
        this.request = request;
        this.name = 'TransactionCreationError';
    }
}
exports.TransactionCreationError = TransactionCreationError;
class NoHealthyInterfacesError extends Error {
    constructor(provider) {
        super(`No healthy interfaces available for provider: ${provider}`);
        this.name = 'NoHealthyInterfacesError';
    }
}
exports.NoHealthyInterfacesError = NoHealthyInterfacesError;
class AllInterfacesFailedError extends Error {
    constructor(provider) {
        super(`All interfaces failed for provider: ${provider}`);
        this.name = 'AllInterfacesFailedError';
    }
}
exports.AllInterfacesFailedError = AllInterfacesFailedError;
class InsufficientLiquidityError extends Error {
    constructor(tokenAddress, amount) {
        super(`Insufficient liquidity for token ${tokenAddress}, amount: ${amount}`);
        this.name = 'InsufficientLiquidityError';
    }
}
exports.InsufficientLiquidityError = InsufficientLiquidityError;
//# sourceMappingURL=index.js.map