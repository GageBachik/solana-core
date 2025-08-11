---
title: Solana Systems Core ROUTER API Design Doc
tags: [solana, agnostic, transaction, api, router]
created: 2025-07-30
---

# The ROUTER API Design Doc

This document outlines the design and implementation of the Solana Systems Core ROUTER API, which serves as a foundational component for interacting with the Solana blockchain. The API is designed to be agnostic, allowing for flexible integration with various systems and applications. It's final goal is to provide the fastest route to any solana liquidity pool.

## Overview

The ROUTER API takes a transaction request from the user, processes it, and determines the optimal path for the transaction to reach its destination on the Solana blockchain. The goal is to minimize latency and maximize throughput by leveraging the most efficient routes available. At the same time we want to provide a simple and intuitive interface for developers to be able to add new pools to the system in a simple and testable way.

## Key Features

- **Agnostic Design**: The API is designed to be independent of specific implementations, allowing for easy integration with various Solana-based applications and services.
- **Optimal Pathfinding**: The API implements advanced algorithms to determine the most efficient route for transactions, taking into account network conditions, liquidity pools, and transaction fees.
- **Scalability**: The API is built to handle a high volume of transactions, ensuring that it can scale with the growing demands of the Solana ecosystem.
- **Extensibility**: Developers can easily add new liquidity pools and transaction types, making the API adaptable to future needs and innovations in the Solana ecosystem.
