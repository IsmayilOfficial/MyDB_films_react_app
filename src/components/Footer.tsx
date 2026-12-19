export function Footer() {
  return (
    <footer className="mt-20 border-t border-[#26262C]/80 py-10">
      <div className="mx-auto flex max-w-[1360px] flex-col items-start justify-between gap-4 px-5 text-xs text-[#71717A] sm:flex-row sm:items-center sm:px-8">
        <p className="text-[#A1A1AA]">FM Cinema</p>
        <p>
          Movie metadata, posters, and trailers provided via The Movie Database (TMDb). Watchlist
          is stored locally in your browser.
        </p>
      </div>
    </footer>
  );
}
