import { COST_PRICE_NAME } from '@/core/pricing';
import { Card, CardHeader } from '@/core/ui/card';
import { Money } from '@/core/ui/money';
import type { Product, ProductUnit } from '../api/schemas';
import { productsCopy } from '../copy';

const copy = productsCopy.unitsCard;
const th = 'py-2 pe-4 text-start font-medium';

function Price({ unit, tier }: { unit: ProductUnit; tier: 'first' | 'second' | 'cost' }) {
  if (tier !== 'cost' && unit.missing_prices.includes(tier)) {
    return <span className="font-semibold text-warning-text">{productsCopy.unknownPrice}</span>;
  }
  const pair = unit.prices[tier];
  if (!pair) return <span className="text-muted">{copy.none}</span>;
  return (
    <span className="flex flex-col">
      <Money value={pair.usd} currency="usd" className="font-semibold text-ink" />
      <Money value={pair.syp} currency="syp" className="text-sm text-muted" />
    </span>
  );
}

/** v15 §7: the product's units as the server sent them. Display only. */
export function ProductUnitsCard({
  product,
  names,
}: {
  product: Product;
  names: { first: string; second: string };
}) {
  const base = product.units.find((unit) => unit.is_base);
  if (!base) return null;
  return (
    <Card className="desktop:col-span-3">
      <CardHeader title={copy.title} description={copy.hint(base.name)} />
      <table className="w-full text-sm">
        <caption className="sr-only">{copy.title}</caption>
        <thead>
          <tr className="border-b border-border text-muted">
            <th scope="col" className={th}>
              {copy.unit}
            </th>
            <th scope="col" className={th}>
              {copy.contains}
            </th>
            <th scope="col" className={th}>
              {names.first}
            </th>
            <th scope="col" className={th}>
              {names.second}
            </th>
            <th scope="col" className={th}>
              {COST_PRICE_NAME}
            </th>
            <th scope="col" className={th}>
              {copy.barcode}
            </th>
            <th scope="col" className="py-2 text-start font-medium">
              {copy.maxDiscount}
            </th>
          </tr>
        </thead>
        <tbody>
          {product.units.map((unit) => (
            <tr key={unit.id} className="border-b border-border last:border-b-0">
              <th scope="row" className="py-3 pe-4 text-start font-semibold text-ink">
                {unit.is_base ? copy.baseName(unit.name) : unit.name}
              </th>
              <td className="py-3 pe-4 text-ink tabular-nums">
                {unit.is_base ? copy.baseFactor : copy.factor(unit.factor, base.name)}
              </td>
              <td className="py-3 pe-4">
                <Price unit={unit} tier="first" />
              </td>
              <td className="py-3 pe-4">
                <Price unit={unit} tier="second" />
              </td>
              <td className="py-3 pe-4">
                <Price unit={unit} tier="cost" />
              </td>
              <td className="py-3 pe-4 text-ink">
                {unit.barcode === null ? (
                  <span className="text-muted">{copy.none}</span>
                ) : (
                  <bdi dir="ltr">{unit.barcode}</bdi>
                )}
              </td>
              <td className="py-3 text-ink tabular-nums">
                {unit.is_base
                  ? copy.discounts(names, unit.first_max_discount_percent, unit.second_max_discount_percent)
                  : copy.unitDiscounts(
                      names,
                      unit.first_max_discount_percent,
                      unit.second_max_discount_percent,
                    )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}
