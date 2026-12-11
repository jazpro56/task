export function formatUGX(amount) {
  const value = Number(amount) || 0;
  return `UGX ${value.toLocaleString('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}
