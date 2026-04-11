import { useState, useEffect, useCallback } from "react";
import axios from "axios";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Progress } from "@/components/ui/progress";
import { Trophy, Medal, ArrowUpDown, Crown } from "lucide-react";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const formatCount = (n) => (n >= 1e6 ? (n / 1e6).toFixed(1) + "M" : n >= 1e3 ? (n / 1e3).toFixed(0) + "K" : String(n));

const METRICS = [
  { value: "subscriber_count", label: "Subscribers" },
  { value: "growth_rate", label: "Growth Rate" },
  { value: "avg_open_rate", label: "Open Rate" },
  { value: "engagement_score", label: "Engagement" },
  { value: "paid_subscribers", label: "Paid Subscribers" },
  { value: "monthly_revenue_estimate", label: "Revenue" },
];

const getRankIcon = (rank) => {
  if (rank === 1) return <Trophy className="h-5 w-5 text-[#FF6719]" />;
  if (rank === 2) return <Medal className="h-5 w-5 text-[#A3A3A3]" />;
  if (rank === 3) return <Medal className="h-5 w-5 text-[#CD7F32]" />;
  return <span className="text-sm font-bold text-muted-foreground w-5 text-center">{rank}</span>;
};

const getMetricDisplay = (account, metric) => {
  switch (metric) {
    case "subscriber_count": return formatCount(account.subscriber_count);
    case "growth_rate": return `${account.growth_rate}%`;
    case "avg_open_rate": return `${account.avg_open_rate}%`;
    case "engagement_score": return account.engagement_score.toFixed(0);
    case "paid_subscribers": return formatCount(account.paid_subscribers);
    case "monthly_revenue_estimate": return `$${formatCount(account.monthly_revenue_estimate)}`;
    default: return "";
  }
};

const getProgress = (account, metric, maxVal) => {
  const val = account[metric];
  return maxVal > 0 ? (val / maxVal) * 100 : 0;
};

export default function Leaderboard() {
  const [accounts, setAccounts] = useState([]);
  const [sortBy, setSortBy] = useState("subscriber_count");
  const [order, setOrder] = useState("desc");
  const [loading, setLoading] = useState(true);

  const fetchLeaderboard = useCallback(() => {
    setLoading(true);
    axios.get(`${API}/leaderboard?sort_by=${sortBy}&order=${order}`).then((r) => { setAccounts(r.data); setLoading(false); }).catch(() => setLoading(false));
  }, [sortBy, order]);

  useEffect(() => { fetchLeaderboard(); }, [fetchLeaderboard]);

  const maxVal = accounts.length > 0 ? Math.max(...accounts.map((a) => a[sortBy])) : 1;

  return (
    <div className="space-y-6" data-testid="leaderboard-page">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-4xl sm:text-5xl font-black tracking-tighter">Leaderboard</h1>
          <p className="text-muted-foreground mt-1 text-sm">Rankings across all tracked newsletters</p>
        </div>
        <div className="flex items-center gap-2">
          <Select value={sortBy} onValueChange={setSortBy}>
            <SelectTrigger className="w-44 rounded-sm" data-testid="leaderboard-sort-metric">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {METRICS.map((m) => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}
            </SelectContent>
          </Select>
          <Button variant="outline" size="icon" className="rounded-sm" onClick={() => setOrder((o) => (o === "desc" ? "asc" : "desc"))} data-testid="leaderboard-toggle-order">
            <ArrowUpDown className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <Card className="border border-border rounded-sm shadow-none" data-testid="leaderboard-card">
        <CardContent className="p-0">
          {loading ? (
            <div className="p-8 text-center text-muted-foreground">Loading...</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border">
                    <th className="text-center py-3 px-3 text-xs font-bold uppercase tracking-[0.15em] text-muted-foreground w-12">#</th>
                    <th className="text-left py-3 px-3 text-xs font-bold uppercase tracking-[0.15em] text-muted-foreground">Newsletter</th>
                    <th className="text-left py-3 px-3 text-xs font-bold uppercase tracking-[0.15em] text-muted-foreground hidden md:table-cell">Category</th>
                    <th className="text-right py-3 px-3 text-xs font-bold uppercase tracking-[0.15em] text-muted-foreground">{METRICS.find((m) => m.value === sortBy)?.label}</th>
                    <th className="py-3 px-3 text-xs font-bold uppercase tracking-[0.15em] text-muted-foreground hidden sm:table-cell w-40">Bar</th>
                    <th className="text-right py-3 px-3 text-xs font-bold uppercase tracking-[0.15em] text-muted-foreground hidden lg:table-cell">Subs</th>
                    <th className="text-right py-3 px-3 text-xs font-bold uppercase tracking-[0.15em] text-muted-foreground hidden lg:table-cell">Open %</th>
                    <th className="text-right py-3 px-3 text-xs font-bold uppercase tracking-[0.15em] text-muted-foreground hidden xl:table-cell">Growth</th>
                  </tr>
                </thead>
                <tbody>
                  {accounts.map((a) => (
                    <tr key={a.id} className="border-b border-border table-row-hover" data-testid={`leaderboard-row-${a.rank}`}>
                      <td className="text-center py-3 px-3">{getRankIcon(a.rank)}</td>
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-3">
                          <img src={a.author_avatar} alt={a.author_name} className="h-8 w-8 rounded-full object-cover hidden sm:block" />
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="font-bold">{a.name}</span>
                              {a.is_primary && <Crown className="h-3.5 w-3.5 text-[#FF6719]" />}
                            </div>
                            <span className="text-xs text-muted-foreground">{a.author_name}</span>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3 hidden md:table-cell">
                        <Badge variant="secondary" className="rounded-sm text-xs">{a.category}</Badge>
                      </td>
                      <td className="text-right py-3 px-3 font-bold">{getMetricDisplay(a, sortBy)}</td>
                      <td className="py-3 px-3 hidden sm:table-cell">
                        <Progress value={getProgress(a, sortBy, maxVal)} className="h-2" />
                      </td>
                      <td className="text-right py-3 px-3 hidden lg:table-cell text-muted-foreground">{formatCount(a.subscriber_count)}</td>
                      <td className="text-right py-3 px-3 hidden lg:table-cell text-muted-foreground">{a.avg_open_rate}%</td>
                      <td className="text-right py-3 px-3 hidden xl:table-cell text-green-500">+{a.growth_rate}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
