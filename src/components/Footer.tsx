export function Footer() {
  return (
    <footer className="mt-20 border-t border-[var(--cinema-border)] py-10 pb-24 md:pb-10">
      <div className="mx-auto flex max-w-[1360px] flex-col items-start justify-between gap-4 px-5 text-xs text-[var(--cinema-muted)] sm:flex-row sm:items-center sm:px-8">
        <p className="font-medium text-[var(--cinema-ink)]">FM Cinema</p>
        <p>
          Movie and TV metadata, posters, and trailers provided via The Movie Database (TMDb).
          Watchlist and preferences are stored locally in your browser.
        </p>
      </div>
    </footer>
  );
}
