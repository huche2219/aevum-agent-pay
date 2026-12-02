import assert from 'node:assert/strict';
import { createAppServer } from './server.mjs';

const server = createAppServer();
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const { port } = server.address();
const base = `http://127.0.0.1:${port}`;

try {
  // 1. Reject payment above per-tx cap (25 tUSD8)
  const blocked = await fetch(`${base}/api/escrows`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ recipient: '0x1234', amountTusd8: 40, memo: 'Over cap' }),
  });
  assert.equal(blocked.status, 403);

  // 2. Fund valid escrow (15 tUSD8)
  const created = await (await fetch(`${base}/api/escrows`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ recipient: '0x1234', amountTusd8: 15, memo: 'Audit delivery' }),
  })).json();
  assert.equal(created.ok, true);
  assert.equal(created.escrow.status, 'funded');

  // 3. Release escrow and verify spentToday + receipt
  const released = await (await fetch(`${base}/api/escrows/${created.escrow.id}/release`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{}',
  })).json();
  assert.equal(released.ok, true);
  assert.equal(released.escrow.status, 'released');
  assert.equal(released.policy.spentTodayTusd8, 15);
  console.log('ALL AevumPay tests passed:', released.escrow.id, released.escrow.txHash);
} finally {
  server.close();
}
