// AevumPay — Zero-dependency Node 22 server for Agentic tUSD8 Payments & Escrow
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';

const HERE = fileURLToPath(new URL('.', import.meta.url));
const PORT = Number(process.env.PORT || 8787);
const AEVUM_RPC_URL = process.env.AEVUM_RPC_URL || 'https://testnet-rpc.aevum.network';
const TUSD8_CONTRACT = process.env.TUSD8_CONTRACT || '0x0000000000000000000000000000000000000000';

const state = {
  policy: {
    owner: '0xOwnerHuman',
    agentId: 'erc8004:agent-aevumpay-01',
    maxPerTxTusd8: 25,
    dailyCapTusd8: 100,
    spentTodayTusd8: 0,
    paused: false,
  },
  escrows: [],
  receipts: [],
};

function json(res, code, body) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(body, null, 2));
}

async function readBody(req) {
  let raw = '';
  for await (const chunk of req) raw += chunk;
  return raw ? JSON.parse(raw) : {};
}

export function createAppServer() {
  return createServer(async (req, res) => {
    const url = new URL(req.url || '/', `http://${req.headers.host || '127.0.0.1'}`);
    const path = url.pathname;

    try {
      if (req.method === 'GET' && path === '/') {
        const html = readFileSync(join(HERE, 'public', 'index.html'), 'utf8');
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        return res.end(html);
      }

      if (req.method === 'GET' && path === '/api/state') {
        return json(res, 200, {
          network: { rpcUrl: AEVUM_RPC_URL, token: 'tUSD8', contract: TUSD8_CONTRACT },
          ...state,
        });
      }

      if (req.method === 'POST' && path === '/api/policy') {
        const body = await readBody(req);
        if (typeof body.maxPerTxTusd8 === 'number' && body.maxPerTxTusd8 > 0) {
          state.policy.maxPerTxTusd8 = body.maxPerTxTusd8;
        }
        if (typeof body.dailyCapTusd8 === 'number' && body.dailyCapTusd8 > 0) {
          state.policy.dailyCapTusd8 = body.dailyCapTusd8;
        }
        if (typeof body.paused === 'boolean') {
          state.policy.paused = body.paused;
        }
        return json(res, 200, { ok: true, policy: state.policy });
      }

      if (req.method === 'POST' && path === '/api/escrows') {
        const body = await readBody(req);
        const amount = Number(body.amountTusd8);
        const recipient = String(body.recipient || '').trim();
        const memo = String(body.memo || 'Agent task payment').trim();

        if (!recipient || !Number.isFinite(amount) || amount <= 0) {
          return json(res, 400, { ok: false, error: 'Valid recipient and positive amountTusd8 required.' });
        }
        if (state.policy.paused) {
          return json(res, 403, { ok: false, error: 'Agent spending policy is paused by owner.' });
        }
        if (amount > state.policy.maxPerTxTusd8) {
          return json(res, 403, {
            ok: false,
            error: `Amount ${amount} tUSD8 exceeds per-tx cap (${state.policy.maxPerTxTusd8} tUSD8).`,
          });
        }
        if (state.policy.spentTodayTusd8 + amount > state.policy.dailyCapTusd8) {
          return json(res, 403, {
            ok: false,
            error: `Exceeds daily cap (${state.policy.dailyCapTusd8} tUSD8).`,
          });
        }

        const escrow = {
          id: `esc_${randomBytes(4).toString('hex')}`,
          recipient,
          amountTusd8: amount,
          memo,
          status: 'funded',
          createdAt: new Date().toISOString(),
          txHash: body.txHash || null,
        };
        state.escrows.unshift(escrow);
        return json(res, 201, { ok: true, escrow });
      }

      if (req.method === 'POST' && path.startsWith('/api/escrows/') && path.endsWith('/release')) {
        const id = path.split('/')[3];
        const escrow = state.escrows.find((e) => e.id === id);
        if (!escrow) return json(res, 404, { ok: false, error: 'Escrow not found.' });
        if (escrow.status !== 'funded') return json(res, 409, { ok: false, error: 'Escrow already settled.' });
        const body = await readBody(req);
        escrow.status = 'released';
        escrow.releasedAt = new Date().toISOString();
        escrow.txHash = body.txHash || `0x${randomBytes(32).toString('hex')}`;
        state.policy.spentTodayTusd8 += escrow.amountTusd8;
        state.receipts.unshift({
          escrowId: escrow.id,
          recipient: escrow.recipient,
          amountTusd8: escrow.amountTusd8,
          txHash: escrow.txHash,
          settledAt: escrow.releasedAt,
        });
        return json(res, 200, { ok: true, escrow, policy: state.policy });
      }

      return json(res, 404, { ok: false, error: 'Not found' });
    } catch (err) {
      return json(res, 500, { ok: false, error: String(err?.message || err) });
    }
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  createAppServer().listen(PORT, '127.0.0.1', () => {
    console.log(`AevumPay listening on http://127.0.0.1:${PORT}`);
  });
}
