import { test, expect } from '@playwright/test';
import { z } from 'zod';
import {
  categoryListSchema,
  categorySchema,
  parseWith,
  partialProductListSchema,
  productListSchema,
} from '../../src/schemas';

test.describe('Категории товаров', () => {
  test('GET /products/categories отдаёт slug, имя и ссылку на товары категории', async ({ request }) => {
    const response = await request.get('/products/categories');

    expect(response.status()).toBe(200);
    const categories = parseWith(z.array(categorySchema), await response.json());
    expect(categories.length).toBeGreaterThan(0);
    for (const category of categories) {
      expect(category.url).toMatch(new RegExp(`/products/category/${category.slug}$`));
    }
  });

  test('GET /products/category-list совпадает со slug из /products/categories', async ({ request }) => {
    const listResponse = await request.get('/products/category-list');
    expect(listResponse.status()).toBe(200);
    const names = parseWith(categoryListSchema, await listResponse.json());

    const categories = parseWith(z.array(categorySchema), await (await request.get('/products/categories')).json());

    expect([...names].sort()).toEqual(categories.map((category) => category.slug).sort());
    expect(new Set(names).size).toBe(names.length);
  });

  test('GET /products/category/{slug} отдаёт только товары этой категории', async ({ request }) => {
    const response = await request.get('/products/category/smartphones');

    expect(response.status()).toBe(200);
    const page = parseWith(productListSchema, await response.json());
    expect(page.total).toBeGreaterThan(0);
    for (const product of page.products) {
      expect(product.category, `товар ${product.id}`).toBe('smartphones');
    }
  });

  test('число товаров каждой категории совпадает с общим списком', async ({ request }) => {
    const names = parseWith(categoryListSchema, await (await request.get('/products/category-list')).json());
    const all = parseWith(
      partialProductListSchema,
      await (await request.get('/products?limit=0&select=category')).json(),
    );

    const expected = new Map<string, number>();
    for (const product of all.products) {
      const category = String(product.category);
      expected.set(category, (expected.get(category) ?? 0) + 1);
    }

    let categorized = 0;
    for (const name of names) {
      const response = await request.get(`/products/category/${name}?limit=0&select=category`);
      expect(response.status(), name).toBe(200);
      const page = parseWith(partialProductListSchema, await response.json());
      expect(page.total, name).toBe(expected.get(name) ?? 0);
      categorized += page.total;
    }
    expect(categorized).toBe(all.total);
  });

  test('неизвестная категория возвращает пустой список', async ({ request }) => {
    const response = await request.get('/products/category/no-such-category-0000');

    expect(response.status()).toBe(200);
    const page = parseWith(productListSchema, await response.json());
    expect(page.total).toBe(0);
    expect(page.products).toEqual([]);
  });
});
