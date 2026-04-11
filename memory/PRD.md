# SubTracker - Substack Analytics & Competitor Tracker

## Problem Statement
Build a functional Substack tracking app where users paste a URL, and it automatically scrapes real data, finds competitors, analyzes with AI, and shows everything — designed as a commercial product with no login.

## Architecture
- **Backend**: FastAPI + MongoDB + Real Web Scraping (httpx + BeautifulSoup) + AI (OpenAI GPT-5.2 via emergentintegrations)
- **Frontend**: React 19 + Tailwind CSS + Shadcn/UI + Recharts
- **Database**: MongoDB (accounts, posts, insights collections)
- **Design**: Swiss High-Contrast, Chivo font, #FF6719 orange, dark/light toggle

## What's Been Implemented (April 11, 2026)

### Core Flow
1. User pastes Substack URL → Track Newsletter
2. Backend scrapes real newsletter data (name, author, subscribers, posts, engagement)
3. Auto-discovers competitors from Substack recommendations
4. GPT-5.2 AI analyzes: categorization, engagement score, strengths/weaknesses, growth opportunities, competitor suggestions
5. Results shown on detail page with insights, posts, competitor comparison, charts

### Backend
- Real Substack scraper (scraper.py): HTML parsing + /api/v1/archive API, recommendation extraction
- AI analyzer (analyzer.py): GPT-5.2 structured analysis via emergentintegrations
- 15 API endpoints including POST /api/track (main tracking flow)
- Auto competitor scraping from recommendations

### Frontend (6 pages)
1. Dashboard - Hero URL input, KPIs, growth charts, recent posts
2. Accounts - Card grid with search/filter, links to detail pages
3. Account Detail - Full analytics with AI insights, posts, competitors, charts tabs
4. Compare - Side-by-side charts (bar, radar), comparison tables
5. Analytics - Area/line growth charts, account toggles
6. Content Performance - Posts table with sorting/filtering
7. Leaderboard - Sortable rankings table

### Testing: 100% pass (backend + frontend + integration)

## Backlog
### P1
- Scheduled re-scraping (auto-refresh data weekly)
- Export data to CSV/PDF
- Track subscriber growth over time (historical snapshots)

### P2
- Email alerts for milestones
- Custom date range filtering
- Audience overlap analysis between newsletters
- Bulk track (paste multiple URLs)

### P3
- Public shareable dashboard links
- API for external integrations
- Browser extension for one-click tracking
