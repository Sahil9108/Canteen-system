export function VegIndicator({ isVeg }: { isVeg: boolean }) {
  const borderColor = isVeg ? 'border-[#16A34A]' : 'border-[#DC2626]';
  const dotColor = isVeg ? 'bg-[#16A34A]' : 'bg-[#DC2626]';
  return (
    <span
      className={`inline-flex items-center justify-center w-3.5 h-3.5 border ${borderColor} rounded-[3px] shrink-0`}
      title={isVeg ? 'Vegetarian' : 'Non-Vegetarian'}
      aria-label={isVeg ? 'Vegetarian' : 'Non-Vegetarian'}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${dotColor}`} />
    </span>
  );
}
