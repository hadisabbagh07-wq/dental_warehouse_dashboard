import type { BarShapeProps } from 'recharts';

/** Rounded-top bar coloured by a token class (SVG presentation attributes can't read CSS variables). */
export function TokenBar({
  x,
  y,
  width,
  height,
  className,
}: Pick<BarShapeProps, 'x' | 'y' | 'width' | 'height'> & { className: string }) {
  if (height <= 0 || width <= 0) return null;
  const radius = Math.min(4, width / 2, height);
  return <rect x={x} y={y} width={width} height={height} rx={radius} ry={radius} className={className} />;
}
