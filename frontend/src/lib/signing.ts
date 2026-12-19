// Only explicit unsupported-method errors during signing permit a wallet fallback.
// A rejection deeper in a wrapped error takes precedence over the outer message.
function unsupportedSigningMethod(error: unknown): boolean {
  const seen = new Set<object>()
  let unsupported = false
  while (error && typeof error === 'object') {
    if (seen.has(error)) return false
    seen.add(error)
    const { code, name, cause } = error as { code?: unknown; name?: string; cause?: unknown }
    if (Number(code) === 4001 || name === 'UserRejectedRequestError') return false
    if (
      code === -32601 ||
      code === -32602 ||
      code === 4200 ||
      name === 'MethodNotSupportedRpcError' ||
      name === 'UnsupportedMethodError' ||
      name === 'InvalidParamsRpcError'
    ) unsupported = true
    error = cause
  }
  return unsupported
}

export async function signOnce<Raw, Result>(
  sign: () => Promise<Raw>,
  submit: (raw: Raw) => Promise<Result>,
  fallback: () => Promise<Result>,
): Promise<Result> {
  let raw: Raw
  try {
    raw = await sign()
  } catch (error) {
    if (!unsupportedSigningMethod(error)) throw error
    return fallback()
  }
  // After submission a missing response does not imply the transaction failed.
  return submit(raw)
}
