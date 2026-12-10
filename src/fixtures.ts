import { test as base, expect } from '@playwright/test';
import { BASE_URL, TEST_USER } from './config';
import { loginResponseSchema, parseWith } from './schemas';

export type Session = {
  userId: number;
  username: string;
  accessToken: string;
  refreshToken: string;
};

/**
 * Фикстура session входит под тестовым пользователем в отдельном контексте запросов.
 * Поэтому у фикстуры request нет cookies от входа, и тест проверяет именно переданный токен.
 */
export const test = base.extend<{ session: Session }>({
  session: async ({ playwright }, use) => {
    const context = await playwright.request.newContext({ baseURL: BASE_URL });
    const response = await context.post('/auth/login', { data: TEST_USER });
    expect(response.status(), 'вход тестового пользователя').toBe(200);
    const body = parseWith(loginResponseSchema, await response.json());
    await context.dispose();

    await use({
      userId: body.id,
      username: body.username,
      accessToken: body.accessToken,
      refreshToken: body.refreshToken,
    });
  },
});

export { expect };

export function bearer(token: string): Record<string, string> {
  return { Authorization: `Bearer ${token}` };
}
