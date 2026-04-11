import { useState, useEffect } from "react";
import axios from "axios";
import { useTheme } from "next-themes";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, LineChart, Line } from "recharts";
import { TrendingUp, ArrowUpRight, ArrowDownRight } from "lucide-react";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const formatCount = (n) => (n >= 1e6 ? (n / 1e6).toFixed(1) + "M" : n >= 1e3 ? (n / 1e3).toFixed(0) + "K" : String(n));

const COLORS_DARK = ["#FF6719", "#0055FF", "#FF453A", "#FFFFFF", "#737373", "#A855F7", "#22D3EE", "#F59E0B"];
const COLORS_LIGHT = ["#FF6719", "#002FA7", "#FF3B30", "#0A0A0A", "#A3A3A3", "#7C3AED", "#0891B2", "#D97706"];

export default function GrowthAnalytics() {
  const [accounts, setAccounts] = useState([]);
  const [selected, setSelected] = useState([]);
  const [loading, setLoading] = useState(true);
  const { resolvedTheme } = useTheme();
  const colors = resolvedTheme === "dark" ? COLORS_DARK : COLORS_LIGHT;

  useEffect(() => {
    axios.get(`${API}/accounts`).then((r) => {
      setAccounts(r.data);
      setSelected(r.data.map((a) => a.id));
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  const toggleAccount = (id) => {
    setSelected((prev) => prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]);
  };

  if (loading) return <div className="h-96 skeleton-shimmer rounded" />;

  const selectedAccounts = accounts.filter((a) => selected.includes(a.id));

  const growthChartData = selectedAccounts.length > 0
    ? selectedAccounts[0].growth_data.map((pt, i) => {
        const entry = { date: pt.date };
        selectedAccounts.forEach((a) => { if (a.growth_data[i]) entry[a.name] = a.growth_data[i].subscribers; });
        return entry;
      })
    : [];

  const growthRateData = selectedAccounts.length > 0
    ? selectedAccounts[0].growth_data.slice(1).map((pt, i) => {
        const entry = { date: pt.date };
        selectedAccounts.forEach((a) => {
          if (a.growth_data[i + 1] && a.growth_data[i]) {
            const prev = a.growth_data[i].subscribers;
            const curr = a.growth_data[i + 1].subscribers;
            entry[a.name] = prev > 0 ? parseFloat(((curr - prev) / prev * 100).toFixed(2)) : 0;
          }
        });
        return entry;
      })
    : [];

  const tooltipStyle = { backgroundColor: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: "4px", color: "hsl(var(--foreground))" };

  return (
    <div className="space-y-6" data-testid="analytics-page">
      <div>
        <h1 className="text-4xl sm:text-5xl font-black tracking-tighter">Growth Analytics</h1>
        <p className="text-muted-foreground mt-1 text-sm">Subscriber growth trends and projections</p>
      </div>

      <Card className="border border-border rounded-sm shadow-none" data-testid="account-filter">
        <CardContent className="p-4">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-muted-foreground mb-3">Select Accounts</p>
          <div className="flex flex-wrap gap-3">
            {accounts.map((a, i) => (
              <label key={a.id} className="flex items-center gap-2 cursor-pointer" data-testid={`toggle-account-${a.id}`}>
                <Checkbox checked={selected.includes(a.id)} onCheckedChange={() => toggleAccount(a.id)} className="rounded-sm" />
                <span className="text-sm" style={{ color: colors[i % colors.length] }}>{a.name}</span>
              </label>
            ))}
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {selectedAccounts.slice(0, 4).map((a, i) => {
          const lastTwo = a.growth_data.slice(-2);
          const trend = lastTwo.length === 2 ? ((lastTwo[1].subscribers - lastTwo[0].subscribers) / lastTwo[0].subscribers * 100).toFixed(1) : 0;
          const isUp = parseFloat(trend) >= 0;
          return (
            <Card key={a.id} className="border border-border rounded-sm shadow-none" data-testid={`growth-stat-${a.id}`}>
              <CardContent className="p-4">
                <div className="flex items-center gap-2 mb-1">
                  <div className="h-2 w-2 rounded-full" style={{ backgroundColor: colors[i % colors.length] }} />
                  <span className="text-xs font-bold uppercase tracking-[0.15em] text-muted-foreground truncate">{a.name}</span>
                </div>
                <div className="text-2xl font-bold">{formatCount(a.subscriber_count)}</div>
                <div className={`text-xs flex items-center gap-0.5 mt-1 ${isUp ? "text-green-500" : "text-red-500"}`}>
                  {isUp ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
                  {trend}% last month
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Card className="border border-border rounded-sm shadow-none" data-testid="growth-area-chart">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-bold flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-[#FF6719]" /> Subscriber Growth
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={growthChartData}>
                <XAxis dataKey="date" stroke="hsl(var(--muted-foreground))" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} tickFormatter={formatCount} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={tooltipStyle} labelStyle={{ color: "hsl(var(--foreground))" }} formatter={(val) => [formatCount(val), ""]} />
                {selectedAccounts.map((a, i) => (
                  <Area key={a.id} type="monotone" dataKey={a.name} stroke={colors[i % colors.length]} fill={colors[i % colors.length]} fillOpacity={0.08} strokeWidth={2} />
                ))}
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <Card className="border border-border rounded-sm shadow-none" data-testid="growth-rate-chart">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-bold">Month-over-Month Growth Rate %</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={growthRateData}>
                <XAxis dataKey="date" stroke="hsl(var(--muted-foreground))" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} tickLine={false} axisLine={false} unit="%" />
                <Tooltip contentStyle={tooltipStyle} formatter={(val) => [`${val}%`, ""]} />
                {selectedAccounts.map((a, i) => (
                  <Line key={a.id} type="monotone" dataKey={a.name} stroke={colors[i % colors.length]} strokeWidth={2} dot={false} />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <Card className="border border-border rounded-sm shadow-none" data-testid="growth-summary-table">
        <CardHeader className="pb-2"><CardTitle className="text-base font-bold">Growth Summary</CardTitle></CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left py-3 px-2 text-xs font-bold uppercase tracking-[0.15em] text-muted-foreground">Newsletter</th>
                  <th className="text-right py-3 px-2 text-xs font-bold uppercase tracking-[0.15em] text-muted-foreground">Current</th>
                  <th className="text-right py-3 px-2 text-xs font-bold uppercase tracking-[0.15em] text-muted-foreground">Growth/mo</th>
                  <th className="text-right py-3 px-2 text-xs font-bold uppercase tracking-[0.15em] text-muted-foreground">Est. in 6mo</th>
                  <th className="text-right py-3 px-2 text-xs font-bold uppercase tracking-[0.15em] text-muted-foreground">Category</th>
                </tr>
              </thead>
              <tbody>
                {selectedAccounts.map((a) => {
                  const est6mo = Math.round(a.subscriber_count * Math.pow(1 + a.growth_rate / 100, 6));
                  return (
                    <tr key={a.id} className="border-b border-border table-row-hover">
                      <td className="py-3 px-2 font-medium">{a.name}</td>
                      <td className="text-right py-3 px-2">{formatCount(a.subscriber_count)}</td>
                      <td className="text-right py-3 px-2 text-green-500">+{a.growth_rate}%</td>
                      <td className="text-right py-3 px-2">{formatCount(est6mo)}</td>
                      <td className="text-right py-3 px-2"><Badge variant="secondary" className="rounded-sm text-xs">{a.category}</Badge></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
