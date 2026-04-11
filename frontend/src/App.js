import "@/App.css";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { ThemeProvider } from "next-themes";
import axios from "axios";
import Sidebar from "@/components/Sidebar";
import Dashboard from "@/components/Dashboard";
import AccountTracker from "@/components/AccountTracker";
import CompetitorComparison from "@/components/CompetitorComparison";
import GrowthAnalytics from "@/components/GrowthAnalytics";
import ContentPerformance from "@/components/ContentPerformance";
import Leaderboard from "@/components/Leaderboard";
import AccountDetail from "@/components/AccountDetail";
import { Toaster } from "@/components/ui/sonner";

// Session management - each browser gets unique data
const getSessionId = () => {
  let sid = localStorage.getItem("subtracker_session");
  if (!sid) {
    sid = crypto.randomUUID();
    localStorage.setItem("subtracker_session", sid);
  }
  return sid;
};
axios.defaults.headers.common["X-Session-ID"] = getSessionId();

function App() {
  return (
    <ThemeProvider attribute="class" defaultTheme="dark" enableSystem={false}>
      <BrowserRouter>
        <div className="flex min-h-screen bg-background">
          <Sidebar />
          <main className="flex-1 md:ml-64 pt-14 md:pt-0 min-h-screen">
            <div className="p-6 md:p-8 max-w-[1400px]">
              <Routes>
                <Route path="/" element={<Dashboard />} />
                <Route path="/accounts" element={<AccountTracker />} />
                <Route path="/accounts/:id" element={<AccountDetail />} />
                <Route path="/compare" element={<CompetitorComparison />} />
                <Route path="/analytics" element={<GrowthAnalytics />} />
                <Route path="/content" element={<ContentPerformance />} />
                <Route path="/leaderboard" element={<Leaderboard />} />
              </Routes>
            </div>
          </main>
        </div>
        <Toaster />
      </BrowserRouter>
    </ThemeProvider>
  );
}

export default App;
