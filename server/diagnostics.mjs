// Only emit known error identifiers. Driver messages, connection strings and SQL
// can contain private data, even when the error was raised while parsing a URL.
const knownCodes = new Set([
  'ERR_INVALID_URL', 'INVALID_DB_PROTOCOL', 'ENOENT', 'EACCES',
  'ECONNREFUSED', 'ECONNRESET', 'EHOSTUNREACH', 'ENETUNREACH', 'ETIMEDOUT',
  'ENOTFOUND', 'EAI_AGAIN', 'CONNECT_TIMEOUT', 'CONNECTION_CLOSED',
  'CONNECTION_ENDED', 'CONNECTION_DESTROYED', 'SASL_SIGNATURE_MISMATCH',
  'SELF_SIGNED_CERT_IN_CHAIN', 'DEPTH_ZERO_SELF_SIGNED_CERT',
  'UNABLE_TO_VERIFY_LEAF_SIGNATURE', 'UNABLE_TO_GET_ISSUER_CERT_LOCALLY',
  'CERT_HAS_EXPIRED', 'ERR_TLS_CERT_ALTNAME_INVALID', 'ERR_OSSL_PEM_NO_START_LINE'
]);

export function diagnosticCode(error) {
  for (const item of [error, error?.cause, ...(error instanceof AggregateError ? error.errors : [])]) {
    if (typeof item?.message === 'string' && /tenant or user not found/i.test(item.message)) return 'POOLER_TENANT_NOT_FOUND';
    const code = item?.code;
    if (knownCodes.has(code)) return code;
    if (item?.name === 'PostgresError' && typeof code === 'string' && /^[A-Z0-9]{5}$/.test(code)) return code;
  }
  return 'UNCLASSIFIED';
}
