# SubTracker - Substack Analytics & Competitor Tracker

## Original Problem Statement
Build an app that tracks substack accounts, show their substack competitors, other comparison, analytics etc and everything.

## Architecture
- **Backend**: FastAPI + MongoDB (Motor async driver)
- **Frontend**: React 19 + Tailwind CSS + Shadcn/UI + Recharts
- **Database**: MongoDB with 2 collections: `accounts`, `posts`
- **Design**: Swiss High-Contrast (Archetype 4), Chivo font, #FF6719 orange primary
- **Theme**: Dark/Light switchable via next-themes

## User Personas
- Newsletter creators wanting to track their Substack performance
- Content analysts comparing newsletter metrics
- Growth marketers analyzing competitor newsletters

## Core Requirements
- No authentication (single-user dashboard)
- Auto-seed with 8 real newsletter examples (The Hustle as primary)
- Dark/Light theme toggle
- Mock data now with scraping hooks for later

## What's Been Implemented (April 11, 2026)

### Backend API Endpoints
- GET /api/dashboard - Overview stats (KPIs, growth data, recent posts)
- GET /api/accounts - List all tracked accounts
- POST /api/accounts - Add new account
- GET /api/accounts/{id} - Account detail
- DELETE /api/accounts/{id} - Remove account
- GET /api/accounts/{id}/posts - Posts for account
- GET /api/accounts/{id}/analytics - Growth analytics
- GET /api/accounts/{id}/competitors - Competitors (same category)
- GET /api/comparison?ids= - Compare selected accounts
- GET /api/leaderboard?sort_by=&order= - Ranked leaderboard
- GET /api/posts - All posts with filters/sorting
- POST /api/seed - Re-seed database
- POST /api/scrape - Mock scraper hook

### Frontend Pages
1. **Dashboard** - KPI cards, growth chart (multi-line), recent posts
2. **Accounts** - Card grid, add/delete, search, category filter
3. **Compare** - Side-by-side bar charts, radar chart, comparison table
4. **Analytics** - Area/line charts, account selection, growth summary
5. **Content** - Posts table, engagement sorting, top performer card
6. **Leaderboard** - Ranked table, sortable by 6 metrics, progress bars

### Pre-loaded Newsletters
The Hustle, Morning Brew, Lenny's Newsletter, Stratechery, Not Boring, The Generalist, Milk Road, The Profile

## Prioritized Backlog
### P0 (Critical)
- None remaining

### P1 (High)
- Real Substack web scraping integration (BeautifulSoup)
- Account detail page with full analytics
- Export data to CSV/PDF

### P2 (Medium)
- Email alerts for growth milestones
- Historical data snapshots
- Custom date range filtering
- Audience overlap analysis

### P3 (Low)
- AI-powered insights and recommendations
- RSS feed integration
- Public sharing of dashboards
- Embed widgets for external sites

## Next Tasks
1. Implement real web scraping for Substack accounts
2. Add account detail page with deep analytics
3. Add date range picker for chart filtering
4. Export functionality (CSV/PDF)
