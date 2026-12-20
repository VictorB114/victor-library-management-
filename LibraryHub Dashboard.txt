import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  BookOpen,
  Plus,
  Search,
  List,
  LayoutGrid,
  Trash2,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Library,
  X,
  ArrowUpRight,
  RotateCcw,
  Calendar
} from 'lucide-react';

// Storage key for localStorage persistence
const STORAGE_KEY = 'libraryhub_books_v1';

// Sensible category suggestions for the datalist input
const CATEGORIES = [
  'Fiction',
  'Non-Fiction',
  'Technology',
  'Design & Art',
  'History',
  'Sci-Fi',
  'Biography',
  'Psychology',
  'Self-Help'
];

// Pre-seeded sample books used only when localStorage has no saved records
// Dates are generated dynamically relative to today's local calendar date
// so overdue tracking demonstrates accurately right out of the box.
const MS_PER_DAY = 24 * 60 * 60 * 1000;

function toLocalISODate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getTodayLocalISO() {
  return toLocalISODate(new Date());
}

function addDaysToISO(isoDate, days) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  return toLocalISODate(dt);
}

// Parse YYYY-MM-DD as local midnight to avoid UTC timezone shift bugs
function parseLocalDate(isoDate) {
  if (!isoDate || typeof isoDate !== 'string') return null;
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
  return new Date(parts[0], parts[1] - 1, parts[2]);
}

// Returns positive integer if overdue (due yesterday => 1), 0 if due today, negative if in future
function getOverdueDays(returnDateISO) {
  const due = parseLocalDate(returnDateISO);
  if (!due) return 0;
  const now = new Date();
  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diff = Math.round((todayMidnight.getTime() - due.getTime()) / MS_PER_DAY);
  return diff;
}

function formatDisplayDate(isoDate) {
  const dt = parseLocalDate(isoDate);
  if (!dt) return '';
  return dt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });
}

function buildInitialBooks() {
  const today = getTodayLocalISO();
  return [
    {
      id: 'bk-1',
      title: 'Things Fall Apart',
      author: 'Chinua Achebe',
      category: 'Fiction',
      status: 'Available',
      borrowedDate: null,
      returnDate: null,
      addedAt: '2026-12-01T09:00:00Z'
    },
    {
      id: 'bk-2',
      title: 'Designing Data-Intensive Applications',
      author: 'Martin Kleppmann',
      category: 'Technology',
      status: 'Borrowed',
      borrowedDate: addDaysToISO(today, -19),
      returnDate: addDaysToISO(today, -5), // 5 days overdue
      addedAt: '2026-12-02T11:30:00Z'
    },
    {
      id: 'bk-3',
      title: 'Half of a Yellow Sun',
      author: 'Chimamanda Ngozi Adichie',
      category: 'Fiction',
      status: 'Available',
      borrowedDate: null,
      returnDate: null,
      addedAt: '2026-12-04T14:15:00Z'
    },
    {
      id: 'bk-4',
      title: 'The Design of Everyday Things',
      author: 'Don Norman',
      category: 'Design & Art',
      status: 'Available',
      borrowedDate: null,
      returnDate: null,
      addedAt: '2026-12-06T10:00:00Z'
    },
    {
      id: 'bk-5',
      title: 'Sapiens: A Brief History of Humankind',
      author: 'Yuval Noah Harari',
      category: 'History',
      status: 'Borrowed',
      borrowedDate: addDaysToISO(today, -15),
      returnDate: addDaysToISO(today, -1), // 1 day overdue
      addedAt: '2026-12-08T16:45:00Z'
    },
    {
      id: 'bk-6',
      title: 'Dune',
      author: 'Frank Herbert',
      category: 'Sci-Fi',
      status: 'Borrowed',
      borrowedDate: addDaysToISO(today, -14),
      returnDate: today, // Due today (not overdue)
      addedAt: '2026-12-10T08:20:00Z'
    },
    {
      id: 'bk-7',
      title: 'Atomic Habits',
      author: 'James Clear',
      category: 'Self-Help',
      status: 'Available',
      borrowedDate: null,
      returnDate: null,
      addedAt: '2026-12-12T13:10:00Z'
    },
    {
      id: 'bk-8',
      title: 'Thinking, Fast and Slow',
      author: 'Daniel Kahneman',
      category: 'Psychology',
      status: 'Borrowed',
      borrowedDate: addDaysToISO(today, -7),
      returnDate: addDaysToISO(today, 7), // Due in 7 days
      addedAt: '2026-12-15T15:00:00Z'
    }
  ];
}

