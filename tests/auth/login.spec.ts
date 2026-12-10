import { test, expect } from '@playwright/test';
import { TEST_USER } from '../../src/config';
import { decodeJwtPayload } from '../../src/jwt';
import { errorSchema, loginResponseSchema, parseWith } from '../../src/schemas';

test.describe('POST /auth/login', () => {
  test('успешный вход возвращает данные пользователя и пару токенов', async ({ request }) => {
    const response = await request.post('/auth/login', { data: TEST_USER });

    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('application/json');
    const body = parseWith(loginResponseSchema, await response.json());
    expect(body.username).toBe(TEST_USER.username);
    expect(body.accessToken).not.toBe(body.refreshToken);
  });

  test('access token — JWT с id и логином вошедшего пользователя', async ({ request }) => {
    const response = await request.post('/auth/login', { data: TEST_USER });
    expect(response.status()).toBe(200);
    const body = parseWith(loginResponseSchema, await response.json());

    const payload = decodeJwtPayload(body.accessToken);
    expect(payload.id).toBe(body.id);
    expect(payload.username).toBe(body.username);
  });

  test('время жизни access token задаётся параметром expiresInMins', async ({ request }) => {
    const expiresInMins = 5;
    const response = await request.post('/auth/login', { data: { ...TEST_USER, expiresInMins } });
    expect(response.status()).toBe(200);
    const body = parseWith(loginResponseSchema, await response.json());

    const { iat, exp } = decodeJwtPayload(body.accessToken);
    expect(Number(exp) - Number(iat)).toBe(expiresInMins * 60);
  });

  test('без expiresInMins access token живёт 60 минут', async ({ request }) => {
    const response = await request.post('/auth/login', { data: TEST_USER });
    expect(response.status()).toBe(200);
    const body = parseWith(loginResponseSchema, await response.json());

    const { iat, exp } = decodeJwtPayload(body.accessToken);
    expect(Number(exp) - Number(iat)).toBe(60 * 60);
  });

  test('токены дублируются в cookies ответа', async ({ request }) => {
    const response = await request.post('/auth/login', { data: TEST_USER });
    expect(response.status()).toBe(200);

    const cookies = response
      .headersArray()
      .filter((header) => header.name.toLowerCase() === 'set-cookie')
      .map((header) => header.value);
    expect(cookies.some((cookie) => cookie.startsWith('accessToken='))).toBe(true);
    expect(cookies.some((cookie) => cookie.startsWith('refreshToken='))).toBe(true);
  });

  const rejectedLogins = [
    { name: 'неверный пароль', data: { username: TEST_USER.username, password: 'wrong-password' } },
    { name: 'несуществующий пользователь', data: { username: 'no-such-user-0000', password: 'any-password' } },
    { name: 'нет пароля', data: { username: TEST_USER.username } },
    { name: 'нет логина', data: { password: TEST_USER.password } },
    { name: 'пустое тело', data: {} },
  ];

  for (const { name, data } of rejectedLogins) {
    test(`вход отклоняется с кодом 400: ${name}`, async ({ request }) => {
      const response = await request.post('/auth/login', { data });

      expect(response.status()).toBe(400);
      parseWith(errorSchema, await response.json());
    });
  }
});
