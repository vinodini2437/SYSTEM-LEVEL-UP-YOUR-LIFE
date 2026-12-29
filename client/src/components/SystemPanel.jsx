export default function SystemPanel({ title, subtitle, badge, className = '', children }) {
  return (
    <section className={`system-panel relative p-4 ${className}`}>
      {(title || badge) && (
        <header className="mb-3 flex items-center justify-between gap-2 border-b border-sys-border/50 pb-2.5">
          <div>
            {title && (
              <h2 className="text-base font-bold uppercase tracking-[0.14em] text-sys-heading">
                {title}
              </h2>
            )}
            {subtitle && (
              <p className="text-xs font-medium tracking-wider text-sys-muted">{subtitle}</p>
            )}
          </div>
          {badge}
        </header>
      )}
      {children}
    </section>
  );
}
