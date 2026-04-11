import { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import axios from "axios";
import { useTheme } from "next-themes";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Users, TrendingUp, Mail, DollarSign, ArrowLeft, Crown,
  Star, AlertTriangle, Lightbulb, Target, ExternalLink, Heart, MessageCircle, Clock,
} from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, LineChart, Line } from "recharts";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const formatCount = (n) => (n >= 1e6 ? (n / 1e6).toFixed(1) + "M" : n >= 1e3 ? (n / 1e3).toFixed(0) + "K" : String(n));

export default function AccountDetail() {
  const { id } = useParams();
  const [account, setAccount] = useState(null);
  const [insights, setInsights] = useState(null);
  const [posts, setPosts] = useState([]);
  const [competitors, setCompetitors] = useState([]);
  const [loading, setLoading] = useState(true);
  const { resolvedTheme } = useTheme();

  useEffect(() => {
    Promise.all([
      axios.get(`${API}/accounts/${id}`),
      axios.get(`${API}/accounts/${id}/insights`).catch(() => ({ data: null })),
      axios.get(`${API}/accounts/${id}/posts`),
      axios.get(`${API}/accounts/${id}/competitors`).catch(() => ({ data: { competitors: [] } })),
    ]).then(([accRes, insRes, postsRes, compRes]) => {
      setAccount(accRes.data);
      setInsights(insRes.data);
      setPosts(postsRes.data);
      setCompetitors(compRes.data?.competitors || []);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, [id]);

  if (loading) return <div className="space-y-6"><div className="h-12 w-48 skeleton-shimmer rounded" /><div className="h-96 skeleton-shimmer rounded" /></div>;
  if (!account) return <div className="text-muted-foreground">Account not found</div>;

  const tooltipStyle = { backgroundColor: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: "4px", color: "hsl(var(--foreground))" };
  const chartColor = resolvedTheme === "dark" ? "#FF6719" : "#FF6719";

  const growthData = account.growth_data || [];
  const engagementData = posts.slice(0, 15).map((p) => ({
    title: p.title?.length > 20 ? p.title.slice(0, 20) + "..." : p.title,
    likes: p.likes || 0,
    comments: p.comments || 0,
  })).reverse();

  return (
    <div className="space-y-6" data-testid="account-detail-page">
      <Link to="/accounts" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors" data-testid="back-to-accounts">
        <ArrowLeft className="h-4 w-4" /> Back to Accounts
      </Link>

      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start gap-5">
        {account.author_avatar && <img src={account.author_avatar} alt={account.author_name} className="h-16 w-16 rounded-full object-cover" />}
        <div className="flex-1">
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-4xl sm:text-5xl font-black tracking-tighter">{account.name}</h1>
            {account.is_primary && <Crown className="h-6 w-6 text-[#FF6719]" />}
            {insights?.competitive_position && <Badge className="rounded-sm bg-[#FF6719]/10 text-[#FF6719] border-[#FF6719]/20">{insights.competitive_position}</Badge>}
          </div>
          <p className="text-muted-foreground mt-1">by {account.author_name}</p>
          <p className="text-sm text-muted-foreground mt-2 max-w-2xl">{account.description}</p>
          {account.url && (
            <a href={account.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs text-[#FF6719] hover:underline mt-2" data-testid="visit-substack">
              Visit on Substack <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border border-border rounded-sm shadow-none metric-card">
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-1"><span className="text-xs font-bold uppercase tracking-[0.2em] text-muted-foreground">Subscribers</span><Users className="h-4 w-4 text-muted-foreground" /></div>
            <div className="text-2xl font-bold">{formatCount(insights?.estimated_subscriber_count || account.subscriber_count)}</div>
          </CardContent>
        </Card>
        <Card className="border border-border rounded-sm shadow-none metric-card">
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-1"><span className="text-xs font-bold uppercase tracking-[0.2em] text-muted-foreground">Open Rate</span><Mail className="h-4 w-4 text-muted-foreground" /></div>
            <div className="text-2xl font-bold">{insights?.estimated_open_rate || account.avg_open_rate || "~40"}%</div>
          </CardContent>
        </Card>
        <Card className="border border-border rounded-sm shadow-none metric-card">
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-1"><span className="text-xs font-bold uppercase tracking-[0.2em] text-muted-foreground">Engagement</span><TrendingUp className="h-4 w-4 text-muted-foreground" /></div>
            <div className="text-2xl font-bold">{insights?.engagement_score || account.engagement_score || 0}/100</div>
          </CardContent>
        </Card>
        <Card className="border border-border rounded-sm shadow-none metric-card">
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-1"><span className="text-xs font-bold uppercase tracking-[0.2em] text-muted-foreground">Est. Revenue</span><DollarSign className="h-4 w-4 text-muted-foreground" /></div>
            <div className="text-2xl font-bold">${formatCount(insights?.estimated_monthly_revenue || account.monthly_revenue_estimate || 0)}/mo</div>
          </CardContent>
        </Card>
      </div>

      {/* AI Insights */}
      {insights && insights.summary && (
        <Card className="border border-[#FF6719]/20 rounded-sm shadow-none" data-testid="ai-insights-card">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-bold flex items-center gap-2">
              <Star className="h-4 w-4 text-[#FF6719]" /> AI Analysis
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm leading-relaxed">{insights.summary}</p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.15em] text-green-500 mb-2 flex items-center gap-1"><Target className="h-3 w-3" /> Strengths</p>
                <ul className="space-y-1">{(insights.strengths || []).map((s, i) => <li key={i} className="text-sm text-muted-foreground">- {s}</li>)}</ul>
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.15em] text-orange-500 mb-2 flex items-center gap-1"><AlertTriangle className="h-3 w-3" /> Weaknesses</p>
                <ul className="space-y-1">{(insights.weaknesses || []).map((s, i) => <li key={i} className="text-sm text-muted-foreground">- {s}</li>)}</ul>
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.15em] text-blue-500 mb-2 flex items-center gap-1"><Lightbulb className="h-3 w-3" /> Opportunities</p>
                <ul className="space-y-1">{(insights.growth_opportunities || []).map((s, i) => <li key={i} className="text-sm text-muted-foreground">- {s}</li>)}</ul>
              </div>
            </div>
            {insights.content_strategy_tip && (
              <div className="bg-[#FF6719]/5 border border-[#FF6719]/20 p-3 rounded-sm">
                <p className="text-xs font-bold uppercase tracking-[0.15em] text-[#FF6719] mb-1">Strategy Tip</p>
                <p className="text-sm">{insights.content_strategy_tip}</p>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <Tabs defaultValue="posts" className="w-full" data-testid="account-tabs">
        <TabsList>
          <TabsTrigger value="posts" data-testid="tab-posts">Posts ({posts.length})</TabsTrigger>
          <TabsTrigger value="competitors" data-testid="tab-competitors">Competitors ({competitors.length})</TabsTrigger>
          <TabsTrigger value="charts" data-testid="tab-charts">Charts</TabsTrigger>
        </TabsList>

        <TabsContent value="posts" className="mt-4">
          <Card className="border border-border rounded-sm shadow-none">
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead><tr className="border-b border-border">
                    <th className="text-left py-3 px-4 text-xs font-bold uppercase tracking-[0.15em] text-muted-foreground">Post</th>
                    <th className="text-right py-3 px-4 text-xs font-bold uppercase tracking-[0.15em] text-muted-foreground"><Heart className="h-3 w-3 inline" /></th>
                    <th className="text-right py-3 px-4 text-xs font-bold uppercase tracking-[0.15em] text-muted-foreground"><MessageCircle className="h-3 w-3 inline" /></th>
                    <th className="text-right py-3 px-4 text-xs font-bold uppercase tracking-[0.15em] text-muted-foreground hidden sm:table-cell"><Clock className="h-3 w-3 inline" /></th>
                    <th className="text-right py-3 px-4 text-xs font-bold uppercase tracking-[0.15em] text-muted-foreground">Type</th>
                  </tr></thead>
                  <tbody>
                    {posts.map((p) => (
                      <tr key={p.id} className="border-b border-border table-row-hover">
                        <td className="py-3 px-4"><p className="font-medium truncate max-w-sm">{p.title}</p><p className="text-xs text-muted-foreground">{p.published_at ? new Date(p.published_at).toLocaleDateString() : ""}</p></td>
                        <td className="text-right py-3 px-4">{formatCount(p.likes || 0)}</td>
                        <td className="text-right py-3 px-4">{formatCount(p.comments || 0)}</td>
                        <td className="text-right py-3 px-4 hidden sm:table-cell text-muted-foreground">{p.reading_time || Math.ceil((p.word_count || 0) / 250)} min</td>
                        <td className="text-right py-3 px-4"><Badge variant={p.is_paid ? "default" : "secondary"} className={`rounded-sm text-xs ${p.is_paid ? "bg-[#FF6719] text-white" : ""}`}>{p.is_paid ? "Paid" : "Free"}</Badge></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="competitors" className="mt-4">
          {competitors.length === 0 ? (
            <Card className="border border-border rounded-sm shadow-none"><CardContent className="p-8 text-center text-muted-foreground">No competitors found in the same category yet. Track more newsletters to see comparisons.</CardContent></Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {competitors.map((c) => (
                <Link to={`/accounts/${c.id}`} key={c.id}>
                  <Card className="border border-border rounded-sm shadow-none hover:border-[#FF6719]/50 transition-colors cursor-pointer" data-testid={`competitor-${c.id}`}>
                    <CardContent className="p-4">
                      <p className="font-bold text-sm">{c.name}</p>
                      <p className="text-xs text-muted-foreground">{c.author_name}</p>
                      <div className="flex items-center gap-4 mt-3 text-xs text-muted-foreground">
                        <span><Users className="h-3 w-3 inline mr-1" />{formatCount(c.subscriber_count)}</span>
                        <span><TrendingUp className="h-3 w-3 inline mr-1" />{c.growth_rate}%</span>
                        <span><Mail className="h-3 w-3 inline mr-1" />{c.avg_open_rate}%</span>
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="charts" className="mt-4 space-y-4">
          {growthData.length > 0 && (
            <Card className="border border-border rounded-sm shadow-none" data-testid="detail-growth-chart">
              <CardHeader className="pb-2"><CardTitle className="text-base font-bold">Subscriber Growth</CardTitle></CardHeader>
              <CardContent>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={growthData}>
                      <XAxis dataKey="date" stroke="hsl(var(--muted-foreground))" fontSize={11} tickLine={false} axisLine={false} />
                      <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} tickFormatter={formatCount} tickLine={false} axisLine={false} />
                      <Tooltip contentStyle={tooltipStyle} formatter={(v) => [formatCount(v), "Subscribers"]} />
                      <Line type="monotone" dataKey="subscribers" stroke={chartColor} strokeWidth={2} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          )}
          {engagementData.length > 0 && (
            <Card className="border border-border rounded-sm shadow-none" data-testid="detail-engagement-chart">
              <CardHeader className="pb-2"><CardTitle className="text-base font-bold">Post Engagement</CardTitle></CardHeader>
              <CardContent>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={engagementData}>
                      <XAxis dataKey="title" stroke="hsl(var(--muted-foreground))" fontSize={10} tickLine={false} axisLine={false} interval={0} angle={-20} textAnchor="end" height={50} />
                      <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} tickLine={false} axisLine={false} />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Bar dataKey="likes" fill="#FF6719" name="Likes" radius={[2, 2, 0, 0]} />
                      <Bar dataKey="comments" fill="hsl(var(--accent))" name="Comments" radius={[2, 2, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
