# SubTracker - Substack Analytics SaaS

## Architecture
- Session-based data isolation (X-Session-ID header, stored in localStorage)
- Real scraping (httpx/BeautifulSoup) + AI analysis (GPT-5.2)
- FastAPI + MongoDB + React 19 + Tailwind + Shadcn/UI + Recharts

## Implemented (April 11, 2026)
- Browser-session scoped data (nothing persists across resets)
- Hard Reset button with confirmation dialog
- Compare: AI suggestions shown but user manually adds by pasting URLs
- Content: Primary account only with engagement timeline, word count distribution, content mix
- Real scraping with multi-strategy fallback, AI competitor discovery
- 7 pages: Dashboard, Accounts, Account Detail, Compare, Analytics, Content, Leaderboard
- 100% test pass rate (backend + frontend + integration + session isolation)

## Backlog: Scheduled re-scraping, CSV export, Bulk tracking, Email alerts
