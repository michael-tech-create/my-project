export function Card({ as: Element = "div", className = "", ...props }) {
  return (
    <Element
      className={`rounded-2xl border border-line bg-surface shadow-[var(--shadow-soft)] ${className}`}
      {...props}
    />
  );
}
