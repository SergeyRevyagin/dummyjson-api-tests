import { TEST_USER } from '../../src/config';
import { bearer, expect, test } from '../../src/fixtures';
import { withBrokenSignature, withForgedPayload } from '../../src/jwt';
import { authUserSchema, errorSchema, parseWith } from '../../src/schemas';

const INVALID_SIGNATURE_DEFECT = {
  type: 'Известный дефект',
  description: 'JWT с неверной подписью: API отвечает 500 вместо 401 из OpenAPI-спецификации',
};

test.describe('GET /auth/me', () => {
  test('по access token возвращается вошедший пользователь', async ({ request, session }) => {
    const response = await request.get('/auth/me', { headers: bearer(session.accessToken) });

    expect(response.status()).toBe(200);
    const user = parseWith(authUserSchema, await response.json());
    expect(user.id).toBe(session.userId);
    expect(user.username).toBe(session.username);
  });

  test('после входа токен принимается из cookies без заголовка Authorization', async ({ request }) => {
    const login = await request.post('/auth/login', { data: TEST_USER });
    expect(login.status()).toBe(200);

    const response = await request.get('/auth/me');

    expect(response.status()).toBe(200);
    const user = parseWith(authUserSchema, await response.json());
    expect(user.username).toBe(TEST_USER.username);
  });

  test('без токена — 401', async ({ request }) => {
    const response = await request.get('/auth/me');

    expect(response.status()).toBe(401);
    parseWith(errorSchema, await response.json());
  });

  test('с произвольной строкой вместо токена — 401', async ({ request }) => {
    const response = await request.get('/auth/me', { headers: bearer('not-a-real-token') });

    expect(response.status()).toBe(401);
    parseWith(errorSchema, await response.json());
  });

  test(
    'с испорченной подписью токена — 401',
    { annotation: INVALID_SIGNATURE_DEFECT },
    async ({ request, session }) => {
      test.fail();
      const response = await request.get('/auth/me', {
        headers: bearer(withBrokenSignature(session.accessToken)),
      });

      expect(response.status()).toBe(401);
      parseWith(errorSchema, await response.json());
    },
  );

  test(
    'с подменённым id в токене — 401',
    { annotation: INVALID_SIGNATURE_DEFECT },
    async ({ request, session }) => {
      test.fail();
      const forged = withForgedPayload(session.accessToken, { id: session.userId + 1 });
      const response = await request.get('/auth/me', { headers: bearer(forged) });

      expect(response.status()).toBe(401);
      parseWith(errorSchema, await response.json());
    },
  );
});
