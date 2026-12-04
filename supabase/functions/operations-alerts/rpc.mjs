// Supabase void RPCs may return HTTP 204 with no JSON body.
// Only these two operations may succeed without a result; send guards still
// require their explicit boolean/text values in the authenticated handler.
const voidRpcs = new Set(['finish_operations_alert', 'record_operations_backup']);
const allowedRpcs = new Set([...voidRpcs, 'claim_operations_monitor', 'evaluate_operations_alerts', 'begin_operations_alert']);

export function makeAlertRpc({url, key, request = fetch}) {
  return async (name, args) => {
    if (!url || !key || !allowedRpcs.has(name)) return {error: true};
    try {
      const response = await request(`${url}/rest/v1/rpc/${name}`, {
        method: 'POST', redirect: 'error', signal: AbortSignal.timeout(15000),
        headers: {apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json'},
        body: JSON.stringify(args),
      });
      if (!response.ok) return {error: true};
      const body = await response.text();
      if (!body.trim()) return voidRpcs.has(name) ? {data: null, error: false} : {error: true};
      const data = JSON.parse(body);
      if (voidRpcs.has(name) && data !== null) return {error: true};
      return {data, error: false};
    } catch {
      // No retries or raw provider/database errors, especially after a send.
      return {error: true};
    }
  };
}
