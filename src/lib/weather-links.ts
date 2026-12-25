export type WeatherPlace = {
  name: string;
  country?: string;
  admin1?: string;
  latitude: number;
  longitude: number;
};

export function weatherPlaceHref(place: WeatherPlace) {
  const slug = place.name.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "city";
  const query = new URLSearchParams({
    lat: String(place.latitude),
    lon: String(place.longitude),
    name: place.name,
    country: place.country ?? "",
    admin1: place.admin1 ?? "",
  });
  return `/weather/${slug}?${query.toString()}`;
}
