# Steps for creating a new interface for the ROUTER API

## ROUTER API Raydium Interface Example

1. **Figure out how to manually create the transaction**:
   - Understand the structure of the transaction required by the liquidity pool provider without using any sdk. I always start by doing a manual transaction on the LP site. [Explorer Link](https://explorer.solana.com/tx/4EqK1FbFgqntYGDkg3KrtLoHwWWcufgnT7AxYVrSt2yer2M5PTX5izv2pESZTGsEH8dFSsHNAztvfEFrsV3Fmtg9)
   - Identify the necessary accounts and instructions needed for the transaction. It's often useful to see if they have any sdks for examples, or see if you can get the idl from explorer or their website. [Raydium Source](https://github.com/raydium-io/raydium-sdk-V2) + [Raydium IDL](https://explorer.solana.com/address/CAMMCzo5YL8w4VFF8KVHrK22GGUsp5VTaW7grrKgrWqK/idl)
2. **Create a new interface file**:
