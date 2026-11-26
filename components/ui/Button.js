import Link from "next/link";

const variantStyles = {
  primary:
    "bg-brand text-white shadow-sm hover:bg-brand-strong dark:text-[#100f18]",
  secondary:
    "border border-line bg-surface text-copy hover:border-brand/40 hover:bg-brand-soft",
  quiet: "text-copy-muted hover:bg-surface-muted hover:text-copy",
};

const baseStyles =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50";

export function Button({
  children,
  className = "",
  href,
  size = "default",
  variant = "primary",
  ...props
}) {
  const sizeStyle = size === "small" ? "min-h-9 px-3 py-2 text-xs" : "";
  const classes = `${baseStyles} ${variantStyles[variant] ?? variantStyles.primary} ${sizeStyle} ${className}`;

  if (href) {
    return (
      <Link className={classes} href={href} {...props}>
        {children}
      </Link>
    );
  }

  return (
    <button className={classes} type="button" {...props}>
      {children}
    </button>
  );
}
