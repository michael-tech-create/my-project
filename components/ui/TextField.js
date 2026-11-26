export function TextField({
  className = "",
  label,
  hint,
  id,
  ...inputProps
}) {
  return (
    <label className="block w-full text-left" htmlFor={id}>
      {label ? <span className="mb-2 block text-sm font-semibold text-copy">{label}</span> : null}
      <input
        className={`min-h-12 w-full rounded-xl border border-line bg-surface px-4 text-sm text-copy outline-none transition placeholder:text-copy-muted focus:border-brand focus:ring-4 focus:ring-brand/10 ${className}`}
        id={id}
        {...inputProps}
      />
      {hint ? <span className="mt-2 block text-xs text-copy-muted">{hint}</span> : null}
    </label>
  );
}
