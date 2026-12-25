"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Area, AreaChart, ResponsiveContainer } from "recharts";
import { ArrowDownRight, ArrowUpRight, ChevronLeft, ChevronRight, Plus, Search } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { binanceTickerKey, useBinanceTickers } from "@/lib/use-binance-tickers";
import { TradingChart, type ChartCoin } from "@/components/trading-chart";
import { WorkspaceSidebar } from "@/components/workspace-sidebar";

type Coin = ChartCoin & { market_cap: number; last_updated?: string; sparkline_in_7d?: { price: number[] } };
type UserData = { watchlists: Array<{ id: string; name: string; coins?: Array<{ coinId: string; symbol: string }> }> };

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { ...init, headers: { "Content-Type": "application/json", ...init?.headers } });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.error ?? "Request failed");
  }
  return response.json();
}

const money = (value: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: value < 1 ? 4 : 2 }).format(value);
const PAGE_SIZE = 100;

export function MarketsPage() {
  const session = authClient.useSession();
  const [notice, setNotice] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [activeSearch, setActiveSearch] = useState("");
  const [marketPage, setMarketPage] = useState(1);
  const [selectedCoinId, setSelectedCoinId] = useState("");
  const market = useQuery({
    queryKey: ["markets", marketPage, activeSearch],
    queryFn: () => request<Coin[]>(`/api/markets?page=${marketPage}&perPage=${PAGE_SIZE}${activeSearch ? `&query=${encodeURIComponent(activeSearch)}` : ""}`),
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
  });
  const me = useQuery({ queryKey: ["me"], queryFn: () => request<UserData>("/api/me"), enabled: !!session.data?.user });
  const savedCoinIds = [...new Set(me.data?.watchlists.flatMap((watchlist) => watchlist.coins?.map((coin) => coin.coinId) ?? []) ?? [])].slice(0, 100);
  const savedMarket = useQuery({
    queryKey: ["saved-markets", savedCoinIds.join(",")],
    queryFn: () => request<Coin[]>(`/api/markets?ids=${encodeURIComponent(savedCoinIds.join(","))}`),
    enabled: savedCoinIds.length > 0,
    staleTime: 60_000,
  });
  const coinCatalog = Array.from(new Map<string, Coin>([...(market.data ?? []), ...(savedMarket.data ?? [])].map((coin): [string, Coin] => [coin.id, coin])).values());
  const live = useBinanceTickers(coinCatalog);
  const withLiveQuote = (coin: Coin): Coin => {
    const quote = live.quotes[binanceTickerKey(coin.symbol)];
    return quote ? {
      ...coin,
      current_price: quote.price,
      price_change_percentage_24h: quote.changePercentage24h,
      last_updated: new Date(quote.updatedAt).toISOString(),
      sparkline_in_7d: coin.sparkline_in_7d ? { ...coin.sparkline_in_7d, price: [...coin.sparkline_in_7d.price.slice(0, -1), quote.price] } : coin.sparkline_in_7d,
    } : coin;
  };
  const isLiveCoin = (coin: Coin) => Boolean(live.quotes[binanceTickerKey(coin.symbol)]);
  const displayedMarket: Coin[] = (market.data ?? []).map(withLiveQuote).filter(isLiveCoin);
  const chartCoins: Coin[] = coinCatalog.map(withLiveQuote).filter(isLiveCoin);
  const liveSavedCoinIds = savedCoinIds.filter((coinId) => chartCoins.some((coin) => coin.id === coinId));
  const hasPageLiveQuote = (market.data ?? []).some(isLiveCoin);
  const selected = chartCoins.find((coin) => coin.id === selectedCoinId) ?? displayedMarket[0];
  const hasNextPage = (market.data?.length ?? 0) === PAGE_SIZE;

  async function addCoin(coin: Coin) {
    if (!session.data?.user) { setNotice("Sign in to save coins to a watchlist."); return; }
    try {
      let watchlistId = me.data?.watchlists[0]?.id;
      if (!watchlistId) watchlistId = (await request<{ id: string }>("/api/me", { method: "POST", body: JSON.stringify({ action: "watchlist-create", name: "My watchlist" }) })).id;
      await request("/api/me", { method: "POST", body: JSON.stringify({ action: "coin-add", watchlistId, coinId: coin.id, symbol: coin.symbol }) });
      await me.refetch();
      setNotice(`${coin.name} added to your watchlist.`);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not save coin.");
    }
  }

  function changePage(page: number) {
    setMarketPage(page);
    setSelectedCoinId("");
  }

  return <div className="app-shell">
    <WorkspaceSidebar active="markets"/>
    <main className="main-content">
      <header className="topbar">
        <Link href="/" className="mobile-brand"><span className="brand-mark">☁</span>atmos<span className="brand-accent">x</span></Link>
        <div className="live-status"><i/> BINANCE SPOT · {live.status === "live" ? "LIVE" : live.status === "reconnecting" ? "RECONNECTING" : "CONNECTING"} <span className="top-divider"/> USDT</div>
        <Link className="top-account" href={session.data?.user ? "/account" : "/sign-in"}>{session.data?.user ? "My account" : "Sign in"}</Link>
      </header>
      <nav className="mobile-workspace-nav"><Link href="/">Overview</Link><Link href="/weather">Weather</Link><Link className="active" href="/markets">Markets</Link></nav>

      <section className="workspace-heading">
        <div><div className="eyebrow">DIGITAL ASSETS · LIVE PAIRS</div><h1>Markets</h1><p>Browse coins with a live Binance Spot quote. Snapshot-only coins are hidden from the list and chart watchlist.</p></div>
        <span className="market-badge"><i/> USDT · {live.status === "live" ? "LIVE" : live.status === "reconnecting" ? "RECONNECTING" : "CONNECTING"}</span>
      </section>

      <section className="market-browser-tools">
        <form className="market-search-form" onSubmit={(event) => { event.preventDefault(); setActiveSearch(searchInput.trim()); setMarketPage(1); setSelectedCoinId(""); }}>
          <label><Search size={15}/><input aria-label="Search all crypto coins" placeholder="Search any coin by name or ticker…" value={searchInput} onChange={(event) => setSearchInput(event.target.value)}/></label>
          <button className="primary-button" type="submit">Search coins</button>
          {activeSearch && <button className="outline-button" type="button" onClick={() => { setActiveSearch(""); setSearchInput(""); setMarketPage(1); }}>Show all</button>}
        </form>
        <p>{activeSearch ? `Live coin search: ${activeSearch}` : "Live Binance Spot pairs, ordered by market cap."} · Quotes and chart candles update from Binance.</p>
      </section>

      {market.isLoading ? <section className="workspace-card">Fetching market data…</section> : market.error ? <section className="workspace-card"><p>Market data is temporarily unavailable.</p><button className="outline-button" onClick={() => void market.refetch()}>Try again</button></section> : <>
        {selected && <TradingChart coins={chartCoins} selected={selected} favoriteIds={liveSavedCoinIds} onSelect={(coin) => setSelectedCoinId(coin.id)}/>}
        {displayedMarket.length === 0 && <section className="workspace-card"><p>{market.data?.length === 0 ? "No matching coins were found." : live.status !== "live" || !hasPageLiveQuote ? "Waiting for Binance live prices…" : "No live Binance Spot pairs matched this search."}</p>{market.data?.length !== 0 && <button className="outline-button" onClick={() => void market.refetch()}>Refresh market</button>}</section>}
        {displayedMarket.length > 0 && <section className="market-card card market-catalog-card">
          <div className="card-top"><div><div className="eyebrow">TOP BY MARKET CAP</div><h2>Live market pairs</h2></div><div className="market-source">Binance live quotes <i/></div></div>
          <div className="market-table-wrap"><table className="market-table"><thead><tr><th>ASSET</th><th>PRICE</th><th>24H</th><th className="spark-head">7D TREND</th><th/></tr></thead><tbody>
            {displayedMarket.map((coin) => <tr key={coin.id}>
              <td><button type="button" className={`asset-select ${selected?.id === coin.id ? "selected" : ""}`} aria-pressed={selected?.id === coin.id} onClick={() => setSelectedCoinId(coin.id)}><span className="asset-image" style={{ backgroundImage: `url(${coin.image})` }}/><span><b>{coin.name}</b><small>{coin.symbol.toUpperCase()} · LIVE</small></span></button></td>
              <td className="price-cell">{money(coin.current_price)}</td>
              <td className={coin.price_change_percentage_24h >= 0 ? "positive" : "negative"}>{coin.price_change_percentage_24h >= 0 ? <ArrowUpRight size={12}/> : <ArrowDownRight size={12}/>} {Math.abs(coin.price_change_percentage_24h ?? 0).toFixed(2)}%</td>
              <td className="spark-cell"><MiniTrend values={coin.sparkline_in_7d?.price ?? []} positive={coin.price_change_percentage_24h >= 0}/></td>
              <td><button className="star-button" title={`Add ${coin.name} to watchlist`} aria-label={`Add ${coin.name} to watchlist`} onClick={() => void addCoin(coin)}><Plus size={15}/></button></td>
            </tr>)}
          </tbody></table></div>
        </section>}
        <section className="market-pagination"><span>{activeSearch ? `Results for “${activeSearch}”` : "All active listed coins"} · Page {marketPage}</span><div><button className="outline-button" disabled={marketPage <= 1} onClick={() => changePage(Math.max(1, marketPage - 1))}><ChevronLeft size={14}/> Previous</button><button className="outline-button" disabled={!hasNextPage} onClick={() => changePage(marketPage + 1)}>Next <ChevronRight size={14}/></button></div></section>
      </>}

      {notice && <p className="workspace-notice" role="status">{notice}</p>}
      <footer className="page-footer"><span>AtmosX <b>·</b> Clear skies for your decisions.</span><span>Live pairs and candles by Binance Spot</span><Link href="/weather">Explore world weather →</Link></footer>
    </main>
  </div>;
}

function MiniTrend({ values, positive }: { values: number[]; positive: boolean }) {
  const data = values.slice(-24).map((value, index) => ({ index, value }));
  const id = positive ? "market-up" : "market-down";
  return <div className="mini-trend"><ResponsiveContainer width="100%" height="100%"><AreaChart data={data}><defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={positive ? "#6bd5bd" : "#ee887f"} stopOpacity={.25}/><stop offset="100%" stopColor={positive ? "#6bd5bd" : "#ee887f"} stopOpacity={0}/></linearGradient></defs><Area type="monotone" dataKey="value" stroke={positive ? "#6bd5bd" : "#ee887f"} fill={`url(#${id})`} strokeWidth={1.5} dot={false} isAnimationActive={false}/></AreaChart></ResponsiveContainer></div>;
}
