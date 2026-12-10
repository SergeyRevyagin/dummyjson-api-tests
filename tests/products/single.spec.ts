import { test, expect } from '@playwright/test';
import { errorSchema, parseWith, productListSchema, productSchema } from '../../src/schemas';

const MISSING_ID = 999999;

test.describe('GET /products/{id}', () => {
  test('товар по id соответствует схеме', async ({ request }) => {
    const response = await request.get('/products/1');

    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('application/json');
    const product = parseWith(productSchema, await response.json());
    expect(product.id).toBe(1);
  });

  test('карточка товара совпадает с его записью в общем списке', async ({ request }) => {
    const list = parseWith(productListSchema, await (await request.get('/products?limit=5&skip=5')).json());
    const fromList = list.products[0];

    const response = await request.get(`/products/${fromList.id}`);

    expect(response.status()).toBe(200);
    expect(parseWith(productSchema, await response.json())).toEqual(fromList);
  });

  test('select оставляет у товара только перечисленные поля и id', async ({ request }) => {
    const response = await request.get('/products/1?select=title,price');

    expect(response.status()).toBe(200);
    expect(Object.keys(await response.json()).sort()).toEqual(['id', 'price', 'title']);
  });

  test('несуществующий id — 404', async ({ request }) => {
    const response = await request.get(`/products/${MISSING_ID}`);

    expect(response.status()).toBe(404);
    parseWith(errorSchema, await response.json());
  });
});
