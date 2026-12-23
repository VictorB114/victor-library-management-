# Victor's Library management

A minimalist, responsive Library Management System built with **React**, **Vite**, **Tailwind CSS v4**, and **Lucide React**. Uses browser `localStorage` for persistence—no backend server required.

## Features
- **Live Dashboard Statistics:** Total Books, Available, Borrowed, and Overdue Books.
- **Borrower Name Tracking:** Record and search the name of the person borrowing each book.
- **Book Return Date & Overdue Tracking:** Timezone-safe local `YYYY-MM-DD` date calculations with dynamic overdue day counters.
- **Borrow Modal:** Borrower name input, native date picker, and quick `+7`, `+14`, and `+30` day presets.
- **Custom Favicon:** Includes `public/favicon.png` wired into `index.html`.
- **Search & Status Filters:** Filter by All, Available, Borrowed, or Overdue.
- **Dual Views:** Switch smoothly between List view and Grid view.
- **Safe Actions:** Custom delete confirmation modal and toast notifications.

## Local Setup
```bash
npm install
npm run dev
```

## Deploying to Vercel
1. Push this folder to a GitHub repository.
2. Import the repository on [Vercel](https://vercel.com).
3. Vercel automatically detects **Vite** (`npm run build`, output directory `dist`).
4. Click **Deploy**. The included `vercel.json` handles SPA rewrites automatically.
