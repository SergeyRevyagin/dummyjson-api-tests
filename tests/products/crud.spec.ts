import { test, expect, type APIRequestContext } from '@playwright/test';
import { deletedProductSchema, errorSchema, parseWith, productListSchema, productSchema } from '../../src/schemas';

const PRODUCT_ID = 1;
const MISSING_ID = 999999;

async function getProduct(request: APIRequestContext, id: number) {
  const response = await request.get(`/products/${id}`);
  expect(response.status(), `GET /products/${id}`).toBe(200);
  return parseWith(productSchema, await response.json());
}

test.describe('POST /products/add', () => {
  const newProduct = { title: 'BMW Pencil', price: 9.99, brand: 'BMW', category: 'stationery' };

  test('возвращает 201 и созданный товар со следующим id', async ({ request }) => {
    const list = parseWith(productListSchema, await (await request.get('/products?limit=1')).json());

    const response = await request.post('/products/add', { data: newProduct });

    expect(response.status()).toBe(201);
    const created = await response.json();
    expect(created).toMatchObject(newProduct);
    expect(created.id).toBe(list.total + 1);
  });

  test('созданный товар не сохраняется на сервере', async ({ request }) => {
    const response = await request.post('/products/add', { data: newProduct });
    expect(response.status()).toBe(201);
    const created = await response.json();

    const lookup = await request.get(`/products/${created.id}`);

    expect(lookup.status()).toBe(404);
  });
});

for (const method of ['put', 'patch'] as const) {
  const METHOD = method.toUpperCase();

  test.describe(`${METHOD} /products/{id}`, () => {
    test('меняет только переданные поля', async ({ request }) => {
      const original = await getProduct(request, PRODUCT_ID);
      const title = `Изменено через ${METHOD}`;

      const response = await request[method](`/products/${PRODUCT_ID}`, { data: { title } });

      expect(response.status()).toBe(200);
      const updated = await response.json();
      expect(updated.id).toBe(PRODUCT_ID);
      expect(updated.title).toBe(title);
      expect(updated.price).toBe(original.price);
      expect(updated.category).toBe(original.category);
      expect(updated.description).toBe(original.description);
    });

    test('изменение не сохраняется на сервере', async ({ request }) => {
      const original = await getProduct(request, PRODUCT_ID);

      const response = await request[method](`/products/${PRODUCT_ID}`, {
        data: { title: `Изменено через ${METHOD}` },
      });
      expect(response.status()).toBe(200);

      expect((await getProduct(request, PRODUCT_ID)).title).toBe(original.title);
    });

    test('несуществующий товар — 404', async ({ request }) => {
      const response = await request[method](`/products/${MISSING_ID}`, { data: { title: 'x' } });

      expect(response.status()).toBe(404);
      parseWith(errorSchema, await response.json());
    });
  });
}

test.describe('DELETE /products/{id}', () => {
  test('возвращает товар с признаком удаления и датой удаления', async ({ request }) => {
    const original = await getProduct(request, PRODUCT_ID);

    const response = await request.delete(`/products/${PRODUCT_ID}`);

    expect(response.status()).toBe(200);
    const deleted = parseWith(deletedProductSchema, await response.json());
    expect(deleted.id).toBe(PRODUCT_ID);
    expect(deleted.title).toBe(original.title);
    expect(deleted.isDeleted).toBe(true);
  });

  test('удаление не сохраняется на сервере', async ({ request }) => {
    const response = await request.delete(`/products/${PRODUCT_ID}`);
    expect(response.status()).toBe(200);

    const lookup = await request.get(`/products/${PRODUCT_ID}`);

    expect(lookup.status()).toBe(200);
  });

  test('несуществующий товар — 404', async ({ request }) => {
    const response = await request.delete(`/products/${MISSING_ID}`);

    expect(response.status()).toBe(404);
    parseWith(errorSchema, await response.json());
  });
});
