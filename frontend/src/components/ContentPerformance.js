import { useState, useEffect, useCallback } from "react";
import axios from "axios";
import { useTheme } from "next-themes";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, AreaChart, Area, PieChart, Pie, Cell } from "recharts";
import { ArrowUpDown, Heart, MessageCircle, Clock, FileText, BookOpen, TrendingUp, Layers } from "lucide-react";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const formatCount = (n) => (n >= 1e6 ? (n / 1e6).toFixed(1) + "M" : n >= 1e3 ? (n / 1e3).toFixed(0) + "K" : String(n));

const SORT_OPTIONS = [
  { value: "published_at", label: "Date" },
  { value: "likes", label: "Likes" },
  { value: "comments", label: "Comments" },
  { value: "engagement_score", label: "Engagement" },
  { value: "word_count", label: "Word Count" },
];

const PIE_COLORS = ["#FF6719", "#0055FF", "#22C55E", "#A855F7", "#F59E0B"];

export default function ContentPerformance() {
  const [account, setAccount] = useState(null);
  const [posts, setPosts] = useState([]);
  const [sortBy, setSortBy] = useState("published_at");
  const [sortOrder, setSortOrder] = useState("desc");
  const [loading, setLoading] = useState(true);
  const { resolvedTheme } = useTheme();

  useEffect(() => {
    // Find the primary (first tracked) account
    axios.get(`${API}/accounts`).then((r) => {
      const primary = r.data.find((a) => a.is_primary) || r.data[0];
      if (primary) {
        setAccount(primary);
        return axios.get(`${API}/posts?account_id=${primary.id}&sort_by=${sortBy}&order=${sortOrder}`);
      }
      setLoading(false);
      return null;
    }).then((r) => {
      if (r) setPosts(r.data);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  const fetchPosts = useCallback(() => {
    if (!account) return;
    setLoading(true);
    axios.get(`${API}/posts?account_id=${account.id}&sort_by=${sortBy}&order=${sortOrder}`)
      .then((r) => { setPosts(r.data); setLoading(false); }).catch(() => setLoading(false));
  }, [account, sortBy, sortOrder]);

  useEffect(() => { if (account) fetchPosts(); }, [sortBy, sortOrder, fetchPosts]);

  const toggleSort = (field) => {
    if (sortBy === field) setSortOrder((o) => (o === "desc" ? "asc" : "desc"));
    else { setSortBy(field); setSortOrder("desc"); }
  };

  if (!account && !loading) {
    return (
      <div className="space-y-6" data-testid="content-page">
        <h1 className="text-4xl sm:text-5xl font-black tracking-tighter">Content</h1>
        <Card className="border border-dashed border-border rounded-sm shadow-none">
          <CardContent className="p-12 text-center">
            <FileText className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
            <h3 className="text-lg font-bold mb-1">No newsletter tracked yet</h3>
            <p className="text-sm text-muted-foreground">Track a newsletter from the Dashboard to see your content analytics here.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Analytics calculations
  const totalLikes = posts.reduce((s, p) => s + (p.likes || 0), 0);
  const totalComments = posts.reduce((s, p) => s + (p.comments || 0), 0);
  const avgLikes = posts.length ? Math.round(totalLikes / posts.length) : 0;
  const avgComments = posts.length ? Math.round(totalComments / posts.length) : 0;
  const avgWords = posts.length ? Math.round(posts.reduce((s, p) => s + (p.word_count || 0), 0) / posts.length) : 0;
  const paidPosts = posts.filter((p) => p.is_paid).length;
  const freePosts = posts.length - paidPosts;
  const topPost = posts.length ? posts.reduce((best, p) => ((p.likes || 0) + (p.comments || 0) > (best.likes || 0) + (best.comments || 0) ? p : best), posts[0]) : null;

  // Engagement over time (reverse for chronological)
  const engagementTimeline = [...posts].reverse().map((p) => ({
    date: p.published_at ? new Date(p.published_at).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "",
    likes: p.likes || 0,
    comments: p.comments || 0,
  }));

  // Word count distribution
  const wordBuckets = { "< 500": 0, "500-1K": 0, "1K-2K": 0, "2K-5K": 0, "5K+": 0 };
  posts.forEach((p) => {
    const w = p.word_count || 0;
    if (w < 500) wordBuckets["< 500"]++;
    else if (w < 1000) wordBuckets["500-1K"]++;
    else if (w < 2000) wordBuckets["1K-2K"]++;
    else if (w < 5000) wordBuckets["2K-5K"]++;
    else wordBuckets["5K+"]++;
  });
  const wordDistData = Object.entries(wordBuckets).map(([range, count]) => ({ range, count }));

  // Free vs Paid pie
  const contentMix = [
    { name: "Free", value: freePosts },
    { name: "Paid", value: paidPosts },
  ].filter((d) => d.value > 0);

  const tooltipStyle = { backgroundColor: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: "4px", color: "hsl(var(--foreground))" };

  return (
    <div className="space-y-6" data-testid="content-page">
      <div>
        <h1 className="text-4xl sm:text-5xl font-black tracking-tighter">Content</h1>
        {account && <p className="text-muted-foreground mt-1 text-sm">Detailed analytics for <span className="text-foreground font-medium">{account.name}</span></p>}
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          { title: "Total Posts", value: posts.length, icon: FileText },
          { title: "Avg Likes", value: avgLikes, icon: Heart },
          { title: "Avg Comments", value: avgComments, icon: MessageCircle },
          { title: "Avg Words", value: formatCount(avgWords), icon: BookOpen },
          { title: "Total Engagement", value: formatCount(totalLikes + totalComments), icon: TrendingUp },
        ].map((kpi, i) => (
          <Card key={i} className="border border-border rounded-sm shadow-none metric-card">
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-bold uppercase tracking-[0.2em] text-muted-foreground">{kpi.title}</span>
                <kpi.icon className="h-3.5 w-3.5 text-muted-foreground" />
              </div>
              <div className="text-xl font-bold">{kpi.value}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Top Post */}
      {topPost && (
        <Card className="border border-[#FF6719]/30 rounded-sm shadow-none bg-[#FF6719]/5" data-testid="top-post-card">
          <CardContent className="p-5">
            <Badge className="rounded-sm bg-[#FF6719] text-white text-xs mb-2">Best Performing Post</Badge>
            <p className="font-bold text-lg">{topPost.title}</p>
            {topPost.subtitle && <p className="text-sm text-muted-foreground mt-1">{topPost.subtitle}</p>}
            <div className="flex items-center gap-4 mt-3 text-sm text-muted-foreground">
              <span className="flex items-center gap-1"><Heart className="h-3.5 w-3.5" />{topPost.likes || 0} likes</span>
              <span className="flex items-center gap-1"><MessageCircle className="h-3.5 w-3.5" />{topPost.comments || 0} comments</span>
              <span className="flex items-center gap-1"><BookOpen className="h-3.5 w-3.5" />{formatCount(topPost.word_count || 0)} words</span>
              <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{topPost.reading_time || Math.ceil((topPost.word_count || 0) / 250)} min read</span>
              {topPost.is_paid && <Badge className="rounded-sm bg-[#FF6719]/20 text-[#FF6719] text-xs">Paid</Badge>}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Analytics Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="border border-border rounded-sm shadow-none lg:col-span-2" data-testid="engagement-timeline">
          <CardHeader className="pb-2"><CardTitle className="text-base font-bold">Engagement Over Time</CardTitle></CardHeader>
          <CardContent>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={engagementTimeline}>
                  <XAxis dataKey="date" stroke="hsl(var(--muted-foreground))" fontSize={10} tickLine={false} axisLine={false} />
                  <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Area type="monotone" dataKey="likes" stroke="#FF6719" fill="#FF6719" fillOpacity={0.1} strokeWidth={2} name="Likes" />
                  <Area type="monotone" dataKey="comments" stroke="hsl(var(--accent))" fill="hsl(var(--accent))" fillOpacity={0.1} strokeWidth={2} name="Comments" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card className="border border-border rounded-sm shadow-none" data-testid="content-mix">
            <CardHeader className="pb-2"><CardTitle className="text-sm font-bold flex items-center gap-2"><Layers className="h-4 w-4" /> Content Mix</CardTitle></CardHeader>
            <CardContent>
              <div className="h-28 flex items-center justify-center">
                {contentMix.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={contentMix} cx="50%" cy="50%" outerRadius={50} dataKey="value" label={({ name, value }) => `${name}: ${value}`} labelLine={false}>
                        {contentMix.map((_, i) => <Cell key={i} fill={PIE_COLORS[i]} />)}
                      </Pie>
                      <Tooltip contentStyle={tooltipStyle} />
                    </PieChart>
                  </ResponsiveContainer>
                ) : <p className="text-xs text-muted-foreground">No data</p>}
              </div>
            </CardContent>
          </Card>

          <Card className="border border-border rounded-sm shadow-none" data-testid="word-dist">
            <CardHeader className="pb-2"><CardTitle className="text-sm font-bold">Word Count Distribution</CardTitle></CardHeader>
            <CardContent>
              <div className="h-28">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={wordDistData}>
                    <XAxis dataKey="range" stroke="hsl(var(--muted-foreground))" fontSize={10} tickLine={false} axisLine={false} />
                    <YAxis stroke="hsl(var(--muted-foreground))" fontSize={10} tickLine={false} axisLine={false} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Bar dataKey="count" fill="#FF6719" radius={[2, 2, 0, 0]} name="Posts" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Posts table */}
      <div className="flex items-center gap-3">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" className="rounded-sm" data-testid="sort-dropdown">
              <ArrowUpDown className="h-4 w-4 mr-2" />
              Sort: {SORT_OPTIONS.find((o) => o.value === sortBy)?.label} ({sortOrder})
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            {SORT_OPTIONS.map((o) => (
              <DropdownMenuItem key={o.value} onClick={() => toggleSort(o.value)} data-testid={`sort-${o.value}`}>
                {o.label} {sortBy === o.value && (sortOrder === "desc" ? " (high-low)" : " (low-high)")}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <Card className="border border-border rounded-sm shadow-none" data-testid="posts-table-card">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left py-3 px-4 text-xs font-bold uppercase tracking-[0.15em] text-muted-foreground">Post</th>
                  <th className="text-right py-3 px-4 text-xs font-bold uppercase tracking-[0.15em] text-muted-foreground"><Heart className="h-3 w-3 inline" /> Likes</th>
                  <th className="text-right py-3 px-4 text-xs font-bold uppercase tracking-[0.15em] text-muted-foreground"><MessageCircle className="h-3 w-3 inline" /> Comments</th>
                  <th className="text-right py-3 px-4 text-xs font-bold uppercase tracking-[0.15em] text-muted-foreground hidden sm:table-cell">Words</th>
                  <th className="text-right py-3 px-4 text-xs font-bold uppercase tracking-[0.15em] text-muted-foreground hidden sm:table-cell">Read</th>
                  <th className="text-right py-3 px-4 text-xs font-bold uppercase tracking-[0.15em] text-muted-foreground">Type</th>
                  <th className="text-right py-3 px-4 text-xs font-bold uppercase tracking-[0.15em] text-muted-foreground hidden lg:table-cell">Date</th>
                </tr>
              </thead>
              <tbody>
                {posts.map((p) => (
                  <tr key={p.id} className="border-b border-border table-row-hover" data-testid={`post-row-${p.id}`}>
                    <td className="py-3 px-4"><p className="font-medium truncate max-w-sm">{p.title}</p>{p.subtitle && <p className="text-xs text-muted-foreground truncate max-w-sm">{p.subtitle}</p>}</td>
                    <td className="text-right py-3 px-4">{formatCount(p.likes || 0)}</td>
                    <td className="text-right py-3 px-4">{formatCount(p.comments || 0)}</td>
                    <td className="text-right py-3 px-4 hidden sm:table-cell text-muted-foreground">{formatCount(p.word_count || 0)}</td>
                    <td className="text-right py-3 px-4 hidden sm:table-cell text-muted-foreground">{p.reading_time || Math.ceil((p.word_count || 0) / 250)} min</td>
                    <td className="text-right py-3 px-4"><Badge variant={p.is_paid ? "default" : "secondary"} className={`rounded-sm text-xs ${p.is_paid ? "bg-[#FF6719] text-white" : ""}`}>{p.is_paid ? "Paid" : "Free"}</Badge></td>
                    <td className="text-right py-3 px-4 text-muted-foreground hidden lg:table-cell">{p.published_at ? new Date(p.published_at).toLocaleDateString() : ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
