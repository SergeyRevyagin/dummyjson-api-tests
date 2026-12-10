export type JwtPayload = Record<string, unknown> & { iat?: number; exp?: number };

function splitJwt(token: string): [string, string, string] {
  const parts = token.split('.');
  if (parts.length !== 3) {
    throw new Error(`Токен не похож на JWT: частей ${parts.length} вместо 3`);
  }
  return [parts[0], parts[1], parts[2]];
}

export function decodeJwtPayload(token: string): JwtPayload {
  const [, payload] = splitJwt(token);
  return JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as JwtPayload;
}

/** Меняет первый символ подписи: заголовок и данные остаются прежними. */
export function withBrokenSignature(token: string): string {
  const [header, payload, signature] = splitJwt(token);
  const firstChar = signature[0] === 'a' ? 'b' : 'a';
  return `${header}.${payload}.${firstChar}${signature.slice(1)}`;
}

/** Подменяет данные токена, оставляя исходную подпись. */
export function withForgedPayload(token: string, changes: Record<string, unknown>): string {
  const [header, , signature] = splitJwt(token);
  const forged = { ...decodeJwtPayload(token), ...changes };
  const payload = Buffer.from(JSON.stringify(forged), 'utf8').toString('base64url');
  return `${header}.${payload}.${signature}`;
}
