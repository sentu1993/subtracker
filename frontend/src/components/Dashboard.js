import { useState, useEffect } from "react";
import axios from "axios";
import { useTheme } from "next-themes";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Users, TrendingUp, Mail, Zap, ArrowUpRight } from "lucide-react";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const formatCount = (num) => {
  if (num >= 1000000) return (num / 1000000).toFixed(1) + "M";
  if (num >= 1000) return (num / 1000).toFixed(0) + "K";
  return num.toString();
};

const CHART_COLORS_DARK = ["#FF6719", "#0055FF", "#FF453A", "#FFFFFF", "#737373", "#A855F7", "#22D3EE", "#F59E0B"];
const CHART_COLORS_LIGHT = ["#FF6719", "#002FA7", "#FF3B30", "#0A0A0A", "#A3A3A3", "#7C3AED", "#0891B2", "#D97706"];

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const { resolvedTheme } = useTheme();
  const chartColors = resolvedTheme === "dark" ? CHART_COLORS_DARK : CHART_COLORS_LIGHT;

  useEffect(() => {
    axios.get(`${API}/dashboard`).then((r) => { setData(r.data); setLoading(false); }).catch(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="space-y-6" data-testid="dashboard-loading">
        <div className="h-12 w-64 skeleton-shimmer rounded" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => <div key={i} className="h-24 skeleton-shimmer rounded" />)}
        </div>
        <div className="h-80 skeleton-shimmer rounded" />
      </div>
    );
  }
  if (!data) return <div data-testid="dashboard-error" className="text-muted-foreground">Failed to load dashboard</div>;

  const kpis = [
    { title: "Total Subscribers", value: formatCount(data.total_subscribers), icon: Users, change: `+${data.avg_growth_rate}%` },
    { title: "Avg Open Rate", value: `${data.avg_open_rate}%`, icon: Mail, change: null },
    { title: "Growth Rate", value: `${data.avg_growth_rate}%/mo`, icon: TrendingUp, change: null },
    { title: "Tracked Accounts", value: data.total_accounts, icon: Zap, change: null },
  ];

  const chartData = data.accounts_summary.length > 0
    ? data.accounts_summary[0].growth_data.map((pt, i) => {
        const entry = { date: pt.date };
        data.accounts_summary.forEach((a) => { if (a.growth_data[i]) entry[a.name] = a.growth_data[i].subscribers; });
        return entry;
      })
    : [];

  return (
    <div className="space-y-6" data-testid="dashboard-page">
      <div className="animate-fade-in-up">
        <h1 className="text-4xl sm:text-5xl font-black tracking-tighter">Dashboard</h1>
        <p className="text-muted-foreground mt-1 text-sm">Track and analyze your Substack ecosystem</p>
      </div>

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

      <Card className="border border-border rounded-sm shadow-none animate-fade-in-up animation-delay-300" data-testid="growth-chart-card">
        <CardHeader className="pb-2">
          <CardTitle className="text-lg font-bold">Subscriber Growth Overview</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-80" data-testid="growth-chart">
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

      <Card className="border border-border rounded-sm shadow-none animate-fade-in-up animation-delay-400" data-testid="recent-posts-card">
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
                  <span className="hidden sm:inline">{post.open_rate}% open</span>
                  <Badge variant="secondary" className="rounded-sm text-xs">{post.engagement_score.toFixed(0)}</Badge>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
