import { TEST_USER } from '../../src/config';
import { bearer, expect, test } from '../../src/fixtures';
import { decodeJwtPayload } from '../../src/jwt';
import { errorSchema, parseWith, tokensSchema } from '../../src/schemas';

const REFRESH_REJECTED = [401, 403];

test.describe('POST /auth/refresh', () => {
  test('по refresh token выдаётся новая пара токенов, новый access token рабочий', async ({
    request,
    session,
  }) => {
    const response = await request.post('/auth/refresh', {
      data: { refreshToken: session.refreshToken },
    });

    expect(response.status()).toBe(200);
    const tokens = parseWith(tokensSchema, await response.json());

    const me = await request.get('/auth/me', { headers: bearer(tokens.accessToken) });
    expect(me.status()).toBe(200);
    expect((await me.json()).username).toBe(session.username);
  });

  test('время жизни нового access token задаётся параметром expiresInMins', async ({
    request,
    session,
  }) => {
    const expiresInMins = 15;
    const response = await request.post('/auth/refresh', {
      data: { refreshToken: session.refreshToken, expiresInMins },
    });

    expect(response.status()).toBe(200);
    const tokens = parseWith(tokensSchema, await response.json());
    const { iat, exp } = decodeJwtPayload(tokens.accessToken);
    expect(Number(exp) - Number(iat)).toBe(expiresInMins * 60);
  });

  test('новый refresh token тоже обменивается на токены', async ({ request, session }) => {
    const first = await request.post('/auth/refresh', {
      data: { refreshToken: session.refreshToken },
    });
    expect(first.status()).toBe(200);
    const firstTokens = parseWith(tokensSchema, await first.json());

    const second = await request.post('/auth/refresh', {
      data: { refreshToken: firstTokens.refreshToken },
    });

    expect(second.status()).toBe(200);
    parseWith(tokensSchema, await second.json());
  });

  test('без refresh token в теле используется токен из cookies', async ({ request }) => {
    const login = await request.post('/auth/login', { data: TEST_USER });
    expect(login.status()).toBe(200);

    const response = await request.post('/auth/refresh', { data: {} });

    expect(response.status()).toBe(200);
    parseWith(tokensSchema, await response.json());
  });

  test('с произвольной строкой вместо refresh token — отказ', async ({ request }) => {
    const response = await request.post('/auth/refresh', {
      data: { refreshToken: 'not-a-real-token' },
    });

    expect(REFRESH_REJECTED).toContain(response.status());
    parseWith(errorSchema, await response.json());
  });

  test('без refresh token и без cookies — отказ', async ({ request }) => {
    const response = await request.post('/auth/refresh', { data: {} });

    expect(REFRESH_REJECTED).toContain(response.status());
    parseWith(errorSchema, await response.json());
  });
});
