export const stockKeys = {
  all: ['stock'] as const,
  /** Under `reports`, so every product or purchase write refetches it too. */
  inventory: ['reports', 'inventory'] as const,
  movements: (productId: number, page: number) => ['stock', 'movements', productId, page] as const,
};
