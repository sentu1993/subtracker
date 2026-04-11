import { useState, useEffect, useCallback } from "react";
import axios from "axios";
import { Link } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { Plus, Trash2, Users, TrendingUp, Mail, Crown, Search } from "lucide-react";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const formatCount = (n) => (n >= 1e6 ? (n / 1e6).toFixed(1) + "M" : n >= 1e3 ? (n / 1e3).toFixed(0) + "K" : String(n));

export default function AccountTracker() {
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState({ name: "", slug: "", author_name: "", description: "", category: "Business & Tech", subscriber_count: 0 });

  const fetchAccounts = useCallback(() => {
    axios.get(`${API}/accounts`).then((r) => { setAccounts(r.data); setLoading(false); }).catch(() => setLoading(false));
  }, []);

  useEffect(() => { fetchAccounts(); }, [fetchAccounts]);

  const handleAdd = async () => {
    if (!form.name || !form.slug) { toast.error("Name and slug are required"); return; }
    try {
      await axios.post(`${API}/accounts`, form);
      toast.success(`${form.name} added`);
      setDialogOpen(false);
      setForm({ name: "", slug: "", author_name: "", description: "", category: "Business & Tech", subscriber_count: 0 });
      fetchAccounts();
    } catch { toast.error("Failed to add account"); }
  };

  const handleDelete = async (id, name) => {
    try {
      await axios.delete(`${API}/accounts/${id}`);
      toast.success(`${name} removed`);
      fetchAccounts();
    } catch { toast.error("Failed to delete"); }
  };

  const categories = [...new Set(accounts.map((a) => a.category))];
  const filtered = accounts.filter((a) => {
    const matchSearch = a.name.toLowerCase().includes(search.toLowerCase()) || a.author_name.toLowerCase().includes(search.toLowerCase());
    const matchCat = catFilter === "all" || a.category === catFilter;
    return matchSearch && matchCat;
  });

  if (loading) return <div className="space-y-6"><div className="h-12 w-48 skeleton-shimmer rounded" /><div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">{[1,2,3,4,5,6].map(i=><div key={i} className="h-48 skeleton-shimmer rounded" />)}</div></div>;

  return (
    <div className="space-y-6" data-testid="accounts-page">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-4xl sm:text-5xl font-black tracking-tighter">Accounts</h1>
          <p className="text-muted-foreground mt-1 text-sm">Manage your tracked Substack newsletters</p>
        </div>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button className="bg-[#FF6719] hover:bg-[#E55B14] text-white rounded-sm" data-testid="add-account-btn">
              <Plus className="h-4 w-4 mr-2" /> Add Account
            </Button>
          </DialogTrigger>
          <DialogContent className="rounded-sm" data-testid="add-account-dialog">
            <DialogHeader>
              <DialogTitle>Add Substack Account</DialogTitle>
              <DialogDescription>Track a new newsletter by entering its details below.</DialogDescription>
            </DialogHeader>
            <div className="space-y-4 mt-2">
              <div><Label>Newsletter Name</Label><Input data-testid="input-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. The Hustle" className="rounded-sm mt-1" /></div>
              <div><Label>Slug</Label><Input data-testid="input-slug" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} placeholder="e.g. thehustle" className="rounded-sm mt-1" /></div>
              <div><Label>Author</Label><Input data-testid="input-author" value={form.author_name} onChange={(e) => setForm({ ...form, author_name: e.target.value })} placeholder="Author name" className="rounded-sm mt-1" /></div>
              <div><Label>Category</Label>
                <Select value={form.category} onValueChange={(v) => setForm({ ...form, category: v })}>
                  <SelectTrigger className="rounded-sm mt-1" data-testid="select-category"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Business & Tech">Business & Tech</SelectItem>
                    <SelectItem value="Product & Growth">Product & Growth</SelectItem>
                    <SelectItem value="Tech Strategy">Tech Strategy</SelectItem>
                    <SelectItem value="Crypto & Finance">Crypto & Finance</SelectItem>
                    <SelectItem value="Business & Leadership">Business & Leadership</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div><Label>Subscriber Count</Label><Input data-testid="input-subs" type="number" value={form.subscriber_count} onChange={(e) => setForm({ ...form, subscriber_count: parseInt(e.target.value) || 0 })} className="rounded-sm mt-1" /></div>
              <Button onClick={handleAdd} className="w-full bg-[#FF6719] hover:bg-[#E55B14] text-white rounded-sm" data-testid="submit-account-btn">Add Account</Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input data-testid="search-accounts" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search newsletters..." className="pl-9 rounded-sm" />
        </div>
        <Select value={catFilter} onValueChange={setCatFilter}>
          <SelectTrigger className="w-full sm:w-48 rounded-sm" data-testid="filter-category"><SelectValue placeholder="All Categories" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Categories</SelectItem>
            {categories.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filtered.map((a) => (
          <Card key={a.id} className="border border-border rounded-sm shadow-none hover:border-[#FF6719]/50 transition-colors" data-testid={`account-card-${a.id}`}>
            <CardContent className="p-5">
              <div className="flex items-start justify-between mb-3">
                <Link to={`/accounts/${a.id}`} className="flex items-center gap-3 hover:opacity-80 transition-opacity cursor-pointer">
                  <img src={a.author_avatar} alt={a.author_name} className="h-10 w-10 rounded-full object-cover" />
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm">{a.name}</span>
                      {a.is_primary && <Crown className="h-3.5 w-3.5 text-[#FF6719]" />}
                    </div>
                    <span className="text-xs text-muted-foreground">{a.author_name}</span>
                  </div>
                </Link>
                <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-destructive" onClick={(e) => { e.preventDefault(); handleDelete(a.id, a.name); }} data-testid={`delete-account-${a.id}`}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
              <p className="text-xs text-muted-foreground mb-3 line-clamp-2">{a.description}</p>
              <div className="grid grid-cols-3 gap-3">
                <div className="text-center">
                  <Users className="h-3.5 w-3.5 mx-auto text-muted-foreground mb-1" />
                  <div className="text-sm font-bold">{formatCount(a.subscriber_count)}</div>
                  <div className="text-xs text-muted-foreground">Subs</div>
                </div>
                <div className="text-center">
                  <Mail className="h-3.5 w-3.5 mx-auto text-muted-foreground mb-1" />
                  <div className="text-sm font-bold">{a.avg_open_rate}%</div>
                  <div className="text-xs text-muted-foreground">Open</div>
                </div>
                <div className="text-center">
                  <TrendingUp className="h-3.5 w-3.5 mx-auto text-muted-foreground mb-1" />
                  <div className="text-sm font-bold">{a.growth_rate}%</div>
                  <div className="text-xs text-muted-foreground">Growth</div>
                </div>
              </div>
              <div className="flex items-center justify-between mt-3 pt-3 border-t border-border">
                <Badge variant="secondary" className="rounded-sm text-xs">{a.category}</Badge>
                <span className="text-xs text-muted-foreground">${formatCount(a.monthly_revenue_estimate)}/mo est.</span>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
      {filtered.length === 0 && <p className="text-center text-muted-foreground py-12" data-testid="no-accounts">No accounts found</p>}
    </div>
  );
}
