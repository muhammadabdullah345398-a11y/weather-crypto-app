"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, Cloud, CloudRain, Droplets, MapPin, Search, Sun, Wind } from "lucide-react";
import { WorkspaceSidebar } from "@/components/workspace-sidebar";
import { weatherPlaceHref } from "@/lib/weather-links";

type City = {
  name: string;
  country: string;
  admin1?: string;
  latitude: number;
  longitude: number;
};

type WeatherData = {
  timezone_abbreviation?: string;
  current: {
    time: string;
    temperature_2m: number;
    apparent_temperature: number;
    relative_humidity_2m: number;
    wind_speed_10m: number;
    weather_code: number;
  };
  daily: {
    temperature_2m_max: number[];
    temperature_2m_min: number[];
  };
};

type GeocodingResponse = { results?: City[] };

const WORLD_CITIES: City[] = [
  { name: "Lahore", country: "Pakistan", latitude: 31.5204, longitude: 74.3587 },
  { name: "London", country: "United Kingdom", latitude: 51.5072, longitude: -0.1276 },
  { name: "New York", country: "United States", latitude: 40.7128, longitude: -74.006 },
  { name: "São Paulo", country: "Brazil", latitude: -23.5505, longitude: -46.6333 },
  { name: "Cairo", country: "Egypt", latitude: 30.0444, longitude: 31.2357 },
  { name: "Dubai", country: "United Arab Emirates", latitude: 25.2048, longitude: 55.2708 },
  { name: "Singapore", country: "Singapore", latitude: 1.3521, longitude: 103.8198 },
  { name: "Tokyo", country: "Japan", latitude: 35.6762, longitude: 139.6503 },
  { name: "Sydney", country: "Australia", latitude: -33.8688, longitude: 151.2093 },
];

const weatherText: Record<number, string> = {
  0: "Clear sky", 1: "Mostly clear", 2: "Partly cloudy", 3: "Overcast",
  45: "Foggy", 48: "Rime fog", 51: "Light drizzle", 53: "Drizzle", 55: "Heavy drizzle",
  61: "Light rain", 63: "Rain", 65: "Heavy rain", 71: "Light snow", 73: "Snow",
  75: "Heavy snow", 80: "Rain showers", 81: "Showers", 82: "Heavy showers",
  95: "Thunderstorm", 96: "Thunderstorm with hail", 99: "Severe thunderstorm",
};

async function requestWeather(city: City): Promise<WeatherData> {
  const response = await fetch(`/api/weather?lat=${city.latitude}&lon=${city.longitude}`, { cache: "no-store" });
  if (!response.ok) throw new Error("Weather data is temporarily unavailable.");
  return response.json();
}

