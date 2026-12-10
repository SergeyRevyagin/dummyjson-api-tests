import { test, expect, type APIRequestContext } from '@playwright/test';
import { parseWith, partialProductListSchema, productListSchema } from '../../src/schemas';

async function search(request: APIRequestContext, query: string) {
  const response = await request.get(`/products/search${query}`);
  expect(response.status(), `GET /products/search${query}`).toBe(200);
  return response.json();
}

test.describe('GET /products/search', () => {
  test('q=phone находит только товары, где встречается «phone»', async ({ request }) => {
    const result = parseWith(productListSchema, await search(request, '?q=phone'));

    expect(result.total).toBeGreaterThan(0);
    expect(result.products.length).toBeGreaterThan(0);
    expect(result.products.length).toBeLessThanOrEqual(result.total);
    for (const product of result.products) {
      expect(JSON.stringify(product).toLowerCase(), `товар ${product.id}`).toContain('phone');
    }
  });

  test('запрос без совпадений возвращает пустой список', async ({ request }) => {
    const result = parseWith(productListSchema, await search(request, '?q=zzqqxx-no-such-product'));

    expect(result.total).toBe(0);
    expect(result.products).toEqual([]);
  });

  test('limit и skip работают и для поиска', async ({ request }) => {
    const all = parseWith(productListSchema, await search(request, '?q=phone&limit=0'));
    const page = parseWith(productListSchema, await search(request, '?q=phone&limit=3&skip=2'));

    expect(page.total).toBe(all.total);
    expect(page.products.map((product) => product.id)).toEqual(
      all.products.slice(2, 5).map((product) => product.id),
    );
  });

  test('select работает и для поиска', async ({ request }) => {
    const result = parseWith(partialProductListSchema, await search(request, '?q=phone&select=title'));

    expect(result.products.length).toBeGreaterThan(0);
    for (const product of result.products) {
      expect(Object.keys(product).sort()).toEqual(['id', 'title']);
    }
  });
});
