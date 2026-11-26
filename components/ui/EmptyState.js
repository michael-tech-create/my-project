export function EmptyState({
  action,
  description,
  icon,
  title,
}) {
  return (
    <div className="mx-auto flex max-w-lg flex-col items-center px-6 py-14 text-center">
      {icon ? (
        <div className="mb-4 grid size-12 place-items-center rounded-2xl bg-brand-soft text-brand">
          {icon}
        </div>
      ) : null}
      <h3 className="text-lg font-semibold text-copy">{title}</h3>
      {description ? <p className="mt-2 text-sm leading-6 text-copy-muted">{description}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
