import React, { useState, useEffect, useMemo } from 'react';
import {
  BookOpen,
  Plus,
  Search,
  LayoutGrid,
  List,
  Trash2,
  RotateCcw,
  Calendar,
  AlertCircle,
  CheckCircle2,
  Clock,
  X,
  ArrowUpRight,
  User,
} from 'lucide-react';

// Optional environment variable configuration with safe fallbacks
const APP_NAME = import.meta.env.VITE_APP_NAME || "Victor's Library management Dashboard";
const DEFAULT_LOAN_DAYS = Number(import.meta.env.VITE_DEFAULT_LOAN_DAYS) || 14;
const STORAGE_KEY = import.meta.env.VITE_STORAGE_KEY || 'victors_library_books_v1';

// ---------------------------------------------------------------------------
// Timezone-Safe Local Date Helpers (YYYY-MM-DD)
// ---------------------------------------------------------------------------
function getTodayLocalISO() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function parseLocalDate(isoString) {
  if (!isoString || typeof isoString !== 'string') return null;
  const parts = isoString.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
  const [year, month, day] = parts;
  return new Date(year, month - 1, day, 0, 0, 0, 0);
}

function addDaysToISO(isoString, days) {
  const base = parseLocalDate(isoString) || parseLocalDate(getTodayLocalISO());
  base.setDate(base.getDate() + days);
  const year = base.getFullYear();
  const month = String(base.getMonth() + 1).padStart(2, '0');
  const day = String(base.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getOverdueDays(returnDateISO) {
  if (!returnDateISO) return 0;
  const due = parseLocalDate(returnDateISO);
  const today = parseLocalDate(getTodayLocalISO());
  if (!due || !today) return 0;
  const diffMs = today.getTime() - due.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  return diffDays > 0 ? diffDays : 0;
}

function formatDisplayDate(isoString) {
  const date = parseLocalDate(isoString);
  if (!date) return '—';
  return date.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function getBookLoanInfo(book) {
  const isLoaned = Boolean(book.borrowedDate || book.status === 'Borrowed');
  if (!isLoaned) {
    return { status: 'Available', overdueDays: 0, isOverdue: false };
  }
  const overdueDays = getOverdueDays(book.returnDate);
  if (overdueDays > 0) {
    return { status: 'Overdue', overdueDays, isOverdue: true };
  }
  return { status: 'Borrowed', overdueDays: 0, isOverdue: false };
}

// Initial seed data (only used when localStorage is empty)
const INITIAL_BOOKS = [
  {
    id: 'bk-101',
    title: 'Clean Code',
    author: 'Robert C. Martin',
    category: 'Technology',
    isbn: '978-0132350884',
    status: 'Available',
    borrowerName: '',
    borrowedDate: null,
    returnDate: null,
  },
  {
    id: 'bk-102',
    title: 'Atomic Habits',
    author: 'James Clear',
    category: 'Self-Help',
    isbn: '978-0735211292',
    status: 'Borrowed',
    borrowerName: 'Chidi Okafor',
    borrowedDate: addDaysToISO(getTodayLocalISO(), -10),
    returnDate: addDaysToISO(getTodayLocalISO(), 4),
  },
  {
    id: 'bk-103',
    title: 'The Pragmatic Programmer',
    author: 'David Thomas & Andrew Hunt',
    category: 'Technology',
    isbn: '978-0135957059',
    status: 'Borrowed',
    borrowerName: 'Amina Bello',
    borrowedDate: addDaysToISO(getTodayLocalISO(), -19),
    returnDate: addDaysToISO(getTodayLocalISO(), -5),
  },
  {
    id: 'bk-104',
    title: 'Deep Work',
    author: 'Cal Newport',
    category: 'Productivity',
    isbn: '978-1455586691',
    status: 'Available',
    borrowerName: '',
    borrowedDate: null,
    returnDate: null,
  },
];

export default function App() {
  const [books, setBooks] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Fallback to initial books if storage is corrupted
    }
    return INITIAL_BOOKS;
  });

  // UI state
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [viewMode, setViewMode] = useState('list');
  const [showAddForm, setShowAddForm] = useState(false);

  // Add Book form state
  const [newTitle, setNewTitle] = useState('');
  const [newAuthor, setNewAuthor] = useState('');
  const [newCategory, setNewCategory] = useState('General');
  const [newIsbn, setNewIsbn] = useState('');

  // Borrow modal state
  const [borrowTarget, setBorrowTarget] = useState(null);
  const [borrowerName, setBorrowerName] = useState('');
  const [selectedReturnDate, setSelectedReturnDate] = useState(
    addDaysToISO(getTodayLocalISO(), DEFAULT_LOAN_DAYS)
  );

  // Delete confirmation modal state
  const [deleteTarget, setDeleteTarget] = useState(null);

  // Toast notification state
  const [toast, setToast] = useState(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(books));
    } catch {
      // Ignore storage quota errors
    }
  }, [books]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(timer);
  }, [toast]);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
  };

  // Enrich books with dynamic loan info
  const enrichedBooks = useMemo(() => {
    return books.map((book) => ({
      ...book,
      loan: getBookLoanInfo(book),
    }));
  }, [books]);

  // Dashboard statistics
  const stats = useMemo(() => {
    let available = 0;
    let borrowed = 0;
    let overdue = 0;
    for (const b of enrichedBooks) {
      if (b.loan.status === 'Available') available += 1;
      else if (b.loan.status === 'Overdue') overdue += 1;
      else borrowed += 1;
    }
    return {
      total: enrichedBooks.length,
      available,
      borrowed: borrowed + overdue,
      overdue,
    };
  }, [enrichedBooks]);

  // Filtered books
  const filteredBooks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enrichedBooks.filter((book) => {
      const matchesFilter =
        statusFilter === 'All' ||
        (statusFilter === 'Available' && book.loan.status === 'Available') ||
        (statusFilter === 'Borrowed' &&
          (book.loan.status === 'Borrowed' || book.loan.status === 'Overdue')) ||
        (statusFilter === 'Overdue' && book.loan.status === 'Overdue');

      if (!matchesFilter) return false;
      if (!q) return true;

      return (
        book.title.toLowerCase().includes(q) ||
        book.author.toLowerCase().includes(q) ||
        (book.category || '').toLowerCase().includes(q) ||
        (book.isbn || '').toLowerCase().includes(q) ||
        (book.borrowerName || '').toLowerCase().includes(q)
      );
    });
  }, [enrichedBooks, searchQuery, statusFilter]);

  // Handlers
  const handleAddBook = (e) => {
    e.preventDefault();
    const title = newTitle.trim();
    const author = newAuthor.trim();
    if (!title || !author) {
      showToast('Please enter both a book title and author.', 'error');
      return;
    }
    const newBook = {
      id: `bk-${Date.now()}`,
      title,
      author,
      category: newCategory.trim() || 'General',
      isbn: newIsbn.trim() || 'N/A',
      status: 'Available',
      borrowerName: '',
      borrowedDate: null,
      returnDate: null,
    };
    setBooks((prev) => [newBook, ...prev]);
    setNewTitle('');
    setNewAuthor('');
    setNewCategory('General');
    setNewIsbn('');
    setShowAddForm(false);
    showToast(`Added "${title}" to the library.`);
  };

  const openBorrowModal = (book) => {
    setBorrowTarget(book);
    setBorrowerName('');
    setSelectedReturnDate(addDaysToISO(getTodayLocalISO(), DEFAULT_LOAN_DAYS));
  };

  const confirmBorrow = () => {
    if (!borrowTarget || !selectedReturnDate) return;
    const trimmedName = borrowerName.trim();
    if (!trimmedName) {
      showToast('Please enter the borrower name.', 'error');
      return;
    }
    const today = getTodayLocalISO();
    setBooks((prev) =>
      prev.map((b) =>
        b.id === borrowTarget.id
          ? {
              ...b,
              status: 'Borrowed',
              borrowerName: trimmedName,
              borrowedDate: today,
              returnDate: selectedReturnDate,
            }
          : b
      )
    );
    showToast(
      `"${borrowTarget.title}" borrowed by ${trimmedName} — due ${formatDisplayDate(selectedReturnDate)}.`
    );
    setBorrowTarget(null);
    setBorrowerName('');
  };

  const handleReturnBook = (book) => {
    setBooks((prev) =>
      prev.map((b) =>
        b.id === book.id
          ? {
              ...b,
              status: 'Available',
              borrowerName: '',
              borrowedDate: null,
              returnDate: null,
            }
          : b
      )
    );
    showToast(`"${book.title}" has been returned and is now Available.`);
  };

  const confirmDelete = () => {
    if (!deleteTarget) return;
    setBooks((prev) => prev.filter((b) => b.id !== deleteTarget.id));
    showToast(`Deleted "${deleteTarget.title}".`);
    setDeleteTarget(null);
  };

  const renderStatusBadge = (loan) => {
    if (loan.status === 'Overdue') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-medium text-red-700 ring-1 ring-inset ring-red-600/20">
          <AlertCircle className="h-3 w-3" />
          Overdue
        </span>
      );
    }
    if (loan.status === 'Borrowed') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700 ring-1 ring-inset ring-amber-600/20">
          <Clock className="h-3 w-3" />
          Borrowed
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-inset ring-emerald-600/20">
        <CheckCircle2 className="h-3 w-3" />
        Available
      </span>
    );
  };

  const todayISO = getTodayLocalISO();

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-slate-50 text-slate-900">
      {/* Header */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <img
              src="/favicon.png"
              alt={APP_NAME}
              className="h-10 w-10 shrink-0 rounded-xl border border-slate-200 bg-white object-contain p-0.5"
            />
            <div className="min-w-0">
              <h1 className="truncate text-lg font-semibold tracking-tight text-slate-900">
                Victor's Library management Dashboard
              </h1>
              <p className="truncate text-xs text-slate-500">
                Library Management &amp; Overdue Tracking
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-slate-800"
          >
            {showAddForm ? (
              <>
                <X className="h-4 w-4" />
                <span>Close</span>
              </>
            ) : (
              <>
                <Plus className="h-4 w-4" />
                <span>Add Book</span>
              </>
            )}
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
        {/* 4 KPI Statistics Cards */}
        <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <p className="text-xs font-medium text-slate-500">Total Books</p>
            <p className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900">
              {stats.total}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <p className="text-xs font-medium text-emerald-600">Available</p>
            <p className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900">
              {stats.available}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <p className="text-xs font-medium text-amber-600">Borrowed</p>
            <p className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900">
              {stats.borrowed}
            </p>
          </div>

          <div className="rounded-xl border border-red-200 bg-red-50/40 p-4 shadow-xs">
            <p className="text-xs font-medium text-red-600">Overdue Books</p>
            <p className="mt-1.5 text-2xl font-semibold tracking-tight text-red-700">
              {stats.overdue}
            </p>
          </div>
        </section>

        {/* Inline Add Book Form */}
        {showAddForm && (
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="mb-4 text-sm font-semibold text-slate-900">
              Add a New Book
            </h2>
            <form
              onSubmit={handleAddBook}
              className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
            >
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  Title *
                </label>
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g. Designing Data-Intensive Apps"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-900 focus:ring-1 focus:ring-slate-900"
                  required
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  Author *
                </label>
                <input
                  type="text"
                  value={newAuthor}
                  onChange={(e) => setNewAuthor(e.target.value)}
                  placeholder="e.g. Martin Kleppmann"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-900 focus:ring-1 focus:ring-slate-900"
                  required
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  Category
                </label>
                <input
                  type="text"
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  placeholder="e.g. Technology"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-900 focus:ring-1 focus:ring-slate-900"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  ISBN
                </label>
                <input
                  type="text"
                  value={newIsbn}
                  onChange={(e) => setNewIsbn(e.target.value)}
                  placeholder="978-..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-900 focus:ring-1 focus:ring-slate-900"
                />
              </div>

              <div className="flex justify-end gap-2 pt-1 sm:col-span-2 lg:col-span-4">
                <button
                  type="button"
                  onClick={() => setShowAddForm(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
                >
                  Save Book
                </button>
              </div>
            </form>
          </section>
        )}

        {/* Controls: Search, Filter Tabs, View Switch */}
        <section className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search title, author, borrower, category, or ISBN..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm outline-none transition focus:border-slate-900 focus:bg-white"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
            {/* Status Filters */}
            <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
              {['All', 'Available', 'Borrowed', 'Overdue'].map((tab) => {
                const active = statusFilter === tab;
                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setStatusFilter(tab)}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                      active
                        ? tab === 'Overdue'
                          ? 'bg-red-600 text-white shadow-xs'
                          : 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab}
                  </button>
                );
              })}
            </div>

            {/* View Toggle */}
            <div className="flex items-center gap-1 rounded-lg border border-slate-200 p-0.5">
              <button
                type="button"
                onClick={() => setViewMode('list')}
                aria-label="List view"
                className={`rounded-md p-1.5 transition ${
                  viewMode === 'list'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                <List className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                aria-label="Grid view"
                className={`rounded-md p-1.5 transition ${
                  viewMode === 'grid'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                <LayoutGrid className="h-4 w-4" />
              </button>
            </div>
          </div>
        </section>

        {/* Book Collection */}
        {filteredBooks.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white py-14 text-center">
            <BookOpen className="mx-auto h-8 w-8 text-slate-300" />
            <p className="mt-2 text-sm font-medium text-slate-700">
              No books match your current view.
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Try adjusting your search or filter, or add a new book above.
            </p>
          </div>
        ) : viewMode === 'list' ? (
          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
            <div className="divide-y divide-slate-100">
              {filteredBooks.map((book) => (
                <div
                  key={book.id}
                  className="flex flex-col gap-3 p-4 transition hover:bg-slate-50/70 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="truncate text-sm font-semibold text-slate-900">
                        {book.title}
                      </h3>
                      {renderStatusBadge(book.loan)}
                    </div>
                    <p className="truncate text-xs text-slate-600">
                      {book.author}
                      {book.category ? ` · ${book.category}` : ''}
                      {book.isbn && book.isbn !== 'N/A' ? ` · ISBN ${book.isbn}` : ''}
                    </p>
                    {book.loan.status !== 'Available' && (
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-0.5 text-xs">
                        {book.borrowerName && (
                          <span className="inline-flex items-center gap-1 font-medium text-slate-700">
                            <User className="h-3.5 w-3.5 text-slate-400" />
                            Borrower: {book.borrowerName}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1 text-slate-500">
                          <Calendar className="h-3.5 w-3.5" />
                          Due: {formatDisplayDate(book.returnDate)}
                        </span>
                        {book.loan.isOverdue && (
                          <span className="font-semibold text-red-600">
                            Overdue by {book.loan.overdueDays}{''}
                            {book.loan.overdueDays === 1 ? 'day' : 'days'}
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    {book.loan.status === 'Available' ? (
                      <button
                        type="button"
                        onClick={() => openBorrowModal(book)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 transition hover:bg-slate-100"
                      >
                        <ArrowUpRight className="h-3.5 w-3.5" />
                        Borrow
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleReturnBook(book)}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-emerald-700"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Return
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setDeleteTarget(book)}
                      aria-label={`Delete ${book.title}`}
                      className="rounded-lg border border-slate-200 p-1.5 text-slate-500 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        ) : (
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredBooks.map((book) => (
              <div
                key={book.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-xs transition hover:border-slate-300"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <span className="truncate rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                      {book.category || 'General'}
                    </span>
                    {renderStatusBadge(book.loan)}
                  </div>

                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      {book.title}
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-600">{book.author}</p>
                  </div>

                  {book.loan.status !== 'Available' && (
                    <div
                      className={`rounded-lg p-2.5 text-xs ${
                        book.loan.isOverdue
                          ? 'bg-red-50 text-red-700'
                          : 'bg-amber-50/70 text-amber-800'
                      }`}
                    >
                      {book.borrowerName && (
                        <p className="mb-1 flex items-center gap-1.5 font-medium">
                          <User className="h-3.5 w-3.5 shrink-0" />
                          Borrower: {book.borrowerName}
                        </p>
                      )}
                      <p className="flex items-center gap-1.5 font-medium">
                        <Calendar className="h-3.5 w-3.5 shrink-0" />
                        Due: {formatDisplayDate(book.returnDate)}
                      </p>
                      {book.loan.isOverdue && (
                        <p className="mt-1 font-semibold">
                          Overdue by {book.loan.overdueDays}{''}
                          {book.loan.overdueDays === 1 ? 'day' : 'days'}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                  {book.loan.status === 'Available' ? (
                    <button
                      type="button"
                      onClick={() => openBorrowModal(book)}
                      className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 transition hover:bg-slate-100"
                    >
                      <ArrowUpRight className="h-3.5 w-3.5" />
                      Borrow
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleReturnBook(book)}
                      className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-emerald-700"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Return
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setDeleteTarget(book)}
                    aria-label={`Delete ${book.title}`}
                    className="rounded-lg border border-slate-200 p-1.5 text-slate-500 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </section>
        )}
      </main>

      {/* Borrow Modal */}
      {borrowTarget && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Borrow Book
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Borrowing: {borrowTarget.title} — {borrowTarget.author}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBorrowTarget(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Borrower Name *
                </label>
                <input
                  type="text"
                  value={borrowerName}
                  onChange={(e) => setBorrowerName(e.target.value)}
                  placeholder="Enter full name of borrower"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-900 focus:ring-1 focus:ring-slate-900"
                  autoFocus
                  required
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Return / Due Date *
                </label>
                <input
                  type="date"
                  min={todayISO}
                  value={selectedReturnDate}
                  onChange={(e) => setSelectedReturnDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-900 focus:ring-1 focus:ring-slate-900"
                />
              </div>

              <div>
                <p className="mb-1.5 text-[11px] font-medium text-slate-500">
                  Quick Presets
                </p>
                <div className="flex gap-2">
                  {[7, 14, 30].map((days) => (
                    <button
                      key={days}
                      type="button"
                      onClick={() =>
                        setSelectedReturnDate(addDaysToISO(todayISO, days))
                      }
                      className="flex-1 rounded-lg border border-slate-200 bg-slate-50 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100"
                    >
                      +{days} days
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setBorrowTarget(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmBorrow}
                className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800"
              >
                Confirm Borrow
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl">
            <h2 className="text-base font-semibold text-slate-900">
              Delete Book?
            </h2>
            <p className="mt-1.5 text-xs text-slate-600">
              Are you sure you want to remove{''}
              <span className="font-semibold text-slate-900">
                {deleteTarget.title}
              </span>
              ? This action cannot be undone.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                className="rounded-lg bg-red-600 px-4 py-2 text-xs font-medium text-white hover:bg-red-700"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed right-4 bottom-4 z-50 max-w-sm rounded-xl border px-4 py-2.5 text-xs font-medium text-white shadow-lg ${
            toast.type === 'error'
              ? 'border-red-500 bg-red-600'
              : 'border-slate-200 bg-slate-900'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}
