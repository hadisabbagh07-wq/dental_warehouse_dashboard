import { PackageX } from 'lucide-react';
import { Link } from 'react-router';
import { buttonVariants } from '@/core/ui/button-variants';
import { Card } from '@/core/ui/card';
import { EmptyState } from '@/core/ui/states';
import { productsCopy } from '../copy';

/** 404 `product_not_found`: says so and links back to the list. */
export function ProductNotFound() {
  const copy = productsCopy.details;
  return (
    <Card>
      <EmptyState
        icon={PackageX}
        title={copy.notFoundTitle}
        description={copy.notFoundBody}
        action={
          <Link to="/products" className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
            {copy.back}
          </Link>
        }
      />
    </Card>
  );
}
