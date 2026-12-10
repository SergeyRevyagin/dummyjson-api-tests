import { TEST_USER } from '../../src/config';
import { bearer, expect, test } from '../../src/fixtures';
import { errorSchema, parseWith, productListSchema, productSchema } from '../../src/schemas';

test.describe('Товары от имени пользователя: /auth/products', () => {
  test('GET /auth/products с токеном отдаёт тот же список, что и открытый /products', async ({
    request,
    session,
  }) => {
    const response = await request.get('/auth/products?limit=5', {
      headers: bearer(session.accessToken),
    });

    expect(response.status()).toBe(200);
    const page = parseWith(productListSchema, await response.json());

    const open = parseWith(productListSchema, await (await request.get('/products?limit=5')).json());
    expect(page.products.map((product) => product.id)).toEqual(open.products.map((product) => product.id));
    expect(page.total).toBe(open.total);
  });

  test('GET /auth/products/1 с токеном отдаёт товар', async ({ request, session }) => {
    const response = await request.get('/auth/products/1', { headers: bearer(session.accessToken) });

    expect(response.status()).toBe(200);
    const product = parseWith(productSchema, await response.json());
    expect(product.id).toBe(1);
  });

  test('GET /auth/products без токена — 401', async ({ request }) => {
    const response = await request.get('/auth/products');

    expect(response.status()).toBe(401);
    parseWith(errorSchema, await response.json());
  });

  test('GET /auth/products с произвольной строкой вместо токена — 401', async ({ request }) => {
    const response = await request.get('/auth/products', { headers: bearer('not-a-real-token') });

    expect(response.status()).toBe(401);
    parseWith(errorSchema, await response.json());
  });
});

test.describe('POST /auth/logout', () => {
  test('после выхода cookies с токенами сброшены', async ({ request }) => {
    const login = await request.post('/auth/login', { data: TEST_USER });
    expect(login.status()).toBe(200);

    const logout = await request.post('/auth/logout');
    expect(logout.status()).toBe(200);
    expect(typeof (await logout.json()).message).toBe('string');

    const me = await request.get('/auth/me');
    expect(me.status()).toBe(401);
  });

  test('выход без входа — 401', async ({ request }) => {
    const response = await request.post('/auth/logout');

    expect(response.status()).toBe(401);
    parseWith(errorSchema, await response.json());
  });
});
