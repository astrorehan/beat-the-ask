import assert from 'node:assert/strict';

// Interrupt the actual HTTP connection only after the server has executed
// and persisted the submitted purchase. No test hooks in the shop.
export function cutResponse(service, shop, cutAll = false) {
  const trace = { approvals: new Set(), reads: 0, receipts: 0, types: [] };
  const complete = shop.complete.bind(shop);
  shop.complete = (input) => {
    trace.approvals.add(input.id + ':' + input.signature);
    return complete(input);
  };
  service.server.prependListener('request', (req, res) => {
    if (req.url === '/api/state') trace.reads++;
    if (req.url.startsWith('/api/receipts/')) trace.receipts++;
    if (req.url !== '/api/complete') return;
    const end = res.end.bind(res);
    res.end = (bytes) => {
      const body = JSON.parse(bytes);
      trace.types.push([res.statusCode, body.tx?.label || body.code]);
      if (!cutAll && trace.types.length > 1) return end(bytes);
      res.destroy();
      return res;
    };
  });
  return trace;
}

export function checkDelivery(trace, t) {
  assert.equal(trace.approvals.size, 1);
  assert.deepEqual(trace.types[0], [200, 'buy']);
  for (const reply of trace.types.slice(1)) assert.deepEqual(reply, [409, 'Timeout']);
  t.diagnostic(
    '1 signed purchase, 1 accepted POST, ' +
      (trace.types.length - 1) +
      (trace.types.length === 2 ? ' transport retry' : ' transport retries') +
      ' rejected as already used.',
  );
}
