interface FlashOverlayProps {
  strength: number;
}

export function FlashOverlay({ strength }: FlashOverlayProps) {
  if (strength <= 0.02) {
    return null;
  }
  const opacity = Math.min(0.98, strength * 0.95);
  return (
    <div
      className="pointer-events-none absolute inset-0 z-30 bg-white"
      style={{ opacity }}
      aria-hidden
    />
  );
}