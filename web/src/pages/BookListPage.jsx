import { t } from "../i18n";
import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import BookCard from "../components/BookCard";
import { fetchAuthorBooks, fetchSeriesBooks, fetchShelfBooks } from "../api/fetchBooks";
import { exportUrl } from "../api/manage";
import "./BookListPage.css";

const FETCHERS = {
  author: fetchAuthorBooks,
  series: fetchSeriesBooks,
  shelf: fetchShelfBooks,
};

const KIND_LABEL = () => ({
  author: t("scope.authors"),
  series: t("scope.series"),
  shelf: t("nav.catalog"),
});

// Series found among the author's books, with how many of those books each has.
const seriesOf = (books) => {
  const byId = new Map();
  for (const { SeriesID, SeriesTitle } of books) {
    if (!SeriesID || !SeriesTitle) continue;
    const entry = byId.get(SeriesID) ?? { id: SeriesID, title: SeriesTitle, count: 0 };
    entry.count += 1;
    byId.set(SeriesID, entry);
  }
  return [...byId.values()].sort((a, b) => a.title.localeCompare(b.title));
};

const BookListPage = ({ kind }) => {
  const params = useParams();
  const id =
    kind === "author" ? params.authorId : kind === "series" ? params.seriesId : params.shelfId;
  const location = useLocation();
  const navigate = useNavigate();

  const passedTitle = location.state?.title;
  const fetcher = FETCHERS[kind];
  const label = KIND_LABEL()[kind];

  const [books, setBooks] = useState([]);
  const [resolvedTitle, setResolvedTitle] = useState("");
  const [hasMore, setHasMore] = useState(false);
  const [nextOffset, setNextOffset] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!id) return undefined;
    let cancelled = false;
    setLoading(true);
    setError(null);
    setResolvedTitle("");
    setHasMore(false);
    setNextOffset(0);
    const params = kind === "shelf" ? { shelfId: id } : { selectedItemID: id };
    fetcher(params)
      .then((res) => {
        if (cancelled) return;
        setBooks(res?.titlesList ?? []);
        setResolvedTitle(res?.title ?? "");
        if (kind === "shelf") {
          setHasMore(Boolean(res?.hasMore));
          setNextOffset(Number(res?.nextOffset ?? (res?.titlesList?.length ?? 0)));
        }
      })
      .catch((err) => !cancelled && setError(err))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [id, kind]);

  const sortedBooks =
    kind === "series"
      ? [...books].sort((a, b) => {
          const ax = parseInt(a.SeqNumber, 10);
          const bx = parseInt(b.SeqNumber, 10);
          if (Number.isNaN(ax) && Number.isNaN(bx)) return 0;
          if (Number.isNaN(ax)) return 1;
          if (Number.isNaN(bx)) return -1;
          return ax - bx;
        })
      : books;

  const authorSeries = kind === "author" ? seriesOf(books) : [];

  const loadMore = () => {
    if (kind !== "shelf" || loadingMore || !hasMore) return;
    setLoadingMore(true);
    fetchShelfBooks({ shelfId: id, offset: nextOffset })
      .then((res) => {
        const chunk = res?.titlesList ?? [];
        setBooks((prev) => [...prev, ...chunk]);
        setHasMore(Boolean(res?.hasMore));
        setNextOffset(Number(res?.nextOffset ?? (nextOffset + chunk.length)));
      })
      .finally(() => setLoadingMore(false));
  };

  return (
    <div className="container booklist-page">
      <button type="button" className="btn btn-link booklist-page__back" onClick={() => navigate(-1)}>
        {t("back")}
      </button>

      <header className="booklist-page__header">
        <p className="booklist-page__eyebrow">{label}</p>
        <h1 className="booklist-page__title">{passedTitle || resolvedTitle || label}</h1>
        {!loading && books.length > 0 && (
          <p className="booklist-page__count">
            {t("books.count", { n: books.length })}
            {books.length <= 500 && (
              <>
                {" · "}
                <a className="root-footer__link" href={exportUrl(books.map((b) => b.BookID))}>
                  {t("downloadAll")}
                </a>
              </>
            )}
          </p>
        )}
      </header>

      {loading && <div className="booklist-page__loader">{t("loading")}</div>}

      {error && !loading && (
        <div className="booklist-page__error">{t("lists.loadFail")}</div>
      )}

      {!loading && !error && books.length === 0 && (
        <div className="booklist-page__error">
          {t("search.noBooks")}{" "}
          <Link to="/" className="root-footer__link">
            {t("book.toHome")}
          </Link>
        </div>
      )}

      {!loading && books.length > 0 && (
        <>
          {authorSeries.length > 0 && (
            <section aria-labelledby="author-series">
              <h2 id="author-series" className="booklist-page__section">
                {t("scope.series")}
              </h2>
              <ul className="booklist-page__series">
                {authorSeries.map((s) => (
                  <li key={s.id}>
                    <Link
                      to={`/series/${s.id}`}
                      state={{ title: s.title }}
                      className="booklist-page__series-link"
                    >
                      <span>{s.title}</span>
                      <span className="booklist-page__series-count">{t("books.count", { n: s.count })}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <div className="booklist-page__grid">
            {sortedBooks.map((book) => (
              <BookCard key={book.BookID} book={book} />
            ))}
          </div>
          {kind === "shelf" && hasMore && (
            <div style={{ display: "flex", justifyContent: "center", marginTop: 20 }}>
              <button type="button" className="btn btn-primary" onClick={loadMore} disabled={loadingMore}>
                {loadingMore ? t("loading") : t("lists.more")}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default BookListPage;
