import { test, expect, type APIRequestContext } from '@playwright/test';
import { parseWith, partialProductListSchema, productListSchema } from '../../src/schemas';

async function getProducts(request: APIRequestContext, query: string) {
  const response = await request.get(`/products${query}`);
  expect(response.status(), `GET /products${query}`).toBe(200);
  return response.json();
}

function ascending(values: number[]): number[] {
  return [...values].sort((left, right) => left - right);
}

test.describe('GET /products', () => {
  test('по умолчанию отдаётся первая страница из 30 товаров', async ({ request }) => {
    const page = parseWith(productListSchema, await getProducts(request, ''));

    expect(page.skip).toBe(0);
    expect(page.limit).toBe(30);
    expect(page.total).toBeGreaterThan(0);
    expect(page.products).toHaveLength(Math.min(30, page.total));
  });

  test('limit и skip сдвигают окно выборки', async ({ request }) => {
    const firstTwenty = parseWith(productListSchema, await getProducts(request, '?limit=20'));
    const page = parseWith(productListSchema, await getProducts(request, '?limit=10&skip=10'));

    expect(page.limit).toBe(10);
    expect(page.skip).toBe(10);
    expect(page.total).toBe(firstTwenty.total);
    expect(page.products.map((product) => product.id)).toEqual(
      firstTwenty.products.slice(10, 20).map((product) => product.id),
    );
  });

  test('limit=0 отдаёт все товары без повторов', async ({ request }) => {
    const all = parseWith(productListSchema, await getProducts(request, '?limit=0'));

    expect(all.products).toHaveLength(all.total);
    const ids = all.products.map((product) => product.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  test('skip за концом списка даёт пустую страницу', async ({ request }) => {
    const page = parseWith(productListSchema, await getProducts(request, '?skip=100000'));

    expect(page.products).toEqual([]);
    expect(page.total).toBeGreaterThan(0);
  });

  test('select оставляет только перечисленные поля и id', async ({ request }) => {
    const page = parseWith(partialProductListSchema, await getProducts(request, '?limit=5&select=title,price'));

    expect(page.products).toHaveLength(5);
    for (const product of page.products) {
      expect(Object.keys(product).sort()).toEqual(['id', 'price', 'title']);
    }
  });

  test('select можно передать несколькими параметрами', async ({ request }) => {
    const page = parseWith(
      partialProductListSchema,
      await getProducts(request, '?limit=5&select=title&select=price'),
    );

    for (const product of page.products) {
      expect(Object.keys(product).sort()).toEqual(['id', 'price', 'title']);
    }
  });

  test('sortBy=price&order=asc сортирует по возрастанию цены', async ({ request }) => {
    const page = parseWith(
      partialProductListSchema,
      await getProducts(request, '?limit=0&select=price&sortBy=price&order=asc'),
    );

    const prices = page.products.map((product) => Number(product.price));
    expect(prices.length).toBe(page.total);
    expect(prices).toEqual(ascending(prices));
  });

  test('sortBy=price&order=desc сортирует по убыванию цены', async ({ request }) => {
    const page = parseWith(
      partialProductListSchema,
      await getProducts(request, '?limit=0&select=price&sortBy=price&order=desc'),
    );

    const prices = page.products.map((product) => Number(product.price));
    expect(prices).toEqual(ascending(prices).reverse());
  });

  test('сортировка применяется до разбиения на страницы', async ({ request }) => {
    const all = parseWith(partialProductListSchema, await getProducts(request, '?limit=0&select=price'));
    const cheapest = parseWith(
      partialProductListSchema,
      await getProducts(request, '?limit=3&select=price&sortBy=price&order=asc'),
    );

    const allPrices = ascending(all.products.map((product) => Number(product.price)));
    expect(cheapest.products.map((product) => Number(product.price))).toEqual(allPrices.slice(0, 3));
  });

  test('delay задерживает ответ на указанное время', async ({ request }) => {
    const delayMs = 1500;
    const startedAt = Date.now();

    await getProducts(request, `?limit=1&delay=${delayMs}`);

    expect(Date.now() - startedAt).toBeGreaterThanOrEqual(delayMs);
  });
});
