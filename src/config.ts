export const BASE_URL = process.env.BASE_URL ?? 'https://dummyjson.com';

/** Публичный демо-пользователь из документации dummyjson. */
export const TEST_USER = {
  username: process.env.DUMMYJSON_USERNAME ?? 'emilys',
  password: process.env.DUMMYJSON_PASSWORD ?? 'emilyspass',
};
