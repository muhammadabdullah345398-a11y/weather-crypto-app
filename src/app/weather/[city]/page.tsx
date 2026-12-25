import { notFound } from "next/navigation";
import { CityWeatherDetail } from "@/components/city-weather-detail";

type Props = {
  params: Promise<{ city: string }>;
  searchParams: Promise<{ lat?: string | string[]; lon?: string | string[]; name?: string | string[]; country?: string | string[]; admin1?: string | string[] }>;
};

export default async function CityWeatherPage({ params, searchParams }: Props) {
  const [{ city }, query] = await Promise.all([params, searchParams]);
  const first = (value: string | string[] | undefined) => Array.isArray(value) ? value[0] : value;
  const latitude = Number(first(query.lat));
  const longitude = Number(first(query.lon));
  const name = first(query.name)?.trim() || city.replaceAll("-", " ");
  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90 || !Number.isFinite(longitude) || longitude < -180 || longitude > 180) notFound();

  return <CityWeatherDetail place={{ name, country: first(query.country) || "", admin1: first(query.admin1) || "", latitude, longitude }} />;
}
