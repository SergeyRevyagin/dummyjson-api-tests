import { z } from 'zod';

const isoDate = z.string().refine((value) => !Number.isNaN(Date.parse(value)), {
  message: 'Ожидалась дата в формате ISO 8601',
});

export const productSchema = z.object({
  id: z.number().int().positive(),
  title: z.string().min(1),
  description: z.string(),
  category: z.string().min(1),
  price: z.number().positive(),
  discountPercentage: z.number().nonnegative(),
  rating: z.number().min(0).max(5),
  stock: z.number().int().nonnegative(),
  tags: z.array(z.string()),
  brand: z.string().optional(),
  sku: z.string().min(1),
  weight: z.number(),
  dimensions: z.object({
    width: z.number(),
    height: z.number(),
    depth: z.number(),
  }),
  warrantyInformation: z.string(),
  shippingInformation: z.string(),
  availabilityStatus: z.string(),
  reviews: z.array(
    z.object({
      rating: z.number().min(0).max(5),
      comment: z.string(),
      date: isoDate,
      reviewerName: z.string(),
      reviewerEmail: z.string().email(),
    }),
  ),
  returnPolicy: z.string(),
  minimumOrderQuantity: z.number().int().positive(),
  meta: z.object({
    createdAt: isoDate,
    updatedAt: isoDate,
    barcode: z.string(),
    qrCode: z.string(),
  }),
  images: z.array(z.string().url()),
  thumbnail: z.string().url(),
});

export const pageSchema = <T extends z.ZodTypeAny>(item: T) =>
  z.object({
    products: z.array(item),
    total: z.number().int().nonnegative(),
    skip: z.number().int().nonnegative(),
    limit: z.number().int().nonnegative(),
  });

export const productListSchema = pageSchema(productSchema);

/** Товар, у которого через select оставлена часть полей. */
export const partialProductListSchema = pageSchema(
  z.object({ id: z.number().int().positive() }).passthrough(),
);

export const deletedProductSchema = z
  .object({
    id: z.number().int().positive(),
    title: z.string().min(1),
    isDeleted: z.literal(true),
    deletedOn: isoDate,
  })
  .passthrough();

export const categorySchema = z.object({
  slug: z.string().min(1),
  name: z.string().min(1),
  url: z.string().url(),
});

export const categoryListSchema = z.array(z.string().min(1));

export const errorSchema = z.object({
  message: z.string().min(1),
});

export const tokensSchema = z.object({
  accessToken: z.string().min(1),
  refreshToken: z.string().min(1),
});

export const authUserSchema = z.object({
  id: z.number().int().positive(),
  username: z.string().min(1),
  email: z.string().email(),
  firstName: z.string(),
  lastName: z.string(),
  gender: z.string(),
  image: z.string().url(),
});

export const loginResponseSchema = authUserSchema.merge(tokensSchema);

export function parseWith<T extends z.ZodTypeAny>(schema: T, data: unknown): z.infer<T> {
  const result = schema.safeParse(data);
  if (!result.success) {
    const issues = JSON.stringify(result.error.issues.slice(0, 10), null, 2);
    throw new Error(`Ответ не соответствует схеме:\n${issues}`);
  }
  return result.data;
}
