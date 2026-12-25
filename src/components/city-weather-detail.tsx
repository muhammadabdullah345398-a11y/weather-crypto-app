"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Cloud, CloudDrizzle, CloudFog, CloudRain, CloudSnow, Droplets, MapPin, Moon, Sun, Sunrise, Sunset, Thermometer, Wind } from "lucide-react";
import { WorkspaceSidebar } from "@/components/workspace-sidebar";
import type { WeatherPlace } from "@/lib/weather-links";

type WeatherData = {
  timezone: string;
  timezone_abbreviation: string;
  current: {
    time: string;
    temperature_2m: number;
    apparent_temperature: number;
    relative_humidity_2m: number;
    precipitation: number;
    weather_code: number;
    wind_speed_10m: number;
    is_day: number;
  };
  hourly?: {
    time: string[];
    temperature_2m: number[];
    apparent_temperature: number[];
    relative_humidity_2m: number[];
    precipitation_probability: number[];
    precipitation: number[];
    weather_code: number[];
    wind_speed_10m: number[];
  };
  daily: {
    time: string[];
    sunrise: string[];
    sunset: string[];
    uv_index_max: number[];
    weather_code: number[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    precipitation_probability_max: number[];
    wind_speed_10m_max: number[];
  };
};

const weatherText: Record<number, string> = {
  0: "Clear sky", 1: "Mostly clear", 2: "Partly cloudy", 3: "Overcast",
  45: "Foggy", 48: "Rime fog", 51: "Light drizzle", 53: "Drizzle", 55: "Heavy drizzle",
  61: "Light rain", 63: "Rain", 65: "Heavy rain", 71: "Light snow", 73: "Snow",
  75: "Heavy snow", 80: "Rain showers", 81: "Showers", 82: "Heavy showers",
  95: "Thunderstorm", 96: "Thunderstorm with hail", 99: "Severe thunderstorm",
};

function WeatherGlyph({ code, size = 20, night = false }: { code: number; size?: number; night?: boolean }) {
  if (code === 0) return night ? <Moon size={size}/> : <Sun size={size}/>;
  if ([1, 2, 3].includes(code)) return <Cloud size={size}/>;
  if ([45, 48].includes(code)) return <CloudFog size={size}/>;
  if ([51, 53, 55].includes(code)) return <CloudDrizzle size={size}/>;
  if ([61, 63, 65, 80, 81, 82, 95, 96, 99].includes(code)) return <CloudRain size={size}/>;
  if ([71, 73, 75].includes(code)) return <CloudSnow size={size}/>;
  return <Cloud size={size}/>;
}

function clockLabel(value?: string) {
  if (!value) return "—";
  const localTime = /T(\d{2}):(\d{2})/.exec(value);
  if (localTime) {
    const hour = Number(localTime[1]);
    const minute = localTime[2];
    return `${hour % 12 || 12}:${minute} ${hour >= 12 ? "PM" : "AM"}`;
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en", { hour: "numeric", minute: "2-digit", timeZone: "UTC" }).format(date);
}

function dayLabel(value: string, index: number) {
  if (index === 0) return "Today";
  if (index === 1) return "Tomorrow";
  return new Intl.DateTimeFormat("en", { weekday: "long", timeZone: "UTC" }).format(new Date(`${value}T12:00:00Z`));
}

function dateLabel(value: string) {
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(`${value}T12:00:00Z`));
}

export function CityWeatherDetail({ place }: { place: WeatherPlace }) {
  const weather = useQuery({
    queryKey: ["weather-detail", place.latitude, place.longitude],
    queryFn: async () => {
      const params = new URLSearchParams({ lat: String(place.latitude), lon: String(place.longitude), days: "14", hourly: "true" });
      const response = await fetch(`/api/weather?${params}`, { cache: "no-store" });
      if (!response.ok) throw new Error("Weather forecast is temporarily unavailable.");
      return response.json() as Promise<WeatherData>;
    },
    staleTime: 30_000,
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
  });

  const data = weather.data;
  const current = data?.current;
  const daily = data?.daily;
  const hourly = data?.hourly;
  const hourlyStart = hourly?.time.findIndex((time) => time >= (current?.time ?? "")) ?? -1;
  const nextHours = hourly && hourlyStart >= 0 ? hourly.time.slice(hourlyStart, hourlyStart + 24).map((time, offset) => ({
    time,
    temperature: hourly.temperature_2m[hourlyStart + offset],
    apparent: hourly.apparent_temperature[hourlyStart + offset],
    humidity: hourly.relative_humidity_2m[hourlyStart + offset],
    rain: hourly.precipitation_probability[hourlyStart + offset],
    code: hourly.weather_code[hourlyStart + offset],
    wind: hourly.wind_speed_10m[hourlyStart + offset],
  })) : [];
  const currentDate = current?.time?.split("T")[0];
  const todayIndex = daily?.time.findIndex((date) => date === currentDate) ?? -1;
  const today = todayIndex >= 0 ? todayIndex : 0;

  return <div className="app-shell">
    <WorkspaceSidebar active="weather"/>
    <main className="main-content city-weather-main">
      <header className="topbar">
        <Link href="/weather" className="city-weather-back"><ArrowLeft size={14}/> All cities</Link>
        <div className="live-status"><i/> WEATHER FORECAST <span className="top-divider"/> OPEN-METEO</div>
        <Link className="top-account" href="/">Overview</Link>
      </header>
      <nav className="mobile-workspace-nav"><Link href="/">Overview</Link><Link className="active" href="/weather">Weather</Link><Link href="/markets">Markets</Link></nav>

      <section className="city-detail-heading">
        <div><div className="eyebrow">CITY FORECAST</div><h1>{place.name}</h1><p><MapPin size={13}/>{[place.admin1, place.country].filter(Boolean).join(", ") || "Worldwide location"} <span>·</span> {data?.timezone || "Local time"}</p></div>
        <Link className="city-detail-back-button" href="/weather"><ArrowLeft size={14}/> Browse cities</Link>
      </section>

      {weather.isLoading ? <section className="city-detail-loading card" aria-live="polite">Loading the latest forecast for {place.name}…</section> : weather.error || !data || !current || !daily ? <section className="city-detail-loading card" role="alert"><b>Forecast unavailable</b><span>{weather.error instanceof Error ? weather.error.message : "Please try again in a moment."}</span><button className="outline-button" onClick={() => void weather.refetch()}>Try again</button></section> : <>
        <section className="city-now-card card">
          <div className="city-now-main">
            <div className="city-now-condition"><div className="city-now-glyph"><WeatherGlyph code={current.weather_code} size={31} night={current.is_day === 0}/></div><div><div className="eyebrow">RIGHT NOW · {clockLabel(current.time)}</div><h2>{weatherText[current.weather_code] ?? "Current conditions"}</h2><span>Feels like {Math.round(current.apparent_temperature)}°</span></div></div>
            <div className="city-now-temperature">{Math.round(current.temperature_2m)}<span>°</span></div>
          </div>
          <div className="city-now-summary">Today in {place.name}: <b>{weatherText[daily.weather_code[today]] ?? "Variable conditions"}</b>, with a high of <b>{Math.round(daily.temperature_2m_max[today])}°</b> and a low of <b>{Math.round(daily.temperature_2m_min[today])}°</b>.</div>
          <div className="city-detail-metrics">
            <div><Droplets/><span>Humidity</span><b>{current.relative_humidity_2m}%</b></div>
            <div><Wind/><span>Wind</span><b>{Math.round(current.wind_speed_10m)} km/h</b></div>
            <div><Thermometer/><span>Feels like</span><b>{Math.round(current.apparent_temperature)}°C</b></div>
            <div><CloudRain/><span>Rain today</span><b>{daily.precipitation_probability_max[today]}%</b></div>
            <div><Sunrise/><span>Sunrise</span><b>{clockLabel(daily.sunrise[today])}</b></div>
            <div><Sunset/><span>Sunset</span><b>{clockLabel(daily.sunset[today])}</b></div>
          </div>
          <div className="city-detail-provider">Forecast model time · {clockLabel(current.time)} {data.timezone_abbreviation} <span>·</span> UV max today {Number(daily.uv_index_max[today] ?? 0).toFixed(1)}</div>
        </section>

        <section className="city-detail-section">
          <div className="section-heading"><div><div className="eyebrow">HOUR BY HOUR</div><h2>Next 24 hours</h2></div><span className="subtle-tag">{data.timezone_abbreviation} local time</span></div>
          <div className="hourly-forecast card" aria-label="Hourly forecast for the next 24 hours">
            {nextHours.map((hour, index) => <article className={`hourly-item ${index === 0 ? "current" : ""}`} key={hour.time}>
              <span className="hourly-time">{index === 0 ? "Now" : clockLabel(hour.time)}</span>
              <span className="hourly-icon"><WeatherGlyph code={hour.code} size={19}/></span>
              <b className="hourly-temp">{Math.round(hour.temperature)}°</b>
              <span className="hourly-rain"><Droplets size={11}/>{hour.rain}%</span>
              <span className="hourly-extra">Feels {Math.round(hour.apparent)}°</span>
            </article>)}
          </div>
        </section>

        <section className="city-detail-section city-14day-section">
          <div className="section-heading"><div><div className="eyebrow">LONG RANGE</div><h2>14-day forecast</h2></div><span className="subtle-tag">High · low · rain · wind</span></div>
          <div className="daily-forecast card" aria-label="14 day weather forecast">
            {daily.time.slice(0, 14).map((date, index) => <article className={`daily-forecast-row ${index === today ? "today" : ""}`} key={date}>
              <div className="daily-day"><b>{dayLabel(date, index)}</b><span>{dateLabel(date)}</span></div>
              <div className="daily-condition"><span><WeatherGlyph code={daily.weather_code[index]} size={20}/></span><b>{weatherText[daily.weather_code[index]] ?? "Variable conditions"}</b></div>
              <div className="daily-rain"><Droplets size={13}/><span>{daily.precipitation_probability_max[index]}%</span></div>
              <div className="daily-wind"><Wind size={13}/><span>{Math.round(daily.wind_speed_10m_max[index])} km/h</span></div>
              <div className="daily-range"><b>{Math.round(daily.temperature_2m_max[index])}°</b><i/><span>{Math.round(daily.temperature_2m_min[index])}°</span></div>
            </article>)}
          </div>
          <p className="city-forecast-note">Forecasts are estimates from weather models and can change as new model runs become available.</p>
        </section>
      </>}

      <footer className="page-footer"><span>Weather forecasts by Open-Meteo</span><Link href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo source ↗</Link><Link href="/weather">All cities →</Link></footer>
    </main>
  </div>;
}
