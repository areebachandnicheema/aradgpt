export function Orb({ size = 40, spinning = false }: { size?: number; spinning?: boolean }) {
  return (
    <div
      className={`orb ${spinning ? 'spinning' : ''}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    />
  );
}
