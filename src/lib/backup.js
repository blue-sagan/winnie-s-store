export function exportState(payload) {
  const result = payload?.result;
  if (!payload?.success || !result) throw new Error('Cloudflare D1 export API returned an unsuccessful response.');
  if (result.status === 'error') throw new Error(result.error || 'Cloudflare D1 export failed.');
  if (result.status === 'complete' && result.result?.signed_url) return { done: true, signedUrl: result.result.signed_url, filename: result.result.filename };
  if (result.status === 'active') return { done: false, bookmark: result.at_bookmark };
  throw new Error('Cloudflare D1 export returned an unknown status.');
}