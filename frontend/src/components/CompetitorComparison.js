import { useState, useEffect } from "react";
import axios from "axios";
import { useTheme } from "next-themes";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis } from "recharts";
import { Plus, X, Search, Loader2, Users, TrendingUp, Mail, Zap } from "lucide-react";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const formatCount = (n) => (n >= 1e6 ? (n / 1e6).toFixed(1) + "M" : n >= 1e3 ? (n / 1e3).toFixed(0) + "K" : String(n));

const COLORS_DARK = ["#FF6719", "#0055FF", "#FF453A", "#FFFFFF", "#737373"];
const COLORS_LIGHT = ["#FF6719", "#002FA7", "#FF3B30", "#0A0A0A", "#A3A3A3"];

export default function CompetitorComparison() {
  const [accounts, setAccounts] = useState([]);
  const [compareList, setCompareList] = useState([]);
  const [suggestions, setSuggestions] = useState([]);
  const [url, setUrl] = useState("");
  const [adding, setAdding] = useState(false);
  const [loading, setLoading] = useState(true);
  const { resolvedTheme } = useTheme();
  const colors = resolvedTheme === "dark" ? COLORS_DARK : COLORS_LIGHT;
  const tooltipStyle = { backgroundColor: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: "4px", color: "hsl(var(--foreground))" };

  useEffect(() => {
    axios.get(`${API}/accounts`).then((r) => {
      setAccounts(r.data);
      // Find primary account and get its AI suggestions
      const primary = r.data.find((a) => a.is_primary) || r.data[0];
      if (primary) {
        setCompareList([primary]);
        // Fetch insights for suggestions
        axios.get(`${API}/accounts/${primary.id}/insights`).then((ins) => {
          const topComps = ins.data?.top_competitors || [];
          const topUrls = ins.data?.top_competitor_urls || [];
          const sugs = topComps.map((name, i) => ({
            name,
            url: topUrls[i] || `https://${name.toLowerCase().replace(/[^a-z0-9]/g, "")}.substack.com`,
            added: r.data.some((a) => a.name === name),
          }));
          setSuggestions(sugs);
        }).catch(() => {});
      }
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  const addByUrl = async () => {
    if (!url.trim()) { toast.error("Enter a Substack URL"); return; }
    setAdding(true);
    try {
      const res = await axios.post(`${API}/track`, { url: url.trim() });
      const acc = res.data.account;
      if (!compareList.find((c) => c.id === acc.id)) {
        setCompareList((prev) => [...prev, acc]);
      }
      toast.success(`${acc.name} added to comparison`);
      setUrl("");
    } catch (err) {
      toast.error(err.response?.data?.detail || "Failed to add. Check the URL.");
    }
    setAdding(false);
  };

  const addSuggestion = async (sug) => {
    // Check if already in tracked accounts
    const existing = accounts.find((a) => a.name === sug.name);
    if (existing) {
      if (!compareList.find((c) => c.id === existing.id)) {
        setCompareList((prev) => [...prev, existing]);
        toast.success(`${sug.name} added to comparison`);
      }
      return;
    }
    setAdding(true);
    try {
      const res = await axios.post(`${API}/track`, { url: sug.url });
      const acc = res.data.account;
      if (!compareList.find((c) => c.id === acc.id)) {
        setCompareList((prev) => [...prev, acc]);
      }
      toast.success(`${acc.name} added to comparison`);
    } catch { toast.error(`Failed to track ${sug.name}`); }
    setAdding(false);
  };

  const removeFromCompare = (id) => {
    setCompareList((prev) => prev.filter((c) => c.id !== id));
  };

  if (loading) return <div className="h-96 skeleton-shimmer rounded" />;

  const subBarData = compareList.map((a) => ({ name: a.name.length > 18 ? a.name.slice(0, 18) + "..." : a.name, subscribers: a.subscriber_count }));
  const engBarData = compareList.map((a) => ({ name: a.name.length > 18 ? a.name.slice(0, 18) + "..." : a.name, engagement: a.engagement_score || 0, open_rate: a.avg_open_rate || 0 }));

  const radarData = compareList.length > 1 ? [
    { metric: "Subscribers", ...Object.fromEntries(compareList.map((a) => [a.name, Math.min((a.subscriber_count / Math.max(...compareList.map(c => c.subscriber_count), 1)) * 100, 100)])) },
    { metric: "Open Rate", ...Object.fromEntries(compareList.map((a) => [a.name, (a.avg_open_rate || 0) / 65 * 100])) },
    { metric: "Engagement", ...Object.fromEntries(compareList.map((a) => [a.name, a.engagement_score || 0])) },
    { metric: "Growth", ...Object.fromEntries(compareList.map((a) => [a.name, (a.growth_rate || 0) / 7 * 100])) },
    { metric: "Revenue", ...Object.fromEntries(compareList.map((a) => [a.name, Math.min((a.monthly_revenue_estimate || 0) / Math.max(...compareList.map(c => c.monthly_revenue_estimate || 0), 1) * 100, 100)])) },
  ] : [];

  return (
    <div className="space-y-6" data-testid="compare-page">
      <div>
        <h1 className="text-4xl sm:text-5xl font-black tracking-tighter">Compare</h1>
        <p className="text-muted-foreground mt-1 text-sm">Add competitors by URL to compare side-by-side</p>
      </div>

      {/* Add competitor by URL */}
      <Card className="border border-border rounded-sm shadow-none" data-testid="add-competitor-card">
        <CardContent className="p-5">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-muted-foreground mb-3">Add Competitor</p>
          <div className="flex gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                data-testid="compare-url-input"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && !adding && addByUrl()}
                placeholder="https://newsletter.substack.com"
                className="pl-9 rounded-sm"
                disabled={adding}
              />
            </div>
            <Button onClick={addByUrl} disabled={adding} className="bg-[#FF6719] hover:bg-[#E55B14] text-white rounded-sm px-6" data-testid="add-competitor-btn">
              {adding ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            </Button>
          </div>

          {/* AI Suggestions */}
          {suggestions.length > 0 && (
            <div className="mt-4">
              <p className="text-xs text-muted-foreground mb-2">AI-suggested competitors:</p>
              <div className="flex flex-wrap gap-2">
                {suggestions.map((sug, i) => (
                  <Button
                    key={i}
                    variant="outline"
                    size="sm"
                    className="rounded-sm text-xs h-7 gap-1 border-dashed"
                    onClick={() => addSuggestion(sug)}
                    disabled={adding || compareList.some((c) => c.name === sug.name)}
                    data-testid={`suggestion-${i}`}
                  >
                    <Plus className="h-3 w-3" /> {sug.name}
                  </Button>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Compared newsletters */}
      {compareList.length > 0 && (
        <div className="flex flex-wrap gap-2" data-testid="compare-pills">
          {compareList.map((a, i) => (
            <Badge key={a.id} variant="outline" className="rounded-sm py-1.5 px-3 text-sm gap-2" style={{ borderColor: colors[i % colors.length], color: colors[i % colors.length] }}>
              {a.name} ({formatCount(a.subscriber_count)})
              {compareList.length > 1 && (
                <button onClick={() => removeFromCompare(a.id)} className="hover:opacity-70"><X className="h-3 w-3" /></button>
              )}
            </Badge>
          ))}
        </div>
      )}

      {/* Charts - only show when 2+ accounts */}
      {compareList.length >= 2 && (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card className="border border-border rounded-sm shadow-none" data-testid="subscribers-chart">
              <CardHeader className="pb-2"><CardTitle className="text-base font-bold">Subscriber Count</CardTitle></CardHeader>
              <CardContent>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={subBarData} layout="vertical">
                      <XAxis type="number" tickFormatter={formatCount} stroke="hsl(var(--muted-foreground))" fontSize={11} tickLine={false} axisLine={false} />
                      <YAxis type="category" dataKey="name" width={130} stroke="hsl(var(--muted-foreground))" fontSize={11} tickLine={false} axisLine={false} />
                      <Tooltip contentStyle={tooltipStyle} formatter={(val) => [formatCount(val), "Subscribers"]} />
                      <Bar dataKey="subscribers" fill="#FF6719" radius={[0, 2, 2, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            <Card className="border border-border rounded-sm shadow-none" data-testid="radar-chart">
              <CardHeader className="pb-2"><CardTitle className="text-base font-bold">Overall Comparison</CardTitle></CardHeader>
              <CardContent>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <RadarChart data={radarData}>
                      <PolarGrid stroke="hsl(var(--border))" />
                      <PolarAngleAxis dataKey="metric" stroke="hsl(var(--muted-foreground))" fontSize={11} />
                      <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
                      {compareList.map((a, i) => (
                        <Radar key={a.id} name={a.name} dataKey={a.name} stroke={colors[i % colors.length]} fill={colors[i % colors.length]} fillOpacity={0.15} strokeWidth={2} />
                      ))}
                      <Tooltip contentStyle={tooltipStyle} />
                    </RadarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          </div>

          <Card className="border border-border rounded-sm shadow-none" data-testid="comparison-table">
            <CardHeader className="pb-2"><CardTitle className="text-base font-bold">Side-by-Side</CardTitle></CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="text-left py-3 px-2 text-xs font-bold uppercase tracking-[0.15em] text-muted-foreground">Newsletter</th>
                      <th className="text-right py-3 px-2 text-xs font-bold uppercase tracking-[0.15em] text-muted-foreground">Subscribers</th>
                      <th className="text-right py-3 px-2 text-xs font-bold uppercase tracking-[0.15em] text-muted-foreground">Paid</th>
                      <th className="text-right py-3 px-2 text-xs font-bold uppercase tracking-[0.15em] text-muted-foreground">Open %</th>
                      <th className="text-right py-3 px-2 text-xs font-bold uppercase tracking-[0.15em] text-muted-foreground">Growth</th>
                      <th className="text-right py-3 px-2 text-xs font-bold uppercase tracking-[0.15em] text-muted-foreground">Engagement</th>
                      <th className="text-right py-3 px-2 text-xs font-bold uppercase tracking-[0.15em] text-muted-foreground">Revenue</th>
                    </tr>
                  </thead>
                  <tbody>
                    {compareList.map((a, i) => (
                      <tr key={a.id} className="border-b border-border table-row-hover">
                        <td className="py-3 px-2 font-medium">
                          <div className="flex items-center gap-2">
                            <div className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: colors[i % colors.length] }} />
                            {a.name}
                            {a.is_primary && <Badge className="rounded-sm text-xs bg-[#FF6719] text-white">You</Badge>}
                          </div>
                        </td>
                        <td className="text-right py-3 px-2">{formatCount(a.subscriber_count)}</td>
                        <td className="text-right py-3 px-2">{formatCount(a.paid_subscribers || 0)}</td>
                        <td className="text-right py-3 px-2">{a.avg_open_rate || 0}%</td>
                        <td className="text-right py-3 px-2 text-green-500">+{a.growth_rate || 0}%</td>
                        <td className="text-right py-3 px-2">{a.engagement_score || 0}</td>
                        <td className="text-right py-3 px-2">${formatCount(a.monthly_revenue_estimate || 0)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </>
      )}

      {compareList.length < 2 && (
        <Card className="border border-dashed border-border rounded-sm shadow-none">
          <CardContent className="p-12 text-center">
            <Users className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
            <h3 className="text-lg font-bold mb-1">Add at least 2 newsletters to compare</h3>
            <p className="text-sm text-muted-foreground">Paste a Substack URL above or click an AI suggestion to add competitors.</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
