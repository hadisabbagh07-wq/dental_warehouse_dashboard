export const productKeys = {
  all: ['products'] as const,
  lowStock: (limit: number) => ['products', 'low-stock', limit] as const,
};
