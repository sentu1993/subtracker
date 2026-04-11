import { useState, useEffect } from "react";
import axios from "axios";
import { useTheme } from "next-themes";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis } from "recharts";
import { GitCompareArrows } from "lucide-react";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const formatCount = (n) => (n >= 1e6 ? (n / 1e6).toFixed(1) + "M" : n >= 1e3 ? (n / 1e3).toFixed(0) + "K" : String(n));

const COLORS_DARK = ["#FF6719", "#0055FF", "#FF453A", "#FFFFFF", "#737373"];
const COLORS_LIGHT = ["#FF6719", "#002FA7", "#FF3B30", "#0A0A0A", "#A3A3A3"];

export default function CompetitorComparison() {
  const [accounts, setAccounts] = useState([]);
  const [selectedId, setSelectedId] = useState("");
  const [compData, setCompData] = useState(null);
  const [loading, setLoading] = useState(true);
  const { resolvedTheme } = useTheme();
  const colors = resolvedTheme === "dark" ? COLORS_DARK : COLORS_LIGHT;

  useEffect(() => {
    axios.get(`${API}/accounts`).then((r) => {
      setAccounts(r.data);
      setLoading(false);
      if (r.data.length > 0) {
        const primary = r.data.find((a) => a.is_primary) || r.data[0];
        setSelectedId(primary.id);
      }
    }).catch(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!selectedId) return;
    axios.get(`${API}/accounts/${selectedId}/competitors`).then((r) => setCompData(r.data)).catch(() => {});
  }, [selectedId]);

  if (loading) return <div className="h-96 skeleton-shimmer rounded" />;

  const allCompared = compData ? [compData.account, ...compData.competitors] : [];

  const subBarData = allCompared.map((a) => ({ name: a.name.length > 15 ? a.name.slice(0, 15) + "..." : a.name, subscribers: a.subscriber_count, fullName: a.name }));
  const openBarData = allCompared.map((a) => ({ name: a.name.length > 15 ? a.name.slice(0, 15) + "..." : a.name, open_rate: a.avg_open_rate, fullName: a.name }));
  const engBarData = allCompared.map((a) => ({ name: a.name.length > 15 ? a.name.slice(0, 15) + "..." : a.name, engagement: a.engagement_score, fullName: a.name }));

  const radarData = [
    { metric: "Subscribers", ...Object.fromEntries(allCompared.map((a) => [a.name, Math.min((a.subscriber_count / 4000000) * 100, 100)])) },
    { metric: "Open Rate", ...Object.fromEntries(allCompared.map((a) => [a.name, (a.avg_open_rate / 65) * 100])) },
    { metric: "Engagement", ...Object.fromEntries(allCompared.map((a) => [a.name, a.engagement_score])) },
    { metric: "Growth", ...Object.fromEntries(allCompared.map((a) => [a.name, (a.growth_rate / 7) * 100])) },
    { metric: "Click Rate", ...Object.fromEntries(allCompared.map((a) => [a.name, (a.avg_click_rate / 16) * 100])) },
  ];

  const tooltipStyle = { backgroundColor: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: "4px", color: "hsl(var(--foreground))" };

  return (
    <div className="space-y-6" data-testid="compare-page">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-4xl sm:text-5xl font-black tracking-tighter">Compare</h1>
          <p className="text-muted-foreground mt-1 text-sm">Analyze your newsletter against competitors</p>
        </div>
        <Select value={selectedId} onValueChange={setSelectedId}>
          <SelectTrigger className="w-full sm:w-64 rounded-sm" data-testid="compare-select-account">
            <SelectValue placeholder="Select account" />
          </SelectTrigger>
          <SelectContent>
            {accounts.map((a) => <SelectItem key={a.id} value={a.id}>{a.name}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {compData && compData.competitors.length === 0 && (
        <Card className="border border-border rounded-sm shadow-none">
          <CardContent className="p-8 text-center">
            <GitCompareArrows className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
            <p className="text-muted-foreground">No competitors found in the same category.</p>
          </CardContent>
        </Card>
      )}

      {allCompared.length > 1 && (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card className="border border-border rounded-sm shadow-none" data-testid="subscribers-chart">
              <CardHeader className="pb-2"><CardTitle className="text-base font-bold">Subscriber Count</CardTitle></CardHeader>
              <CardContent>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={subBarData} layout="vertical">
                      <XAxis type="number" tickFormatter={formatCount} stroke="hsl(var(--muted-foreground))" fontSize={11} tickLine={false} axisLine={false} />
                      <YAxis type="category" dataKey="name" width={110} stroke="hsl(var(--muted-foreground))" fontSize={11} tickLine={false} axisLine={false} />
                      <Tooltip contentStyle={tooltipStyle} formatter={(val) => [formatCount(val), "Subscribers"]} />
                      <Bar dataKey="subscribers" fill="#FF6719" radius={[0, 2, 2, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            <Card className="border border-border rounded-sm shadow-none" data-testid="open-rate-chart">
              <CardHeader className="pb-2"><CardTitle className="text-base font-bold">Open Rate %</CardTitle></CardHeader>
              <CardContent>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={openBarData} layout="vertical">
                      <XAxis type="number" domain={[0, 70]} stroke="hsl(var(--muted-foreground))" fontSize={11} tickLine={false} axisLine={false} />
                      <YAxis type="category" dataKey="name" width={110} stroke="hsl(var(--muted-foreground))" fontSize={11} tickLine={false} axisLine={false} />
                      <Tooltip contentStyle={tooltipStyle} formatter={(val) => [`${val}%`, "Open Rate"]} />
                      <Bar dataKey="open_rate" fill="hsl(var(--accent))" radius={[0, 2, 2, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card className="border border-border rounded-sm shadow-none" data-testid="engagement-chart">
              <CardHeader className="pb-2"><CardTitle className="text-base font-bold">Engagement Score</CardTitle></CardHeader>
              <CardContent>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={engBarData} layout="vertical">
                      <XAxis type="number" domain={[0, 100]} stroke="hsl(var(--muted-foreground))" fontSize={11} tickLine={false} axisLine={false} />
                      <YAxis type="category" dataKey="name" width={110} stroke="hsl(var(--muted-foreground))" fontSize={11} tickLine={false} axisLine={false} />
                      <Tooltip contentStyle={tooltipStyle} formatter={(val) => [val, "Score"]} />
                      <Bar dataKey="engagement" fill="#22C55E" radius={[0, 2, 2, 0]} />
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
                      {allCompared.map((a, i) => (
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
            <CardHeader className="pb-2"><CardTitle className="text-base font-bold">Detailed Comparison</CardTitle></CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="text-left py-3 px-2 text-xs font-bold uppercase tracking-[0.15em] text-muted-foreground">Newsletter</th>
                      <th className="text-right py-3 px-2 text-xs font-bold uppercase tracking-[0.15em] text-muted-foreground">Subscribers</th>
                      <th className="text-right py-3 px-2 text-xs font-bold uppercase tracking-[0.15em] text-muted-foreground">Paid</th>
                      <th className="text-right py-3 px-2 text-xs font-bold uppercase tracking-[0.15em] text-muted-foreground">Open Rate</th>
                      <th className="text-right py-3 px-2 text-xs font-bold uppercase tracking-[0.15em] text-muted-foreground">Growth</th>
                      <th className="text-right py-3 px-2 text-xs font-bold uppercase tracking-[0.15em] text-muted-foreground">Engagement</th>
                      <th className="text-right py-3 px-2 text-xs font-bold uppercase tracking-[0.15em] text-muted-foreground">Revenue</th>
                    </tr>
                  </thead>
                  <tbody>
                    {allCompared.map((a) => (
                      <tr key={a.id} className="border-b border-border table-row-hover" data-testid={`comp-row-${a.id}`}>
                        <td className="py-3 px-2 font-medium">
                          <div className="flex items-center gap-2">
                            {a.name}
                            {a.id === selectedId && <Badge className="rounded-sm text-xs bg-[#FF6719] text-white">You</Badge>}
                          </div>
                        </td>
                        <td className="text-right py-3 px-2">{formatCount(a.subscriber_count)}</td>
                        <td className="text-right py-3 px-2">{formatCount(a.paid_subscribers)}</td>
                        <td className="text-right py-3 px-2">{a.avg_open_rate}%</td>
                        <td className="text-right py-3 px-2 text-green-500">+{a.growth_rate}%</td>
                        <td className="text-right py-3 px-2">{a.engagement_score}</td>
                        <td className="text-right py-3 px-2">${formatCount(a.monthly_revenue_estimate)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
