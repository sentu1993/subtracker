import { useState, useEffect } from "react";
import axios from "axios";
import { useTheme } from "next-themes";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Users, TrendingUp, Mail, Zap, ArrowUpRight, Search, Loader2, ExternalLink } from "lucide-react";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import { toast } from "sonner";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const formatCount = (num) => {
  if (num >= 1000000) return (num / 1000000).toFixed(1) + "M";
  if (num >= 1000) return (num / 1000).toFixed(0) + "K";
  return num.toString();
};

const CHART_COLORS_DARK = ["#FF6719", "#0055FF", "#FF453A", "#FFFFFF", "#737373", "#A855F7", "#22D3EE", "#F59E0B"];
const CHART_COLORS_LIGHT = ["#FF6719", "#002FA7", "#FF3B30", "#0A0A0A", "#A3A3A3", "#7C3AED", "#0891B2", "#D97706"];

const TRACKING_STEPS = [
  "Scraping newsletter data...",
  "Extracting posts and engagement...",
  "Discovering competitor newsletters...",
  "Running AI analysis...",
  "Generating insights...",
];

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [url, setUrl] = useState("");
  const [tracking, setTracking] = useState(false);
  const [trackStep, setTrackStep] = useState(0);
  const { resolvedTheme } = useTheme();
  const navigate = useNavigate();
  const chartColors = resolvedTheme === "dark" ? CHART_COLORS_DARK : CHART_COLORS_LIGHT;

  const fetchDashboard = () => {
    axios.get(`${API}/dashboard`).then((r) => { setData(r.data); setLoading(false); }).catch(() => setLoading(false));
  };

  useEffect(() => { fetchDashboard(); }, []);

  const handleTrack = async () => {
    if (!url.trim()) { toast.error("Please enter a Substack URL"); return; }
    setTracking(true);
    setTrackStep(0);

    // Simulate step progress while waiting for response
    const interval = setInterval(() => {
      setTrackStep((prev) => Math.min(prev + 1, TRACKING_STEPS.length - 1));
    }, 3000);

    try {
      const res = await axios.post(`${API}/track`, { url: url.trim() });
      clearInterval(interval);
      if (res.data.already_tracked) {
        toast.info(`${res.data.account.name} is already tracked!`);
      } else {
        toast.success(`${res.data.account.name} tracked successfully!`);
      }
      setUrl("");
      navigate(`/accounts/${res.data.account.id}`);
    } catch (err) {
      clearInterval(interval);
      const msg = err.response?.data?.detail || "Failed to track newsletter. Check the URL.";
      toast.error(msg);
    } finally {
      setTracking(false);
      setTrackStep(0);
    }
  };

  const hasData = data && data.total_accounts > 0;

  const kpis = hasData ? [
    { title: "Total Subscribers", value: formatCount(data.total_subscribers), icon: Users, change: `+${data.avg_growth_rate}%` },
    { title: "Avg Open Rate", value: `${data.avg_open_rate}%`, icon: Mail, change: null },
    { title: "Growth Rate", value: `${data.avg_growth_rate}%/mo`, icon: TrendingUp, change: null },
    { title: "Tracked Accounts", value: data.total_accounts, icon: Zap, change: null },
  ] : [];

  const chartData = hasData && data.accounts_summary.length > 0
    ? data.accounts_summary[0].growth_data.map((pt, i) => {
        const entry = { date: pt.date };
        data.accounts_summary.forEach((a) => { if (a.growth_data[i]) entry[a.name] = a.growth_data[i].subscribers; });
        return entry;
      })
    : [];

  return (
    <div className="space-y-8" data-testid="dashboard-page">
      {/* Hero / URL Input Section */}
      <div className="py-6 animate-fade-in-up">
        <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black tracking-tighter leading-tight">
          Track any<br /><span className="text-[#FF6719]">Substack</span> newsletter
        </h1>
        <p className="text-muted-foreground mt-3 text-sm md:text-base max-w-xl">
          Paste a Substack URL. We'll scrape real data, find competitors, analyze with AI, and show you everything.
        </p>
        <div className="flex flex-col sm:flex-row gap-3 mt-6 max-w-2xl">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              data-testid="track-url-input"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && !tracking && handleTrack()}
              placeholder="https://newsletter.substack.com"
              className="pl-9 h-12 rounded-sm text-base"
              disabled={tracking}
            />
          </div>
          <Button
            onClick={handleTrack}
            disabled={tracking}
            className="h-12 px-8 bg-[#FF6719] hover:bg-[#E55B14] text-white rounded-sm font-bold"
            data-testid="track-btn"
          >
            {tracking ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
            {tracking ? "Tracking..." : "Track Newsletter"}
          </Button>
        </div>

        {/* Tracking progress */}
        {tracking && (
          <div className="mt-4 p-4 border border-[#FF6719]/20 rounded-sm bg-[#FF6719]/5 max-w-2xl animate-fade-in-up" data-testid="tracking-progress">
            <div className="space-y-2">
              {TRACKING_STEPS.map((step, i) => (
                <div key={i} className={`flex items-center gap-2 text-sm transition-opacity ${i <= trackStep ? "opacity-100" : "opacity-30"}`}>
                  {i < trackStep ? (
                    <div className="h-4 w-4 rounded-full bg-[#FF6719] flex items-center justify-center"><span className="text-white text-xs">&#10003;</span></div>
                  ) : i === trackStep ? (
                    <Loader2 className="h-4 w-4 animate-spin text-[#FF6719]" />
                  ) : (
                    <div className="h-4 w-4 rounded-full border border-border" />
                  )}
                  <span>{step}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Quick try */}
        {!tracking && (
          <div className="flex items-center gap-2 mt-3 text-xs text-muted-foreground flex-wrap">
            <span>Try:</span>
            {["lennysnewsletter.substack.com", "shreyasjay.substack.com", "unchartedterritories.substack.com", "theprofile.substack.com"].map((ex) => (
              <button
                key={ex}
                onClick={() => setUrl(`https://${ex}`)}
                className="text-[#FF6719] hover:underline cursor-pointer"
                data-testid={`try-${ex.split(".")[0]}`}
              >
                {ex.split(".")[0]}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Dashboard Stats */}
      {hasData && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {kpis.map((kpi, i) => (
              <Card key={i} className={`border border-border rounded-sm shadow-none metric-card animate-fade-in-up animation-delay-${(i + 1) * 100}`} data-testid={`kpi-card-${i}`}>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold uppercase tracking-[0.2em] text-muted-foreground">{kpi.title}</span>
                    <kpi.icon className="h-4 w-4 text-muted-foreground" />
                  </div>
                  <div className="text-2xl sm:text-3xl font-bold">{kpi.value}</div>
                  {kpi.change && (
                    <span className="text-xs text-green-500 flex items-center gap-0.5 mt-1">
                      <ArrowUpRight className="h-3 w-3" />{kpi.change}
                    </span>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>

          {chartData.length > 0 && (
            <Card className="border border-border rounded-sm shadow-none" data-testid="growth-chart-card">
              <CardHeader className="pb-2">
                <CardTitle className="text-lg font-bold">Subscriber Growth Overview</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-72" data-testid="growth-chart">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={chartData}>
                      <XAxis dataKey="date" stroke="hsl(var(--muted-foreground))" fontSize={11} tickLine={false} axisLine={false} />
                      <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} tickFormatter={formatCount} tickLine={false} axisLine={false} />
                      <Tooltip
                        contentStyle={{ backgroundColor: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: "4px", color: "hsl(var(--foreground))" }}
                        labelStyle={{ color: "hsl(var(--foreground))" }}
                        formatter={(val) => [formatCount(val), ""]}
                      />
                      {data.accounts_summary.map((a, i) => (
                        <Line key={a.id} type="monotone" dataKey={a.name} stroke={chartColors[i % chartColors.length]} strokeWidth={2} dot={false} />
                      ))}
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          )}

          <Card className="border border-border rounded-sm shadow-none" data-testid="recent-posts-card">
            <CardHeader className="pb-2">
              <CardTitle className="text-lg font-bold">Recent Posts</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-0">
                {data.recent_posts.map((post) => (
                  <div key={post.id} className="flex items-center justify-between py-3 border-b border-border last:border-0 table-row-hover px-2 -mx-2" data-testid={`recent-post-${post.id}`}>
                    <div className="min-w-0 flex-1 mr-4">
                      <p className="text-sm font-medium truncate">{post.title}</p>
                      <p className="text-xs text-muted-foreground">{post.account_name} &middot; {new Date(post.published_at).toLocaleDateString()}</p>
                    </div>
                    <div className="flex items-center gap-3 text-xs text-muted-foreground shrink-0">
                      <span>{post.likes} likes</span>
                      <Badge variant="secondary" className="rounded-sm text-xs">{typeof post.engagement_score === 'number' ? post.engagement_score.toFixed(0) : '0'}</Badge>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </>
      )}

      {/* Empty state */}
      {!loading && !hasData && !tracking && (
        <Card className="border border-dashed border-border rounded-sm shadow-none" data-testid="empty-state">
          <CardContent className="p-12 text-center">
            <Search className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
            <h3 className="text-lg font-bold mb-1">No newsletters tracked yet</h3>
            <p className="text-sm text-muted-foreground">Paste a Substack URL above to get started. We'll scrape real data and find competitors automatically.</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