export function WorldWeatherPage() {
  const [searchText, setSearchText] = useState("");
  const [results, setResults] = useState<City[]>([]);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState("");

  async function searchCities(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const term = searchText.trim();
    if (term.length < 2) return;
    setSearching(true);
    setError("");
    setResults([]);
    try {
      const response = await fetch(`/api/places?query=${encodeURIComponent(term)}`);
      if (!response.ok) throw new Error("City search is temporarily unavailable.");
      const data = await response.json() as GeocodingResponse;
      const cities = (data.results ?? []).map((city) => ({
        name: city.name,
        country: city.country,
        admin1: city.admin1,
        latitude: city.latitude,
        longitude: city.longitude,
      }));
      setResults(cities);
      if (!cities.length) setError("No places found. Try another city or region name.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "City search is unavailable.");
    } finally {
      setSearching(false);
    }
  }

  return <div className="app-shell">
    <WorkspaceSidebar active="weather" />
    <main className="main-content">
      <header className="topbar">
        <Link href="/" className="mobile-brand"><span className="brand-mark"><Cloud size={16}/></span>atmos<span className="brand-accent">x</span></Link>
        <div className="live-status"><i/> WORLD WEATHER <span className="top-divider"/> OPEN-METEO</div>
        <Link className="top-account" href="/markets">Crypto markets <ArrowUpRight size={14}/></Link>
      </header>
      <nav className="mobile-workspace-nav"><Link href="/">Overview</Link><Link className="active" href="/weather">Weather</Link><Link href="/markets">Markets</Link></nav>

      <section className="workspace-heading">
        <div><div className="eyebrow">GLOBAL FORECAST</div><h1>Weather around the world</h1><p>Search a city anywhere, or compare current conditions across world regions.</p></div>
        <span className="subtle-tag">Worldwide city search</span>
      </section>

      <form className="world-weather-search" onSubmit={(event) => void searchCities(event)}>
        <Search size={16}/>
        <input aria-label="Search worldwide cities" minLength={2} placeholder="Search any city or region…" value={searchText} onChange={(event) => setSearchText(event.target.value)} />
        <button className="primary-button" disabled={searching || searchText.trim().length < 2}>{searching ? "Searching…" : "Search"}</button>
      </form>
      {error && <p className="workspace-notice" role="status">{error}</p>}
      {results.length > 0 && <section className="city-search-results" aria-label="City search results">
        <div className="eyebrow">CHOOSE A MATCH</div>
        <div>{results.map((city) => <Link key={`${city.name}:${city.latitude}:${city.longitude}`} href={weatherPlaceHref(city)}>
          <MapPin size={14}/><span><b>{city.name}</b><small>{[city.admin1, city.country].filter(Boolean).join(", ")}</small></span><ArrowUpRight size={13}/>
        </Link>)}</div>
      </section>}

      <section className="world-weather-section">
        <div className="section-heading"><div><div className="eyebrow">LATEST CONDITIONS</div><h2>Across the world</h2></div><span className="subtle-tag">Auto-refresh · every minute</span></div>
        <div className="world-weather-grid">{WORLD_CITIES.map((city) => <CityWeatherCard key={city.name} city={city}/>)}</div>
      </section>

      <footer className="page-footer"><span>Weather forecasts by Open-Meteo</span><Link href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo source ↗</Link><Link href="/markets">Explore global crypto →</Link></footer>
    </main>
  </div>;
}

function CityWeatherCard({ city }: { city: City }) {
  const weather = useQuery({
    queryKey: ["weather", city.latitude, city.longitude],
    queryFn: () => requestWeather(city),
    staleTime: 30_000,
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
  });
  const current = weather.data?.current;
  const daily = weather.data?.daily;
  const code = current?.weather_code ?? -1;

  return <article className="world-city-card card">
    <div className="card-top"><Link className="city-name" href={weatherPlaceHref(city)}><MapPin size={14}/>{city.name}<span>{[city.admin1, city.country].filter(Boolean).join(", ")}</span></Link><Sun size={17} className="world-city-sun"/></div>
    {weather.isLoading ? <div className="weather-loading">Loading latest conditions…</div> : weather.error ? <div className="weather-loading">Weather is temporarily unavailable.</div> : <>
      <div className="world-city-current"><div className="temperature">{Math.round(current?.temperature_2m ?? 0)}<span>°</span></div><div><b>{weatherText[code] ?? "Current conditions"}</b><small>Feels like {Math.round(current?.apparent_temperature ?? 0)}°C</small></div></div>
      <div className="world-city-updated"><i/> Latest provider data · {current?.time.replace("T", " ")} {weather.data?.timezone_abbreviation}</div>
      <div className="world-city-range"><span>Today</span><b>{Math.round(daily?.temperature_2m_max?.[0] ?? 0)}°</b><i/><span>{Math.round(daily?.temperature_2m_min?.[0] ?? 0)}°</span></div>
      <div className="world-city-stats"><span><Droplets size={13}/> {current?.relative_humidity_2m ?? "—"}%</span><span><Wind size={13}/> {Math.round(current?.wind_speed_10m ?? 0)} km/h</span><span>{code >= 51 && code < 70 ? <CloudRain size={13}/> : <Cloud size={13}/>} {code >= 51 && code < 70 ? "Rain" : "Sky"}</span></div>
    </>}
  </article>;
}
