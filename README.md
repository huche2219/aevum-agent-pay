# AevumPay — Agentic `tUSD8` Stablecoin Payment & Guardrail Escrow

Built for **Aevum Builder Challenge #1 (QDay)** on DoraHacks.

## Overview
AevumPay is an end-to-end stablecoin payment application designed **for humans and AI agents** on the **Aevum testnet (`tUSD8`)**:
- **Policy-Guarded Agent Spending:** Humans fund a `tUSD8` allowance with per-transaction caps, daily budgets, and recipient allowlists.
- **Milestone Escrow for Agent Tasks:** Agents propose deliverables, attach verifiable receipts, and settle `tUSD8` payouts cleanly on approval.
- **Verifiable Testnet Integration:** Supports EIP-1193 browser wallets + configurable `AEVUM_RPC_URL` and `TUSD8_CONTRACT` environment variables for live Aevum testnet transactions.
- **Zero-Dependency Runtime & Docker Image:** Runs directly on Node 22 with `node server.mjs` or via the included `Dockerfile`.

## Quick Start
```bash
# Local run
node server.mjs
# Open http://127.0.0.1:8787

# Run automated verification tests
node test.mjs

# Docker build & run
docker build -t aevumpay .
docker run -p 8787:8787 -e AEVUM_RPC_URL=<rpc> -e TUSD8_CONTRACT=<addr> aevumpay
```
