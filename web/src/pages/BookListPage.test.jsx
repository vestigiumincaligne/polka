import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import BookListPage from "./BookListPage";

vi.mock("../api/fetchBooks", () => ({
  fetchAuthorBooks: vi.fn(),
  fetchSeriesBooks: vi.fn(),
  fetchShelfBooks: vi.fn(),
}));
import { fetchAuthorBooks, fetchSeriesBooks } from "../api/fetchBooks";
import { t } from "../i18n";

const books = [
  { BookID: 1, Title: "А", SeriesID: 20, SeriesTitle: "Доктор", SeqNumber: 1 },
  { BookID: 2, Title: "Б", SeriesID: 20, SeriesTitle: "Доктор", SeqNumber: 2 },
  { BookID: 3, Title: "В", SeriesID: 10, SeriesTitle: "Алгоритм", SeqNumber: 1 },
  { BookID: 4, Title: "Г" },
];

const renderAt = (path) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/author/:authorId" element={<BookListPage kind="author" />} />
        <Route path="/series/:seriesId" element={<BookListPage kind="series" />} />
      </Routes>
    </MemoryRouter>
  );

const seriesLinks = () =>
  [...document.querySelectorAll(".booklist-page__series-link")].map((a) => [
    a.getAttribute("href"),
    a.children[0].textContent,
    a.children[1].textContent,
  ]);

describe("BookListPage", () => {
  beforeEach(() => vi.clearAllMocks());

  it("lists the author's series with book counts, alphabetically", async () => {
    fetchAuthorBooks.mockResolvedValue({ titlesList: books, title: "Автор" });
    renderAt("/author/5");
    await screen.findByRole("heading", { name: t("scope.series") });
    expect(seriesLinks()).toEqual([
      ["/series/10", "Алгоритм", t("books.count", { n: 1 })],
      ["/series/20", "Доктор", t("books.count", { n: 2 })],
    ]);
  });

  it("shows no series block when the author has none", async () => {
    fetchAuthorBooks.mockResolvedValue({ titlesList: [books[3]], title: "Автор" });
    renderAt("/author/5");
    await screen.findByText("Г");
    expect(seriesLinks()).toEqual([]);
  });

  it("shows no series block on a series page", async () => {
    fetchSeriesBooks.mockResolvedValue({ titlesList: books.slice(0, 2), title: "Доктор" });
    renderAt("/series/20");
    await screen.findByText("А");
    expect(seriesLinks()).toEqual([]);
  });
});
