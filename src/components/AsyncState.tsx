interface AsyncStateProps {
  kind: 'loading' | 'empty' | 'error';
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function AsyncState({ kind, title, description, actionLabel, onAction }: AsyncStateProps) {
  if (kind === 'loading') {
    return (
      <div className="skeleton-stack" role="status" aria-label={title}>
        <span className="skeleton-line skeleton-line--title" />
        <span className="skeleton-line" />
        <span className="skeleton-line" />
        <span className="visually-hidden">{title}</span>
      </div>
    );
  }
  return (
    <section className={`async-state async-state--${kind}`} role={kind === 'error' ? 'alert' : 'status'}>
      <h2>{title}</h2>
      <p>{description}</p>
      {actionLabel && onAction && (
        <button className="button button--quiet" type="button" onClick={onAction}>
          {actionLabel}
        </button>
      )}
    </section>
  );
}
