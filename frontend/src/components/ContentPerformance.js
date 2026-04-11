import { useState, useEffect, useCallback } from "react";
import axios from "axios";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ArrowUpDown, Heart, MessageCircle, Share2, Eye, Clock, FileText } from "lucide-react";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const formatCount = (n) => (n >= 1e6 ? (n / 1e6).toFixed(1) + "M" : n >= 1e3 ? (n / 1e3).toFixed(0) + "K" : String(n));

const SORT_OPTIONS = [
  { value: "published_at", label: "Date" },
  { value: "likes", label: "Likes" },
  { value: "comments", label: "Comments" },
  { value: "open_rate", label: "Open Rate" },
  { value: "engagement_score", label: "Engagement" },
];

export default function ContentPerformance() {
  const [accounts, setAccounts] = useState([]);
  const [posts, setPosts] = useState([]);
  const [accountFilter, setAccountFilter] = useState("all");
  const [sortBy, setSortBy] = useState("published_at");
  const [sortOrder, setSortOrder] = useState("desc");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    axios.get(`${API}/accounts`).then((r) => setAccounts(r.data)).catch(() => {});
  }, []);

  const fetchPosts = useCallback(() => {
    setLoading(true);
    const params = new URLSearchParams({ sort_by: sortBy, order: sortOrder });
    if (accountFilter !== "all") params.append("account_id", accountFilter);
    axios.get(`${API}/posts?${params}`).then((r) => { setPosts(r.data); setLoading(false); }).catch(() => setLoading(false));
  }, [accountFilter, sortBy, sortOrder]);

  useEffect(() => { fetchPosts(); }, [fetchPosts]);

  const toggleSort = (field) => {
    if (sortBy === field) { setSortOrder((o) => (o === "desc" ? "asc" : "desc")); }
    else { setSortBy(field); setSortOrder("desc"); }
  };

  const topPost = posts.length > 0 ? posts.reduce((best, p) => (p.engagement_score > best.engagement_score ? p : best), posts[0]) : null;
  const avgEngagement = posts.length > 0 ? (posts.reduce((s, p) => s + p.engagement_score, 0) / posts.length).toFixed(1) : 0;
  const totalLikes = posts.reduce((s, p) => s + p.likes, 0);
  const totalComments = posts.reduce((s, p) => s + p.comments, 0);

  return (
    <div className="space-y-6" data-testid="content-page">
      <div>
        <h1 className="text-4xl sm:text-5xl font-black tracking-tighter">Content</h1>
        <p className="text-muted-foreground mt-1 text-sm">Analyze post performance across newsletters</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border border-border rounded-sm shadow-none metric-card">
          <CardContent className="p-4">
            <span className="text-xs font-bold uppercase tracking-[0.2em] text-muted-foreground">Total Posts</span>
            <div className="text-2xl font-bold mt-1" data-testid="total-posts">{posts.length}</div>
          </CardContent>
        </Card>
        <Card className="border border-border rounded-sm shadow-none metric-card">
          <CardContent className="p-4">
            <span className="text-xs font-bold uppercase tracking-[0.2em] text-muted-foreground">Avg Engagement</span>
            <div className="text-2xl font-bold mt-1" data-testid="avg-engagement">{avgEngagement}</div>
          </CardContent>
        </Card>
        <Card className="border border-border rounded-sm shadow-none metric-card">
          <CardContent className="p-4">
            <span className="text-xs font-bold uppercase tracking-[0.2em] text-muted-foreground">Total Likes</span>
            <div className="text-2xl font-bold mt-1">{formatCount(totalLikes)}</div>
          </CardContent>
        </Card>
        <Card className="border border-border rounded-sm shadow-none metric-card">
          <CardContent className="p-4">
            <span className="text-xs font-bold uppercase tracking-[0.2em] text-muted-foreground">Total Comments</span>
            <div className="text-2xl font-bold mt-1">{formatCount(totalComments)}</div>
          </CardContent>
        </Card>
      </div>

      {topPost && (
        <Card className="border border-[#FF6719]/30 rounded-sm shadow-none bg-[#FF6719]/5" data-testid="top-post-card">
          <CardContent className="p-5">
            <div className="flex items-center gap-2 mb-2">
              <Badge className="rounded-sm bg-[#FF6719] text-white text-xs">Top Performer</Badge>
              <span className="text-xs text-muted-foreground">{topPost.account_name}</span>
            </div>
            <p className="font-bold">{topPost.title}</p>
            <p className="text-xs text-muted-foreground mt-1">{topPost.subtitle}</p>
            <div className="flex items-center gap-4 mt-3 text-xs text-muted-foreground">
              <span className="flex items-center gap-1"><Heart className="h-3 w-3" />{topPost.likes}</span>
              <span className="flex items-center gap-1"><MessageCircle className="h-3 w-3" />{topPost.comments}</span>
              <span className="flex items-center gap-1"><Eye className="h-3 w-3" />{topPost.open_rate}% open</span>
              <span className="flex items-center gap-1"><Clock className="h-3 w-3" />{topPost.reading_time} min</span>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="flex flex-col sm:flex-row gap-3">
        <Select value={accountFilter} onValueChange={setAccountFilter}>
          <SelectTrigger className="w-full sm:w-56 rounded-sm" data-testid="filter-account"><SelectValue placeholder="All Accounts" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Accounts</SelectItem>
            {accounts.map((a) => <SelectItem key={a.id} value={a.id}>{a.name}</SelectItem>)}
          </SelectContent>
        </Select>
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
                {o.label} {sortBy === o.value && (sortOrder === "desc" ? " (high to low)" : " (low to high)")}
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
                  <th className="text-left py-3 px-4 text-xs font-bold uppercase tracking-[0.15em] text-muted-foreground hidden md:table-cell">Newsletter</th>
                  <th className="text-right py-3 px-4 text-xs font-bold uppercase tracking-[0.15em] text-muted-foreground"><Heart className="h-3 w-3 inline" /></th>
                  <th className="text-right py-3 px-4 text-xs font-bold uppercase tracking-[0.15em] text-muted-foreground"><MessageCircle className="h-3 w-3 inline" /></th>
                  <th className="text-right py-3 px-4 text-xs font-bold uppercase tracking-[0.15em] text-muted-foreground hidden sm:table-cell">Open %</th>
                  <th className="text-right py-3 px-4 text-xs font-bold uppercase tracking-[0.15em] text-muted-foreground">Score</th>
                  <th className="text-right py-3 px-4 text-xs font-bold uppercase tracking-[0.15em] text-muted-foreground hidden lg:table-cell">Date</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={7} className="p-8 text-center text-muted-foreground">Loading...</td></tr>
                ) : posts.length === 0 ? (
                  <tr><td colSpan={7} className="p-8 text-center text-muted-foreground">No posts found</td></tr>
                ) : posts.map((p) => (
                  <tr key={p.id} className="border-b border-border table-row-hover" data-testid={`post-row-${p.id}`}>
                    <td className="py-3 px-4">
                      <div className="max-w-xs">
                        <p className="font-medium truncate">{p.title}</p>
                        <p className="text-xs text-muted-foreground truncate">{p.subtitle}</p>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-muted-foreground hidden md:table-cell">{p.account_name}</td>
                    <td className="text-right py-3 px-4">{formatCount(p.likes)}</td>
                    <td className="text-right py-3 px-4">{formatCount(p.comments)}</td>
                    <td className="text-right py-3 px-4 hidden sm:table-cell">{p.open_rate}%</td>
                    <td className="text-right py-3 px-4">
                      <Badge variant={p.engagement_score >= 90 ? "default" : "secondary"} className={`rounded-sm text-xs ${p.engagement_score >= 90 ? "bg-[#FF6719] text-white" : ""}`}>
                        {p.engagement_score.toFixed(0)}
                      </Badge>
                    </td>
                    <td className="text-right py-3 px-4 text-muted-foreground hidden lg:table-cell">{new Date(p.published_at).toLocaleDateString()}</td>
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