// Compute effective display status & overdue info dynamically
function getBookLoanInfo(book) {
  const isLoaned = book.status === 'Borrowed' || book.status === 'borrowed';
  if (!isLoaned) {
    return { effectiveStatus: 'Available', overdueDays: 0, isOverdue: false, isDueToday: false };
  }
  const diff = book.returnDate ? getOverdueDays(book.returnDate) : 0;
  if (diff > 0) {
    return { effectiveStatus: 'Overdue', overdueDays: diff, isOverdue: true, isDueToday: false };
  }
  return {
    effectiveStatus: 'Borrowed',
    overdueDays: 0,
    isOverdue: false,
    isDueToday: book.returnDate ? diff === 0 : false
  };
}

export default function App() {
  // Load initial books from localStorage or fall back to sample seed data
  const [books, setBooks] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (err) {
      console.error('Failed to read from localStorage:', err);
    }
    return buildInitialBooks();
  });

  // Add Book form state
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [category, setCategory] = useState('Fiction');
  const [formError, setFormError] = useState('');

  // Search, filter & view mode state
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All'); // 'All' | 'Available' | 'Borrowed' | 'Overdue'
  const [viewMode, setViewMode] = useState('list'); // 'list' (default Minimalist View) | 'grid'

  // Custom Borrow Modal state (Return Date picker)
  const [bookToBorrow, setBookToBorrow] = useState(null);
  const [selectedDueDate, setSelectedDueDate] = useState(() => addDaysToISO(getTodayLocalISO(), 14));
  const [borrowError, setBorrowError] = useState('');

  // Custom delete confirmation modal state
  const [bookToDelete, setBookToDelete] = useState(null);

  // Subtle toast notification state
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);

  // Persist books to localStorage whenever they change
  // Automatic statistics calculation (derived dynamically from current local date)
  const stats = useMemo(() => {
    const total = books.length;
    let available = 0;
    let borrowed = 0;
    let overdue = 0;

    for (const book of books) {
      const { effectiveStatus } = getBookLoanInfo(book);
      if (effectiveStatus === 'Available') available += 1;
      else if (effectiveStatus === 'Overdue') overdue += 1;
      else borrowed += 1;
    }

    return { total, available, borrowed, overdue };
  }, [books]);

  // Real-time filtered book collection
  const filteredBooks = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return books.filter((book) => {
      const { effectiveStatus } = getBookLoanInfo(book);
      if (statusFilter !== 'All' && effectiveStatus !== statusFilter) {
        return false;
      }
      if (query) {
        const matchesTitle = book.title.toLowerCase().includes(query);
        const matchesAuthor = book.author.toLowerCase().includes(query);
        if (!matchesTitle && !matchesAuthor) return false;
      }
      return true;
    });
  }, [books, searchQuery, statusFilter]);

  // Add a new book with inline validation
  const handleAddBook = (e) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    const cleanAuthor = author.trim();
    const cleanCategory = category.trim() || 'General';

    if (!cleanTitle || !cleanAuthor) {
      setFormError('Please enter both a book title and an author name.');
      return;
    }

    const newBook = {
      id: `bk-${Date.now()}`,
      title: cleanTitle,
      author: cleanAuthor,
      category: cleanCategory,
      status: 'Available',
      borrowedDate: null,
      returnDate: null,
      addedAt: new Date().toISOString()
    };

    setBooks((prev) => [newBook, ...prev]);
    setTitle('');
    setAuthor('');
    setCategory('Fiction');
    setFormError('');
    showToast(`Added "${cleanTitle}" as Available`);
  };

  // Open Borrow modal with default 14-day return date
  const openBorrowModal = (book) => {
    setBookToBorrow(book);
    setSelectedDueDate(addDaysToISO(getTodayLocalISO(), 14));
    setBorrowError('');
  };

  // Confirm borrow with borrowing date & selected return date
  const handleConfirmBorrow = (e) => {
    e.preventDefault();
    if (!bookToBorrow) return;

    const today = getTodayLocalISO();
    if (!selectedDueDate) {
      setBorrowError('Please select a return date.');
      return;
    }
    if (getOverdueDays(selectedDueDate) > 0) {
      setBorrowError('Return date cannot be in the past.');
      return;
    }

    const borrowedTitle = bookToBorrow.title;
    const dueDateToSave = selectedDueDate;

    setBooks((prev) =>
      prev.map((b) =>
        b.id === bookToBorrow.id
          ? {
              ...b,
              status: 'Borrowed',
              borrowedDate: today,
              returnDate: dueDateToSave
            }
          : b
      )
    );
    setBookToBorrow(null);
    setBorrowError('');
    showToast(`Borrowed "${borrowedTitle}" — due ${formatDisplayDate(dueDateToSave)}`);
  };

  // Mark book as Available and clear active borrowing/return date info
  const handleReturnBook = (book) => {
    setBooks((prev) =>
      prev.map((b) =>
        b.id === book.id
          ? {
              ...b,
              status: 'Available',
              borrowedDate: null,
              returnDate: null
            }
          : b
      )
    );
    showToast(`Returned "${book.title}"`);
  };

  // Confirm and remove book
  const handleConfirmDelete = () => {
    if (!bookToDelete) return;
    const removedTitle = bookToDelete.title;
    setBooks((prev) => prev.filter((b) => b.id !== bookToDelete.id));
    setBookToDelete(null);
    showToast(`Deleted "${removedTitle}"`);
  };

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-hidden bg-slate-50 text-slate-900 antialiased">
      {/* 1. Dashboard Header */}
      <header className="sticky top-0 z-30 w-full bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-slate-900 text-white flex items-center justify-center shrink-0">
              <BookOpen className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-semibold tracking-tight text-slate-900 truncate">
                LibraryHub
              </h1>
              <p className="text-xs text-slate-500 hidden sm:block truncate">
                Minimalist Library Management Dashboard
              </p>
            </div>
          </div>

          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 bg-slate-100 border border-slate-200/80 px-2.5 py-1 rounded-full shrink-0">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            Saved locally
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6 w-full overflow-x-hidden">
        {/* 2. Statistics Cards (4 Cards) */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                Total Books
              </p>
              <p className="text-3xl font-semibold text-slate-900 mt-1 tabular-nums">
                {stats.total}
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center shrink-0">
              <Library className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                Available Books
              </p>
              <p className="text-3xl font-semibold text-emerald-700 mt-1 tabular-nums">
                {stats.available}
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                Borrowed Books
              </p>
              <p className="text-3xl font-semibold text-amber-700 mt-1 tabular-nums">
                {stats.borrowed}
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-white border border-rose-200/80 rounded-xl p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-rose-600">
                Overdue Books
              </p>
              <p className="text-3xl font-semibold text-rose-700 mt-1 tabular-nums">
                {stats.overdue}
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
          </div>
        </section>

        {
                >
                  Book Title
                </label>
                <input
                  id="book-title"
                  type="text"
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    if (formError) setFormError('');
                  }}
                  placeholder="e.g., The Pragmatic Programmer"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-900/5"
                />
              </div>

              <div className="md:col-span-3 min-w-0">
                <label
                  htmlFor="book-author"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Author&apos;s Name
                </label>
                <input
                  id="book-author"
                  type="text"
                  value={author}
                  onChange={(e) => {
                    setAuthor(e.target.value);
                    if (formError) setFormError('');
                  }}
                  placeholder="e.g., David Thomas"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-900/5"
                />
              </div>

              <div className="md:col-span-3 min-w-0">
                <label
                  htmlFor="book-category"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Category
                </label>
                <input
                  id="book-category"
                  list="category-options"
                  type="text"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  placeholder="e.g., Technology"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-900/5"
                />
                <datalist id="category-options">
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat} />
                  ))}
                </datalist>
              </div>

              <div className="md:col-span-2 flex items-end">
                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4 shrink-0" />
                  <span>Add Book</span>
                </button>
              </div>
            </div>

            {formError && (
              <p className="text-xs text-rose-600 font-medium" role="alert">
                {formError}
              </p>
            )}
          </form>
        </section>

        {/* 4, 5 & 6. Book Collection Toolbar (Search, Filters & View Toggle) */}
        <section className="space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            {/* Search Bar */}
            <div className="relative w-full md:max-w-sm">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by title or author..."
                className="w-full pl-9 pr-8 py-2 rounded-lg bg-white border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-900/5"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  aria-label="Clear search"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Filter Tabs + View Switcher */}
            <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2.5">
              {/* Status Filter Tabs */}
              <div className="inline-flex items-center bg-slate-200/70 p-1 rounded-lg">
                {['All', 'Available', 'Borrowed'].map((tab) => {
                  const isActive = statusFilter === tab;
                  return (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setStatusFilter(tab)}
                      className={`px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {tab}
                    </button>
                  );
                })}
              </div>

              {/* Minimalist vs Grid View Toggle */}
              <div className="inline-flex items-center bg-white border border-slate-200 p-1 rounded-lg">
                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                    viewMode === 'list'
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                  aria-pressed={viewMode === 'list'}
                >
                  <List className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Minimalist</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                    viewMode === 'grid'
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                  aria-pressed={viewMode === 'grid'}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Grid</span>
                </button>
              </div>
            </div>
          </div>

          {/* Empty State */}
          {filteredBooks.length === 0 ? (
            <div className="bg-white border border-slate-200 border-dashed rounded-xl p-12 text-center">
              <BookOpen className="w-8 h-8 text-slate-300 mx-auto mb-3" />
              <h3 className="text-sm font-semibold text-slate-900">
                No books found
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                Try adjusting your search or filter, or add a new book above.
              </p>
              {(searchQuery || statusFilter !== 'All') && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setStatusFilter('All');
                  }}
                  className="mt-4 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset filters
                </button>
              )}
            </div>
          ) : viewMode === 'list' ? (
            /* Minimalist View (Default) — clean vertical list with zero horizontal scroll */
            <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200/80 overflow-hidden">
              {filteredBooks.map((book) => {
                const isAvailable = book.status === 'Available';
                return (
                  <div
                    key={book.id}
                    className="px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
                  >
                    {/* Title, Author & Category */}
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-medium text-slate-900 truncate max-w-full">
                          {book.title}
                        </h3>
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium shrink-0 ${
                            isAvailable
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/70'
                              : 'bg-amber-50 text-amber-700 border border-amber-200/70'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              isAvailable ? 'bg-emerald-500' : 'bg-amber-500'
                            }`}
                          />
                          {book.status}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5 truncate">
                        {book.author}
                        <span className="mx-1.5 text-slate-300">·</span>
                        <span className="text-slate-600">{book.category}</span>
                      </p>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-2 shrink-0">
                      {isAvailable ? (
                        <button
                          type="button"
                          onClick={() => handleBorrowBook(book)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50 text-xs font-medium text-slate-700 transition-colors cursor-pointer"
                        >
                          <ArrowUpRight className="w-3.5 h-3.5" />
                          Borrow
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleReturnBook(book)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-xs font-medium text-emerald-700 transition-colors cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          Return
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setBookToDelete(book)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                        aria-label={`Delete ${book.title}`}
                        title="Delete book"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            /* Grid View — responsive individual cards */
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredBooks.map((book) => {
                const isAvailable = book.status === 'Available';
                return (
                  <article
                    key={book.id}
                    className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4 hover:border-slate-300 transition-colors"
                  >
                    <div className="space-y-2.5 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-medium text-slate-600 bg-slate-100 px-2.5 py-0.5 rounded-md truncate">
                          {book.category}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium shrink-0 ${
                            isAvailable
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/70'
                              : 'bg-amber-50 text-amber-700 border border-amber-200/70'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              isAvailable ? 'bg-emerald-500' : 'bg-amber-500'
                            }`}
                          />
                          {book.status}
                        </span>
                      </div>

                      <div>
                        <h3 className="text-sm font-semibold text-slate-900 leading-snug line-clamp-2">
                          {book.title}
                        </h3>
                        <p className="text-xs text-slate-500 mt-1 truncate">
                          {book.author}
                        </p>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                      {isAvailable ? (
                        <button
                          type="button"
                          onClick={() => handleBorrowBook(book)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50 text-xs font-medium text-slate-700 transition-colors cursor-pointer"
                        >
                          <ArrowUpRight className="w-3.5 h-3.5" />
                          Borrow
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleReturnBook(book)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-xs font-medium text-emerald-700 transition-colors cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          Return
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setBookToDelete(book)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                        aria-label={`Delete ${book.title}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Delete
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>

      {/* Custom Delete Confirmation Modal */}
      {bookToDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/35 backdrop-blur-[1px]"
          onClick={() => setBookToDelete(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-modal-title"
            className="w-full max-w-sm bg-white border border-slate-200 rounded-xl shadow-xl p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <h2
              id="delete-modal-title"
              className="text-base font-semibold text-slate-900"
            >
              Remove book?
            </h2>
            <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
              Are you sure you want to permanently delete{' '}
              <span className="font-medium text-slate-800">
                &ldquo;{bookToDelete.title}&rdquo;
              </span>{' '}
              from LibraryHub? This action cannot be undone.
            </p>
            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setBookToDelete(null)}
                className="px-3.5 py-2 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-medium transition-colors cursor-pointer"
              >
                Delete Book
              </button>
            </div>
          </div>
        </div>
      )}

            {/* Filter Tabs + View Switcher */}
            <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2.5">
              {/* Status Filter Tabs */}
              <div className="inline-flex items-center bg-slate-200/70 p-1 rounded-lg">
                {['All', 'Available', 'Borrowed', 'Overdue'].map((tab) => {
                  const isActive = statusFilter === tab;
                  return (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setStatusFilter(tab)}
                      className={`px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                        isActive
                          ? tab === 'Overdue'
                            ? 'bg-rose-600 text-white shadow-xs'
                            : 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {tab}
                    </button>
                  );
                })}
              </div>

              {