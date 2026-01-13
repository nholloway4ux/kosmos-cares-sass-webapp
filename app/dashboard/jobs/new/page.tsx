"use client";
import { useState, useCallback, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

type AmenityObject = {
  name?: string;
  description?: string;
  image?: string;
  title?: string;
  label?: string;
};

type Amenity = string | (AmenityObject & Record<string, unknown>);

interface LocationAmenities {
  outdoor?: Amenity[];
  shopping?: Amenity[];
  foodDrink?: Amenity[];
  home?: Amenity[];
  education?: Amenity[];
}

function amenityLabel(item: Amenity): string {
  if (typeof item === "string") return item;
  if (!item) return "";
  if (typeof item === "object") {
    return ((item.name as string) ||
      (item.title as string) ||
      (item.label as string) ||
      (item.description as string) ||
      (item.image ? "Image" : "")) as string;
  }
  return String(item);
}

export default function NewJob() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingAmenities, setLoadingAmenities] = useState(false);

  // Basic Info
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [locationInput, setLocationInput] = useState("");
  const [recruiterEmail, setRecruiterEmail] = useState("");
  const [status, setStatus] = useState("DRAFT");

  // Job Details
  const [salary, setSalary] = useState("");
  const [employmentType, setEmploymentType] = useState("Full-time");

  // Job Description Sections
  const [responsibilities, setResponsibilities] = useState("");
  const [qualifications, setQualifications] = useState("");
  const [requirements, setRequirements] = useState("");
  const [niceToHave, setNiceToHave] = useState("");

  // Company Info
  const [aboutCompany, setAboutCompany] = useState("");
  const [companySize, setCompanySize] = useState("");
  const [industry, setIndustry] = useState("");
  const [founded, setFounded] = useState("");
  const [website, setWebsite] = useState("");

  // Location-based amenities (fetched from API)
  const [amenities, setAmenities] = useState<LocationAmenities>({});
  const [amenitiesError, setAmenitiesError] = useState<string | null>(null);

  // --- Things to Do (auto-generated) ---
  type PlaceItem = {
    pageid: number;
    title: string;
    extract?: string;
    thumbnail?: { source: string };
    lat?: number;
    lon?: number;
    distanceKm?: number;
    categories?: string[];
    views?: number;
    sourceCity?: string;
    commuteMinutes?: number;
  };

  type GeoSearchItem = {
    pageid: number;
    title: string;
    lat: number;
    lon: number;
  };

  type OverpassElement = {
    tags?: Record<string, string>;
    lat?: number | string;
    lon?: number | string;
  };

  type WikiPage = {
    pageid?: number;
    title?: string;
    extract?: string;
    thumbnail?: { source?: string };
  };

  const [cityDescription, setCityDescription] = useState<string>("");
  const [places, setPlaces] = useState<PlaceItem[]>([]);
  const [shoppingPlaces, setShoppingPlaces] = useState<PlaceItem[]>([]);
  const [shoppingLoading, setShoppingLoading] = useState(false);
  const [shoppingError, setShoppingError] = useState<string | null>(null);
  const [placesLoading, setPlacesLoading] = useState(false);
  const [placesError, setPlacesError] = useState<string | null>(null);
  // Debug helpers to surface raw API responses when troubleshooting
  type GeoRawType = { display_name?: string }[] | null;
  type GeoListRawType = { query?: { geosearch?: GeoSearchItem[] } } | null;
  type PagesRawType = { query?: { pages?: Record<string, unknown> } } | null;
  type FallbackRawType = { query?: { search?: { title?: string }[] } } | null;

  const [debugGeoRaw, setDebugGeoRaw] = useState<GeoRawType>(null);
  const [debugGeoListRaw, setDebugGeoListRaw] = useState<GeoListRawType>(null);
  const [debugGeoListRawText, setDebugGeoListRawText] = useState<string | null>(
    null
  );
  const [debugPagesRaw, setDebugPagesRaw] = useState<PagesRawType>(null);
  const [debugFallbackRaw, setDebugFallbackRaw] =
    useState<FallbackRawType>(null);
  const [debugNearbyCities, setDebugNearbyCities] = useState<
    { name: string; lat: number; lon: number; distanceKm: number }[] | null
  >(null);
  const [debugNearbyCitiesError, setDebugNearbyCitiesError] = useState<
    string | null
  >(null);
  const [activeTab, setActiveTab] = useState<"outdoor" | "escapes" | "family">(
    "outdoor"
  );
  // selectedPlace for modal details
  const [selectedPlace, setSelectedPlace] = useState<PlaceItem | null>(null);

  function filterPlacesForTab(p: PlaceItem, tab: string) {
    const text = ((p.title || "") + " " + (p.extract || "")).toLowerCase();
    const outdoorKeywords = [
      "trail",
      "park",
      "hike",
      "beach",
      "lake",
      "river",
      "view",
      "nature",
      "waterfall",
    ];
    const escapesKeywords = [
      "island",
      "reserve",
      "national",
      "camp",
      "cabin",
      "trail",
      "beach",
    ];
    const familyKeywords = [
      "zoo",
      "museum",
      "playground",
      "aquarium",
      "family",
      "center",
      "centre",
      "park",
    ];

    if (tab === "outdoor") return outdoorKeywords.some((k) => text.includes(k));
    if (tab === "escapes") return escapesKeywords.some((k) => text.includes(k));
    if (tab === "family") return familyKeywords.some((k) => text.includes(k));
    return true;
  }

  function prefilterPlacesList(list: PlaceItem[], cityQ: string) {
    if (!Array.isArray(list) || list.length === 0) return [];
    const blacklist = [
      "station",
      "bus",
      "airport",
      "rail",
      "junction",
      "terminal",
      "route",
      "highway",
      "road",
      "stop",
      "freight",
      "subway",
      "metro",
      "parking",
    ];
    const cityNorm = (cityQ || "").toLowerCase().split(",")[0].trim();

    const filtered = list.filter((p) => {
      const t = (p.title || "").toLowerCase();
      // drop obvious transit/utility results
      for (const b of blacklist) {
        if (t.includes(b)) return false;
      }
      // drop by category titles if present (e.g., "Railway stations in ...")
      const cats = (p.categories || []).map((c) => String(c).toLowerCase());
      for (const b of blacklist) {
        if (cats.some((c) => c.includes(b))) return false;
      }
      // drop disambiguation and very short generic pages
      if (t.includes("disambiguation")) return false;
      // drop pages that are the city itself (or very similar)
      if (cityNorm && t === cityNorm) return false;
      if (cityNorm && t.startsWith(cityNorm + " ")) return false;
      // prefer pages with thumbnail or extract; otherwise keep if title looks promising
      const hasContent = Boolean(
        p.thumbnail?.source || (p.extract && p.extract.length > 40)
      );
      return hasContent;
    });

    // if filtering removed everything, return the original list to avoid empty UI
    return filtered.length > 0 ? filtered : list;
  }

  function isListOrAggregatePage(p: PlaceItem) {
    const t = (p.title || "").toLowerCase();
    if (!t) return false;
    const listPatterns = [
      "list of",
      "lists of",
      "category:",
      "shopping centres in",
      "shopping malls in",
      "list of shopping",
      "list of shopping centres",
      "list of shopping malls",
      "shopping in ",
    ];
    for (const pat of listPatterns) {
      if (t.includes(pat)) return true;
    }
    // categories suggesting aggregate pages
    const cats = (p.categories || []).map((c) => String(c).toLowerCase());
    if (
      cats.some(
        (c) =>
          c.includes("lists of") ||
          (c.includes("shopping") && c.includes("list"))
      )
    )
      return true;
    return false;
  }

  // Helpers: geocode city (Nominatim) and fetch nearby Wikipedia places
  async function geocodeCity(
    q: string
  ): Promise<{ lat: number; lon: number; display_name?: string } | null> {
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(q)}`
      );
      const json = await res.json();
      setDebugGeoRaw(json);
      if (Array.isArray(json) && json.length > 0) {
        return {
          lat: Number(json[0].lat),
          lon: Number(json[0].lon),
          display_name: json[0].display_name,
        };
      }
    } catch (e) {
      console.error("geocode error", e);
    }
    return null;
  }

  function haversineKm(aLat: number, aLon: number, bLat: number, bLon: number) {
    const toRad = (v: number) => (v * Math.PI) / 180;
    const R = 6371;
    const dLat = toRad(bLat - aLat);
    const dLon = toRad(bLon - aLon);
    const lat1 = toRad(aLat);
    const lat2 = toRad(bLat);
    const sinDLat = Math.sin(dLat / 2);
    const sinDLon = Math.sin(dLon / 2);
    const a =
      sinDLat * sinDLat + sinDLon * sinDLon * Math.cos(lat1) * Math.cos(lat2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }

  // Fetch nearby cities using Overpass (OpenStreetMap) within radius meters.
  // Returns array of { name, lat, lon, distanceKm }
  async function fetchNearbyCities(
    lat: number,
    lon: number,
    radiusMeters: number,
    maxCities = 6
  ): Promise<{ name: string; lat: number; lon: number; distanceKm: number }[]> {
    try {
      const q = `[out:json];node["place"~"city|town|village"](around:${radiusMeters},${lat},${lon});out;`;
      const url = `https://overpass-api.de/api/interpreter?data=${encodeURIComponent(
        q
      )}`;
      const res = await fetch(url);
      const json = await res.json();
      const els = Array.isArray(json?.elements) ? json.elements : [];
      const mapped = els
        .map((el: OverpassElement) => {
          const name = el.tags?.name || el.tags?.["name:en"] || undefined;
          if (!name) return null;
          const d = haversineKm(lat, lon, Number(el.lat), Number(el.lon));
          return {
            name,
            lat: Number(el.lat),
            lon: Number(el.lon),
            distanceKm: d,
          };
        })
        .filter(Boolean) as {
        name: string;
        lat: number;
        lon: number;
        distanceKm: number;
      }[];
      mapped.sort((a, b) => a.distanceKm - b.distanceKm);
      return mapped.slice(0, maxCities);
    } catch (e) {
      console.error("fetchNearbyCities error", e);
      return [];
    }
  }

  // Fetch shopping & lifestyle places within ~60-70km commute (malls, outlets, lifestyle centers)
  async function fetchShoppingPlacesForCity(cityQ: string, maxResults = 12) {
    setShoppingLoading(true);
    setShoppingError(null);
    setShoppingPlaces([]);
    try {
      const geo = await geocodeCity(cityQ);
      if (!geo) {
        setShoppingError("Could not geocode city");
        setShoppingLoading(false);
        return;
      }

      const commuteKm = 65; // center of 60-70km range
      const commuteRadiusMeters = Math.round(commuteKm * 1000);

      const nearbyCities = await fetchNearbyCities(
        geo.lat,
        geo.lon,
        commuteRadiusMeters,
        8
      );

      const aggregate: PlaceItem[] = [];
      const shoppingKeywords = [
        "mall",
        "shopping",
        "outlet",
        "centre",
        "center",
        "plaza",
        "retail",
        "lifestyle",
      ];

      // include primary city as well by searching city center
      const centers = [
        { name: cityQ, lat: geo.lat, lon: geo.lon },
        ...nearbyCities,
      ];

      for (const c of centers) {
        try {
          const gsRadius = 20000; // search larger area around city center
          const gsUrl = `https://en.wikipedia.org/w/api.php?action=query&list=geosearch&gscoord=${c.lat}|${c.lon}&gsradius=${gsRadius}&gslimit=${maxResults}&format=json&origin=*`;
          const gsRes = await fetch(gsUrl);
          const gsJson = await gsRes.json();
          const ncList: GeoSearchItem[] = Array.isArray(
            gsJson?.query?.geosearch
          )
            ? (gsJson.query.geosearch as GeoSearchItem[])
            : [];

          // if geosearch empty, fallback to text search for shopping in that city
          let hits: { title?: string }[] = [];
          if (ncList.length === 0) {
            const searchQ = `${c.name} shopping mall`;
            const searchUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
              searchQ
            )}&srlimit=${maxResults}&format=json&origin=*`;
            const searchRes = await fetch(searchUrl);
            const searchJson = await searchRes.json();
            hits = Array.isArray(searchJson?.query?.search)
              ? searchJson.query.search
              : [];
            if (hits.length === 0) continue;
            const titles = hits.map((h) => h.title || "").join("|");
            const pagesUrl = `https://en.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(
              titles
            )}&prop=extracts|pageimages|categories&cllimit=10&exintro=1&explaintext=1&piprop=thumbnail&pithumbsize=600&format=json&origin=*`;
            const pagesRes = await fetch(pagesUrl);
            const pagesJson = await pagesRes.json();
            const pages = Object.values(pagesJson?.query?.pages || {}).map(
              (pg) => {
                const p = pg as WikiPage & {
                  categories?: { title?: string }[];
                };
                return {
                  pageid: Number(p.pageid || 0),
                  title: p.title || "",
                  extract: p.extract,
                  thumbnail: p.thumbnail
                    ? { source: String(p.thumbnail.source) }
                    : undefined,
                  categories: Array.isArray(
                    (p as WikiPage & { categories?: { title?: string }[] })
                      .categories
                  )
                    ? (
                        p as WikiPage & { categories?: { title?: string }[] }
                      ).categories!.map((c) => String(c.title || ""))
                    : [],
                } as PlaceItem;
              }
            );
            const filtered = pages.filter(
              (pl) =>
                shoppingKeywords.some(
                  (k) =>
                    (pl.title || "").toLowerCase().includes(k) ||
                    (pl.categories || []).some((c) =>
                      c.toLowerCase().includes(k)
                    )
                ) && !isListOrAggregatePage(pl)
            );
            aggregate.push(...filtered);
            continue;
          }

          const pageids = ncList.map((p) => p.pageid).join("|");
          const pagesUrl = `https://en.wikipedia.org/w/api.php?action=query&pageids=${pageids}&prop=extracts|pageimages|categories&cllimit=10&exintro=1&explaintext=1&piprop=thumbnail&pithumbsize=600&format=json&origin=*`;
          const pagesRes = await fetch(pagesUrl);
          const pagesJson = await pagesRes.json();
          const pages = Object.values(pagesJson?.query?.pages || {}).map(
            (pg) => {
              const p = pg as WikiPage & { categories?: { title?: string }[] };
              return {
                pageid: Number(p.pageid || 0),
                title: p.title || "",
                extract: p.extract,
                thumbnail: p.thumbnail
                  ? { source: String(p.thumbnail.source) }
                  : undefined,
                categories: Array.isArray(
                  (p as WikiPage & { categories?: { title?: string }[] })
                    .categories
                )
                  ? (
                      p as WikiPage & { categories?: { title?: string }[] }
                    ).categories!.map((c) => String(c.title || ""))
                  : [],
              } as PlaceItem;
            }
          );

          const merged = ncList
            .map((g) => {
              const found = pages.find((p) => p.pageid === g.pageid);
              if (!found) return null;
              const distanceKm = haversineKm(
                geo.lat,
                geo.lon,
                Number(g.lat),
                Number(g.lon)
              );
              return {
                pageid: g.pageid,
                title: g.title,
                extract: found.extract,
                thumbnail: found.thumbnail,
                lat: g.lat,
                lon: g.lon,
                distanceKm,
                categories: found.categories || [],
              } as PlaceItem;
            })
            .filter(Boolean) as PlaceItem[];

          aggregate.push(
            ...merged.filter(
              (m) =>
                shoppingKeywords.some(
                  (k) =>
                    (m.title || "").toLowerCase().includes(k) ||
                    (m.categories || []).some((c) =>
                      c.toLowerCase().includes(k)
                    )
                ) && !isListOrAggregatePage(m)
            )
          );
        } catch (e) {
          console.error("shopping fetch error for city", c, e);
          continue;
        }
      }

      // annotate views and sort by popularity then distance
      try {
        await annotateViewsForItems(aggregate);
      } catch (e) {
        console.error("annotate shopping views error", e);
      }

      const dedup = new Map<number | string, PlaceItem>();
      for (const p of aggregate) {
        if (isListOrAggregatePage(p)) continue;
        const key = p.pageid || p.title;
        if (!dedup.has(key)) dedup.set(key, p);
      }
      const final = Array.from(dedup.values())
        .sort(
          (a, b) =>
            (b.views || 0) - (a.views || 0) ||
            (a.distanceKm || 0) - (b.distanceKm || 0)
        )
        .slice(0, 20);
      setShoppingPlaces(final);
    } catch (e) {
      console.error("fetchShoppingPlacesForCity error", e);
      setShoppingError(String(e));
    } finally {
      setShoppingLoading(false);
    }
  }

  // Fetch pageviews for a single Wikipedia article title (last 60 days total)
  async function fetchPageviewsForTitle(title: string) {
    try {
      const project = "en.wikipedia.org";
      const access = "all-access";
      const agent = "all-agents";
      const end = new Date();
      const start = new Date();
      start.setDate(end.getDate() - 60);
      const fmt = (d: Date) => d.toISOString().slice(0, 10).replace(/-/g, "");
      const article = title.replace(/ /g, "_");
      const url = `https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/${project}/${access}/${agent}/${encodeURIComponent(article)}/daily/${fmt(start)}/${fmt(end)}`;
      const res = await fetch(url);
      if (!res.ok) return 0;
      const json = await res.json();
      const items = Array.isArray(json?.items) ? json.items : [];
      const total = items.reduce(
        (s: number, it: { views?: number }) => s + (Number(it.views) || 0),
        0
      );
      return total;
    } catch {
      return 0;
    }
  }

  // Annotate a list of PlaceItems with pageview counts (limited concurrency)
  async function annotateViewsForItems(items: PlaceItem[], concurrency = 4) {
    const chunks: PlaceItem[][] = [];
    for (let i = 0; i < items.length; i += concurrency) {
      chunks.push(items.slice(i, i + concurrency));
    }
    for (const chunk of chunks) {
      await Promise.all(
        chunk.map(async (it) => {
          try {
            const v = await fetchPageviewsForTitle(it.title);
            it.views = v;
          } catch {
            it.views = 0;
          }
        })
      );
    }
  }

  async function fetchNearbyPlacesForCity(cityQ: string, maxResults = 12) {
    setPlacesLoading(true);
    setPlacesError(null);
    setPlaces([]);
    try {
      const geo = await geocodeCity(cityQ);
      if (!geo) {
        setPlacesError("Could not geocode city");
        setPlacesLoading(false);
        return;
      }

      // Wikipedia geosearch around the city coords (use allowed max radius 10000m)
      const gsRadius = 10000; // Wikipedia API allows up to 10000
      const gsUrl = `https://en.wikipedia.org/w/api.php?action=query&list=geosearch&gscoord=${geo.lat}|${geo.lon}&gsradius=${gsRadius}&gslimit=${maxResults}&format=json&origin=*`;
      const gsRes = await fetch(gsUrl);
      const gsText = await gsRes.text();
      setDebugGeoListRawText(gsText);
      let gsJson: GeoListRawType = null;
      try {
        gsJson = JSON.parse(gsText) as GeoListRawType;
      } catch (err) {
        console.error("Failed to parse geosearch JSON", err, gsText);
      }
      setDebugGeoListRaw(gsJson);
      const geoListRaw = gsJson?.query?.geosearch;
      const geoList: GeoSearchItem[] = Array.isArray(geoListRaw)
        ? (geoListRaw as GeoSearchItem[])
        : [];

      if (geoList.length === 0) {
        // fallback: perform a text search for attractions / things to do in the city
        try {
          const searchQ = `${cityQ} attractions`;
          const searchUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
            searchQ
          )}&srlimit=${maxResults}&format=json&origin=*`;
          const searchRes = await fetch(searchUrl);
          const searchJson = (await searchRes.json()) as FallbackRawType;
          setDebugFallbackRaw(searchJson);
          const hits: { title?: string }[] = Array.isArray(
            searchJson?.query?.search
          )
            ? (searchJson.query!.search as { title?: string }[])
            : [];
          if (hits.length === 0) {
            setPlaces([]);
            setPlacesLoading(false);
            return;
          }

          const titles = hits.map((h) => h.title || "").join("|");
          const pagesUrl2 = `https://en.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(
            titles
          )}&prop=extracts|pageimages|categories&cllimit=10&exintro=1&explaintext=1&piprop=thumbnail&pithumbsize=600&format=json&origin=*`;
          const pagesRes2 = await fetch(pagesUrl2);
          const pagesJson2 = await pagesRes2.json();
          setDebugPagesRaw(pagesJson2);

          const pages = Object.values(pagesJson2?.query?.pages || {}).map(
            (pg) => {
              const p = pg as WikiPage & { categories?: { title?: string }[] };
              return {
                pageid: Number(p.pageid || 0),
                title: p.title || "",
                extract: p.extract,
                thumbnail: p.thumbnail
                  ? { source: String(p.thumbnail.source) }
                  : undefined,
                categories: Array.isArray(
                  (p as WikiPage & { categories?: { title?: string }[] })
                    .categories
                )
                  ? (
                      p as WikiPage & { categories?: { title?: string }[] }
                    ).categories!.map((c) => String(c.title || ""))
                  : [],
              } as PlaceItem;
            }
          );

          const pre = prefilterPlacesList(pages as PlaceItem[], cityQ);
          setPlaces(pre as PlaceItem[]);
          // leave cityDescription generation below to run as normal
        } catch (e) {
          console.error("fallback search error", e);
          setPlaces([]);
          setPlacesLoading(false);
          return;
        }
      }

      const pageids = geoList.map((p) => p.pageid).join("|");
      const pagesUrl = `https://en.wikipedia.org/w/api.php?action=query&pageids=${pageids}&prop=extracts|pageimages|categories&cllimit=10&exintro=1&explaintext=1&piprop=thumbnail&pithumbsize=600&format=json&origin=*`;
      const pagesRes = await fetch(pagesUrl);
      const pagesJson = await pagesRes.json();
      setDebugPagesRaw(pagesJson);

      const pages = Object.values(pagesJson?.query?.pages || {}).map((pg) => {
        const p = pg as WikiPage & { categories?: { title?: string }[] };
        return {
          pageid: Number(p.pageid || 0),
          title: p.title || "",
          extract: p.extract,
          thumbnail: p.thumbnail
            ? { source: String(p.thumbnail.source) }
            : undefined,
          categories: Array.isArray(
            (p as WikiPage & { categories?: { title?: string }[] }).categories
          )
            ? (
                p as WikiPage & { categories?: { title?: string }[] }
              ).categories!.map((c) => String(c.title || ""))
            : [],
        } as PlaceItem;
      });

      // Merge coords from geosearch and compute distances
      const merged: PlaceItem[] = geoList.map((g) => {
        const found = pages.find((p) => p.pageid === g.pageid);
        const item: PlaceItem = {
          pageid: g.pageid,
          title: g.title,
          extract: found?.extract,
          thumbnail: found?.thumbnail,
          lat: g.lat,
          lon: g.lon,
          distanceKm: haversineKm(
            geo.lat,
            geo.lon,
            Number(g.lat),
            Number(g.lon)
          ),
        };
        return item;
      });

      const preMerged = prefilterPlacesList(merged, cityQ);

      // Annotate primary city places with pageview counts to rank popularity
      try {
        await annotateViewsForItems(preMerged);
      } catch (e) {
        console.error("annotate preMerged views error", e);
      }

      // Include places from nearby cities within an approximate commute radius
      // Default: ~1 hour drive at avg 80 km/h -> 80km radius
      const commuteHours = 1;
      const avgSpeedKmh = 80;
      const commuteRadiusMeters = Math.round(commuteHours * avgSpeedKmh * 1000);

      // find nearby cities (limit few) and fetch their nearby wiki places
      const nearbyPlacesAggregate: PlaceItem[] = [];
      try {
        // Try a few radii (start with requested commute radius, then smaller)
        const radii = [
          commuteRadiusMeters,
          Math.round(commuteRadiusMeters * 0.6),
          Math.round(commuteRadiusMeters * 0.35),
        ];
        let nearbyCities: {
          name: string;
          lat: number;
          lon: number;
          distanceKm: number;
        }[] = [];
        let lastErr: unknown = null;
        for (const r of radii) {
          try {
            const res = await fetchNearbyCities(geo.lat, geo.lon, r, 6);
            if (res && res.length > 0) {
              nearbyCities = res;
              break;
            }
          } catch (err) {
            lastErr = err;
          }
        }
        if (!nearbyCities || nearbyCities.length === 0) {
          setDebugNearbyCities([]);
          if (lastErr) setDebugNearbyCitiesError(String(lastErr));
        } else {
          setDebugNearbyCities(nearbyCities);
          setDebugNearbyCitiesError(null);
        }

        for (const nc of nearbyCities) {
          // small limit per nearby city to keep requests reasonable
          try {
            const gsRadius = 10000;
            const gsUrl = `https://en.wikipedia.org/w/api.php?action=query&list=geosearch&gscoord=${nc.lat}|${nc.lon}&gsradius=${gsRadius}&gslimit=8&format=json&origin=*`;
            const gsRes = await fetch(gsUrl);
            const gsJson = await gsRes.json();
            const ncList: GeoSearchItem[] = Array.isArray(
              gsJson?.query?.geosearch
            )
              ? (gsJson.query.geosearch as GeoSearchItem[])
              : [];
            if (ncList.length === 0) continue;

            const pageids = ncList.map((p) => p.pageid).join("|");
            const pagesUrl = `https://en.wikipedia.org/w/api.php?action=query&pageids=${pageids}&prop=extracts|pageimages&exintro=1&explaintext=1&piprop=thumbnail&pithumbsize=600&format=json&origin=*`;
            const pagesRes = await fetch(pagesUrl);
            const pagesJson = await pagesRes.json();
            const pages = Object.values(pagesJson?.query?.pages || {}).map(
              (pg) => {
                const p = pg as WikiPage & {
                  categories?: { title?: string }[];
                };
                return {
                  pageid: Number(p.pageid || 0),
                  title: p.title || "",
                  extract: p.extract,
                  thumbnail: p.thumbnail
                    ? { source: String(p.thumbnail.source) }
                    : undefined,
                  categories: Array.isArray(
                    (p as WikiPage & { categories?: { title?: string }[] })
                      .categories
                  )
                    ? (
                        p as WikiPage & { categories?: { title?: string }[] }
                      ).categories!.map((c) => String(c.title || ""))
                    : [],
                } as PlaceItem;
              }
            );

            const mergedNc: PlaceItem[] = ncList.map((g) => {
              const found = pages.find((p) => p.pageid === g.pageid);
              const distanceKm = haversineKm(
                geo.lat,
                geo.lon,
                Number(g.lat),
                Number(g.lon)
              );
              const commuteMinutes = Math.round(
                (distanceKm / avgSpeedKmh) * 60
              );
              const item: PlaceItem = {
                pageid: g.pageid,
                title: g.title,
                extract: found?.extract,
                thumbnail: found?.thumbnail,
                lat: g.lat,
                lon: g.lon,
                distanceKm,
                // annotate with approximate commute and source city
                commuteMinutes,
                sourceCity: nc.name,
              } as PlaceItem;
              return item;
            });

            // annotate nearby-city places with pageview counts
            try {
              await annotateViewsForItems(mergedNc);
            } catch (e) {
              console.error("annotate mergedNc views error", e);
            }

            nearbyPlacesAggregate.push(...mergedNc);
          } catch (e) {
            console.error("nearby city wiki fetch error", e);
            continue;
          }
        }
      } catch (e) {
        console.error("nearby cities error", e);
        setDebugNearbyCitiesError(String(e));
      }

      // merge and dedupe by pageid/title
      const mergedAll: PlaceItem[] = [...preMerged, ...nearbyPlacesAggregate];
      const seen = new Map<string | number, PlaceItem>();
      for (const p of mergedAll) {
        const key = p.pageid || p.title || Math.random();
        if (!seen.has(key)) seen.set(key, p);
      }
      const finalList = Array.from(seen.values())
        .sort(
          (a, b) =>
            (b.views || 0) - (a.views || 0) ||
            (a.distanceKm || 0) - (b.distanceKm || 0)
        )
        .slice(0, 20);
      setPlaces(finalList);

      // Generate a simple city description from geocode + first wiki extract (editable by user)
      try {
        // try search for city page on wikipedia
        const qUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
          cityQ
        )}&format=json&origin=*`;
        const qRes = await fetch(qUrl);
        const qJson = await qRes.json();
        const first = Array.isArray(qJson?.query?.search)
          ? (qJson.query.search[0] as { title?: string })
          : undefined;
        if (first && first.title) {
          const cityPageUrl = `https://en.wikipedia.org/w/api.php?action=query&prop=extracts&exintro&explaintext&titles=${encodeURIComponent(
            first.title
          )}&format=json&origin=*`;
          const cityRes = await fetch(cityPageUrl);
          const cityJson = await cityRes.json();
          const pagesObj = cityJson?.query?.pages || {};
          const pageVals = Object.values(pagesObj) as WikiPage[];
          const extract = pageVals?.[0]?.extract;
          if (extract) setCityDescription(extract.slice(0, 600));
          else
            setCityDescription(
              `Discover what makes ${cityQ} a great place to live and work.`
            );
        } else {
          setCityDescription(
            `Discover what makes ${cityQ} a great place to live and work.`
          );
        }
      } catch (e) {
        setCityDescription(
          `Discover what makes ${cityQ} a great place to live and work.`
        );
      }
    } catch (e) {
      console.error("places fetch error", e);
      setPlacesError("Failed to fetch places");
    } finally {
      setPlacesLoading(false);
    }
  }

  // Trigger places fetch when locationInput changes (debounced)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    const timer = setTimeout(() => {
      if (locationInput && locationInput.length > 2) {
        const cityOnly = locationInput.split(",")[0].trim();
        if (cityOnly) {
          // fetch general places and shopping places in parallel
          fetchNearbyPlacesForCity(cityOnly);
          fetchShoppingPlacesForCity(cityOnly);
          fetchHomesForCity(cityOnly);
        }
      }
    }, 1000);
    return () => clearTimeout(timer);
  }, [locationInput]);

  // Homes (Zillow-powered) state and fetch
  const [homes, setHomes] = useState<
    | (
        | {
            id: string;
            title: string;
            price?: string;
            beds?: number;
            baths?: number;
            distanceMinutes?: number;
            thumbnail?: string;
            url?: string;
          }
        | undefined
      )[]
    | null
  >(null);
  const [homesLoading, setHomesLoading] = useState(false);
  const [homesError, setHomesError] = useState<string | null>(null);

  async function fetchHomesForCity(cityQ: string) {
    setHomesLoading(true);
    setHomesError(null);
    setHomes(null);
    try {
      const res = await fetch(
        `/api/location/homes?location=${encodeURIComponent(cityQ)}`
      );
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        setHomesError(j?.error || "Failed to fetch homes");
        setHomes([]);
        setHomesLoading(false);
        return;
      }
      const json = await res.json();
      setHomes(Array.isArray(json?.listings) ? json.listings : []);
    } catch (e) {
      console.error("fetchHomesForCity error", e);
      setHomesError(String(e));
      setHomes([]);
    } finally {
      setHomesLoading(false);
    }
  }

  // New state
  const [missionValues, setMissionValues] = useState("");
  const [coverImage, setCoverImage] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState<string | null>(null);
  const [missionImage, setMissionImage] = useState<File | null>(null);
  const [missionPreview, setMissionPreview] = useState<string | null>(null);
  const [expiryDate, setExpiryDate] = useState("");
  const [jobSetting, setJobSetting] = useState("");
  const [benefitsList, setBenefitsList] = useState<
    { heading: string; subheading: string }[]
  >([]);
  const [newBenefitHeading, setNewBenefitHeading] = useState("");
  const [newBenefitSubheading, setNewBenefitSubheading] = useState("");

  // Handle image preview
  function handleImageUpload(
    file: File | null,
    setFile: (f: File | null) => void,
    setPreview: (url: string | null) => void
  ) {
    setFile(file);
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => setPreview(e.target?.result as string);
      reader.readAsDataURL(file);
    } else {
      setPreview(null);
    }
  }

  // Fetch location-based amenities when location changes
  const fetchAmenities = useCallback(async (locationQuery: string) => {
    if (!locationQuery || locationQuery.length < 3) {
      setAmenities({});
      return;
    }

    setLoadingAmenities(true);
    setAmenitiesError(null);

    try {
      const token = localStorage.getItem("jwt");
      const res = await fetch(
        `/api/location/amenities?location=${encodeURIComponent(locationQuery)}`,
        {
          headers: { Authorization: `Bearer ${token || ""}` },
          credentials: "include",
        }
      );

      if (res.ok) {
        const data = await res.json();
        setAmenities(data.amenities || {});
      } else {
        setAmenitiesError("Could not fetch location amenities");
      }
    } catch (err) {
      setAmenitiesError("Failed to fetch amenities");
      console.error("Amenities fetch error:", err);
    } finally {
      setLoadingAmenities(false);
    }
  }, []);

  // Debounce amenities fetch
  useEffect(() => {
    const timer = setTimeout(() => {
      if (locationInput) {
        fetchAmenities(locationInput);
      }
    }, 800);

    return () => clearTimeout(timer);
  }, [locationInput, fetchAmenities]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const token = localStorage.getItem("jwt");
    if (!token) {
      setError("Not authenticated");
      setLoading(false);
      return;
    }

    try {
      const formData = new FormData();
      formData.append("title", title);
      formData.append("description", description);
      formData.append("location", locationInput);
      formData.append("recruiterEmail", recruiterEmail);
      formData.append("status", status);
      formData.append("salary", salary || "");
      formData.append("employmentType", employmentType || "");
      formData.append("responsibilities", responsibilities || "");
      formData.append("qualifications", qualifications || "");
      formData.append("requirements", requirements || "");
      formData.append("niceToHave", niceToHave || "");
      formData.append("aboutCompany", aboutCompany || "");
      formData.append("companySize", companySize || "");
      formData.append("industry", industry || "");
      formData.append("founded", founded || "");
      formData.append("website", website || "");
      formData.append("missionValues", missionValues || "");
      formData.append("expiryDate", expiryDate || "");
      formData.append("jobSetting", jobSetting || "");
      // Benefits as JSON array
      formData.append("benefitsList", JSON.stringify(benefitsList));
      // Images
      if (coverImage) formData.append("coverImage", coverImage);
      if (missionImage) formData.append("missionImage", missionImage);

      const res = await fetch("/api/public/jobs", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          // Do NOT set Content-Type, browser will set it for FormData
        },
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data?.error ?? "Failed to create job");
        setLoading(false);
        return;
      }

      router.push("/dashboard/jobs");
    } catch (err) {
      setError("An error occurred while creating the job");
      setLoading(false);
      console.error("Job creation error:", err);
    }
  }

  return (
    <div className="min-h-screen p-4 bg-muted">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Create New Job Posting</h1>
            <p className="text-muted-foreground mt-1">
              Fill in the details below to create a comprehensive job listing
            </p>
          </div>
          <Button
            variant="outline"
            onClick={() => router.push("/dashboard/jobs")}
          >
            Cancel
          </Button>
        </div>

        <form onSubmit={onSubmit} className="space-y-6">
          {/* Basic Information */}
          <Card>
            <CardHeader>
              <CardTitle>Basic Information</CardTitle>
              <CardDescription>
                Essential details about the position
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">
                  Job Title <span className="text-red-500">*</span>
                </label>
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Senior Software Engineer"
                  required
                />
              </div>

              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-2">
                    Location <span className="text-red-500">*</span>
                  </label>
                  <Input
                    value={locationInput}
                    onChange={(e) => setLocationInput(e.target.value)}
                    placeholder="e.g., San Francisco, CA"
                    required
                  />
                  {loadingAmenities && (
                    <p className="text-xs text-muted-foreground mt-1">
                      Loading location amenities...
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">
                    Recruiter Email <span className="text-red-500">*</span>
                  </label>
                  <Input
                    type="email"
                    value={recruiterEmail}
                    onChange={(e) => setRecruiterEmail(e.target.value)}
                    placeholder="recruiter@company.com"
                    required
                  />
                </div>
              </div>

              <div className="grid md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-2">
                    Salary Range
                  </label>
                  <Input
                    value={salary}
                    onChange={(e) => setSalary(e.target.value)}
                    placeholder="e.g., $80,000 - $120,000"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">
                    Employment Type
                  </label>
                  <select
                    value={employmentType}
                    onChange={(e) => setEmploymentType(e.target.value)}
                    className="w-full border rounded-md p-2 bg-background"
                  >
                    <option value="Full-time">Full-time</option>
                    <option value="Part-time">Part-time</option>
                    <option value="Contract">Contract</option>
                    <option value="Temporary">Temporary</option>
                    <option value="Internship">Internship</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">
                    Job Expiry Date
                  </label>
                  <Input
                    type="date"
                    value={expiryDate}
                    onChange={(e) => setExpiryDate(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Status</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="w-full border rounded-md p-2 bg-background"
                >
                  <option value="DRAFT">Draft</option>
                  <option value="PUBLISHED">Published</option>
                  <option value="CLOSED">Closed</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">
                  Job Setting
                </label>
                <Input
                  value={jobSetting}
                  onChange={(e) => setJobSetting(e.target.value)}
                  placeholder="e.g., Hybrid, On-site, Flexible"
                />
              </div>
            </CardContent>
          </Card>

          {/* Shopping & Lifestyle */}

          {/* Mission & Values */}
          <Card>
            <CardHeader>
              <CardTitle>Mission & Values</CardTitle>
              <CardDescription>
                Share your company&apos;s mission and core values
              </CardDescription>
            </CardHeader>
            <CardContent>
              <textarea
                className="w-full border rounded-md p-3 bg-background min-h-[120px]"
                value={missionValues}
                onChange={(e) => setMissionValues(e.target.value)}
                placeholder="Describe your company's mission and values..."
              />
            </CardContent>
          </Card>

          {/* Cover Image Upload */}
          <Card>
            <CardHeader>
              <CardTitle>Cover Image (Landscape)</CardTitle>
              <CardDescription>
                Upload a wide image for the job post header
              </CardDescription>
            </CardHeader>
            <CardContent>
              <input
                type="file"
                accept="image/*"
                onChange={(e) =>
                  handleImageUpload(
                    e.target.files?.[0] || null,
                    setCoverImage,
                    setCoverPreview
                  )
                }
              />
              {coverPreview && (
                <img
                  src={coverPreview}
                  alt="Cover Preview"
                  className="mt-2 rounded-lg w-full max-h-48 object-cover"
                />
              )}
            </CardContent>
          </Card>

          {/* Mission Section Image Upload */}
          <Card>
            <CardHeader>
              <CardTitle>Mission Section Image (Square)</CardTitle>
              <CardDescription>
                Upload a square image for the mission section
              </CardDescription>
            </CardHeader>
            <CardContent>
              <input
                type="file"
                accept="image/*"
                onChange={(e) =>
                  handleImageUpload(
                    e.target.files?.[0] || null,
                    setMissionImage,
                    setMissionPreview
                  )
                }
              />
              {missionPreview && (
                <img
                  src={missionPreview}
                  alt="Mission Preview"
                  className="mt-2 rounded-lg w-32 h-32 object-cover"
                />
              )}
            </CardContent>
          </Card>

          {/* Job Description */}
          <Card>
            <CardHeader>
              <CardTitle>Job Description</CardTitle>
              <CardDescription>
                Detailed overview of the position
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">
                  Overview / Summary <span className="text-red-500">*</span>
                </label>
                <textarea
                  className="w-full border rounded-md p-3 bg-background min-h-[120px]"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Provide a compelling overview of the role..."
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">
                  Responsibilities
                </label>
                <textarea
                  className="w-full border rounded-md p-3 bg-background min-h-[150px]"
                  value={responsibilities}
                  onChange={(e) => setResponsibilities(e.target.value)}
                  placeholder="• Lead development of new features&#10;• Collaborate with cross-functional teams&#10;• Mentor junior developers"
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">
                  Required Qualifications
                </label>
                <textarea
                  className="w-full border rounded-md p-3 bg-background min-h-[150px]"
                  value={qualifications}
                  onChange={(e) => setQualifications(e.target.value)}
                  placeholder="• 5+ years of software development experience&#10;• Bachelor's degree in Computer Science or related field&#10;• Strong proficiency in React, Node.js"
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">
                  Technical Requirements
                </label>
                <textarea
                  className="w-full border rounded-md p-3 bg-background min-h-[120px]"
                  value={requirements}
                  onChange={(e) => setRequirements(e.target.value)}
                  placeholder="Technical skills and tools required for this position..."
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">
                  Nice to Have
                </label>
                <textarea
                  className="w-full border rounded-md p-3 bg-background min-h-[100px]"
                  value={niceToHave}
                  onChange={(e) => setNiceToHave(e.target.value)}
                  placeholder="• Experience with GraphQL&#10;• Contributions to open source&#10;• Leadership experience"
                />
              </div>

              {/* Benefits & Compensation moved here */}
              <div>
                <label className="block text-sm font-medium mb-2">
                  Benefits & Compensation
                </label>
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-2 2xl:grid-cols-3 gap-4">
                  {benefitsList.map((item, idx) => (
                    <div
                      key={idx}
                      className="border rounded-lg p-4 bg-background flex flex-col gap-2"
                    >
                      <Input
                        value={item.heading}
                        onChange={(e) => {
                          const newList = [...benefitsList];
                          newList[idx].heading = e.target.value;
                          setBenefitsList(newList);
                        }}
                        placeholder="Heading"
                        className="font-semibold"
                      />
                      <Input
                        value={item.subheading}
                        onChange={(e) => {
                          const newList = [...benefitsList];
                          newList[idx].subheading = e.target.value;
                          setBenefitsList(newList);
                        }}
                        placeholder="Subheading"
                      />
                      <Button
                        type="button"
                        variant="destructive"
                        onClick={() => {
                          setBenefitsList(
                            benefitsList.filter((_, i) => i !== idx)
                          );
                        }}
                      >
                        Remove
                      </Button>
                    </div>
                  ))}
                </div>
                <div className="flex flex-col md:flex-row gap-2 mt-4">
                  <Input
                    placeholder="Heading"
                    value={newBenefitHeading}
                    onChange={(e) => setNewBenefitHeading(e.target.value)}
                    className="font-semibold"
                  />
                  <Input
                    placeholder="Subheading"
                    value={newBenefitSubheading}
                    onChange={(e) => setNewBenefitSubheading(e.target.value)}
                  />
                  <Button
                    type="button"
                    onClick={() => {
                      if (
                        newBenefitHeading.trim() &&
                        newBenefitSubheading.trim()
                      ) {
                        setBenefitsList([
                          ...benefitsList,
                          {
                            heading: newBenefitHeading.trim(),
                            subheading: newBenefitSubheading.trim(),
                          },
                        ]);
                        setNewBenefitHeading("");
                        setNewBenefitSubheading("");
                      }
                    }}
                  >
                    Add
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Company Information */}
          <Card>
            <CardHeader>
              <CardTitle>Company Information</CardTitle>
              <CardDescription>
                Tell candidates about your organization
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">
                  About the Company
                </label>
                <textarea
                  className="w-full border rounded-md p-3 bg-background min-h-[120px]"
                  value={aboutCompany}
                  onChange={(e) => setAboutCompany(e.target.value)}
                  placeholder="Describe your company's mission, culture, and what makes it a great place to work..."
                />
              </div>

              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-2">
                    Company Size
                  </label>
                  <select
                    value={companySize}
                    onChange={(e) => setCompanySize(e.target.value)}
                    className="w-full border rounded-md p-2 bg-background"
                  >
                    <option value="">Select size</option>
                    <option value="1-10">1-10 employees</option>
                    <option value="11-50">11-50 employees</option>
                    <option value="51-200">51-200 employees</option>
                    <option value="201-500">201-500 employees</option>
                    <option value="501-1000">501-1000 employees</option>
                    <option value="1000+">1000+ employees</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">
                    Industry
                  </label>
                  <Input
                    value={industry}
                    onChange={(e) => setIndustry(e.target.value)}
                    placeholder="e.g., Technology, Healthcare, Finance"
                  />
                </div>
              </div>

              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-2">
                    Year Founded
                  </label>
                  <Input
                    value={founded}
                    onChange={(e) => setFounded(e.target.value)}
                    placeholder="e.g., 2015"
                    type="number"
                    min="1800"
                    max={new Date().getFullYear()}
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">
                    Company Website
                  </label>
                  <Input
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                    placeholder="https://www.company.com"
                    type="url"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Location Amenities (Auto-populated from API) */}
          <Card>
            <CardHeader>
              <CardTitle>
                Things to Do Near {locationInput || "Location"}
              </CardTitle>
              <CardDescription>
                Automatically populated based on the job location
              </CardDescription>
            </CardHeader>
            {/* Debug summary to confirm data presence */}
            <div className="px-6 -mt-2">
              <div className="text-xs text-muted-foreground">
                Places: {places.length} {placesLoading ? "(loading...)" : ""}
                {places.length > 0 && (
                  <span className="ml-2">First: {places[0].title}</span>
                )}
              </div>
              <div className="text-xs text-muted-foreground mt-1">
                Geo raw:{" "}
                {debugGeoRaw ? (debugGeoRaw[0]?.display_name ?? "ok") : "-"}
              </div>
              <div className="text-xs text-muted-foreground mt-1">
                GeoSearch results:{" "}
                {debugGeoListRaw
                  ? (debugGeoListRaw?.query?.geosearch?.length ?? 0)
                  : "-"}
              </div>
              <div className="text-xs text-muted-foreground mt-1">
                Pages returned:{" "}
                {debugPagesRaw
                  ? Object.keys(debugPagesRaw?.query?.pages || {}).length
                  : "-"}
              </div>
            </div>
            <CardContent className="space-y-4">
              {amenitiesError && (
                <p className="text-sm text-yellow-600">{amenitiesError}</p>
              )}

              {(cityDescription ||
                (places && places.length > 0) ||
                placesLoading ||
                placesError) && (
                <div className="space-y-3">
                  <h3 className="font-semibold">
                    About {locationInput?.split(",")[0] || "the area"}
                  </h3>
                  <textarea
                    className="w-full border rounded-md p-2 bg-background min-h-[80px]"
                    value={cityDescription}
                    onChange={(e) => setCityDescription(e.target.value)}
                  />

                  {placesError && (
                    <p className="text-sm text-yellow-600">{placesError}</p>
                  )}

                  {placesLoading && (
                    <p className="text-xs text-muted-foreground">
                      Loading nearby places...
                    </p>
                  )}

                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant={activeTab === "outdoor" ? "default" : "ghost"}
                      onClick={() => setActiveTab("outdoor")}
                    >
                      Outdoor
                    </Button>
                    <Button
                      type="button"
                      variant={activeTab === "escapes" ? "default" : "ghost"}
                      onClick={() => setActiveTab("escapes")}
                    >
                      Escapes
                    </Button>
                    <Button
                      type="button"
                      variant={activeTab === "family" ? "default" : "ghost"}
                      onClick={() => setActiveTab("family")}
                    >
                      Family
                    </Button>
                  </div>

                  {places && places.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                      {places
                        .filter((p) => filterPlacesForTab(p, activeTab))
                        .slice(0, 12)
                        .map((p) => (
                          <div
                            key={p.pageid}
                            role="button"
                            tabIndex={0}
                            onClick={() => setSelectedPlace(p)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") setSelectedPlace(p);
                            }}
                            className="block border rounded-lg overflow-hidden bg-white cursor-pointer hover:shadow"
                          >
                            {p.thumbnail?.source && (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={p.thumbnail.source}
                                alt={p.title}
                                className="w-full h-36 object-cover"
                              />
                            )}
                            <div className="p-3">
                              <div className="font-semibold">{p.title}</div>
                              {p.extract && (
                                <div className="text-sm text-muted-foreground mt-1">
                                  {p.extract.slice(0, 120)}
                                  {p.extract.length > 120 ? "…" : ""}
                                </div>
                              )}
                              {p.distanceKm !== undefined && (
                                <div className="mt-2 text-xs">
                                  <div>
                                    Nearby cities:{" "}
                                    {debugNearbyCities
                                      ? debugNearbyCities.length
                                      : "-"}
                                    {debugNearbyCities &&
                                      debugNearbyCities.length > 0 && (
                                        <span className="ml-2">
                                          First: {debugNearbyCities[0].name}
                                        </span>
                                      )}
                                  </div>

                                  {debugNearbyCitiesError && (
                                    <div className="text-xs text-red-500">
                                      Error: {debugNearbyCitiesError}
                                    </div>
                                  )}

                                  {debugGeoListRaw && (
                                    <details className="mb-2">
                                      <summary className="cursor-pointer">
                                        Show geosearch raw JSON
                                      </summary>
                                      <pre className="max-h-64 overflow-auto text-[11px]">
                                        {JSON.stringify(
                                          debugGeoListRaw,
                                          null,
                                          2
                                        ).slice(0, 4000)}
                                      </pre>
                                    </details>
                                  )}

                                  {debugGeoListRawText && (
                                    <details className="mb-2">
                                      <summary className="cursor-pointer">
                                        Show geosearch raw text
                                      </summary>
                                      <pre className="max-h-64 overflow-auto text-[11px]">
                                        {debugGeoListRawText.slice(0, 4000)}
                                      </pre>
                                    </details>
                                  )}

                                  {debugPagesRaw && (
                                    <details className="mb-2">
                                      <summary className="cursor-pointer">
                                        Show pages raw JSON
                                      </summary>
                                      <pre className="max-h-64 overflow-auto text-[11px]">
                                        {JSON.stringify(
                                          debugPagesRaw,
                                          null,
                                          2
                                        ).slice(0, 4000)}
                                      </pre>
                                    </details>
                                  )}

                                  {debugFallbackRaw && (
                                    <details className="mb-2">
                                      <summary className="cursor-pointer">
                                        Show fallback search raw JSON
                                      </summary>
                                      <pre className="max-h-64 overflow-auto text-[11px]">
                                        {JSON.stringify(
                                          debugFallbackRaw,
                                          null,
                                          2
                                        ).slice(0, 4000)}
                                      </pre>
                                    </details>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        ))}
                    </div>
                  )}

                  {selectedPlace && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center">
                      <div
                        className="absolute inset-0 bg-black/50"
                        onClick={() => setSelectedPlace(null)}
                      />
                      <div className="bg-white rounded-lg max-w-2xl w-full z-10 p-6">
                        <div className="flex items-start justify-between">
                          <h3 className="text-xl font-bold">
                            {selectedPlace.title}
                          </h3>
                          <Button
                            variant="ghost"
                            onClick={() => setSelectedPlace(null)}
                          >
                            Close
                          </Button>
                        </div>
                        {selectedPlace.thumbnail?.source && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={selectedPlace.thumbnail.source}
                            alt={selectedPlace.title}
                            className="w-full h-48 object-cover mt-4 rounded"
                          />
                        )}
                        {selectedPlace.extract && (
                          <p className="mt-4 text-sm text-muted-foreground">
                            {selectedPlace.extract}
                          </p>
                        )}
                        {selectedPlace.distanceKm !== undefined && (
                          <p className="mt-2 text-xs text-muted-foreground">
                            {selectedPlace.distanceKm.toFixed(1)} km away
                          </p>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}
              <Card>
                <CardHeader>
                  <CardTitle>Shopping & Lifestyle</CardTitle>
                  <CardDescription>
                    Popular shopping centres and lifestyle destinations within
                    ~60-70km
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {shoppingError && (
                    <p className="text-sm text-yellow-600">{shoppingError}</p>
                  )}

                  {shoppingLoading && (
                    <p className="text-xs text-muted-foreground">
                      Loading shopping places...
                    </p>
                  )}

                  {!shoppingLoading &&
                    shoppingPlaces &&
                    shoppingPlaces.length === 0 && (
                      <p className="text-xs text-muted-foreground">
                        No popular shopping places found in the commute radius.
                      </p>
                    )}

                  {shoppingPlaces && shoppingPlaces.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                      {shoppingPlaces.map((p) => (
                        <div
                          key={p.pageid}
                          className="block border rounded-lg overflow-hidden bg-white"
                        >
                          {p.thumbnail?.source && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={p.thumbnail.source}
                              alt={p.title}
                              className="w-full h-36 object-cover"
                            />
                          )}
                          <div className="p-3">
                            <div className="font-semibold">{p.title}</div>
                            {p.extract && (
                              <div className="text-sm text-muted-foreground mt-1">
                                {p.extract.slice(0, 120)}
                                {p.extract.length > 120 ? "…" : ""}
                              </div>
                            )}
                            {p.distanceKm !== undefined && (
                              <div className="mt-2 text-xs text-muted-foreground">
                                {p.distanceKm.toFixed(1)} km away
                                {p.views !== undefined && (
                                  <span className="ml-2">
                                    • {p.views.toLocaleString()} views
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
              {/* Homes near work */}
              <Card>
                <CardHeader>
                  <CardTitle>Find Your New Home — Minutes From Work</CardTitle>
                  <CardDescription>
                    Listings powered by Zillow (server proxy). Shows nearby
                    homes in commuting minutes from the job location.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {homesError && (
                    <p className="text-sm text-yellow-600">{homesError}</p>
                  )}

                  {homesLoading && (
                    <p className="text-xs text-muted-foreground">
                      Loading home listings...
                    </p>
                  )}

                  {!homesLoading && homes && homes.length === 0 && (
                    <p className="text-xs text-muted-foreground">
                      No nearby home listings found for this location.
                    </p>
                  )}

                  {homes && homes.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                      {homes.map((h) => (
                        <a
                          key={h?.id}
                          href={h?.url || "#"}
                          target="_blank"
                          rel="noreferrer"
                          className="block border rounded-lg overflow-hidden bg-white"
                        >
                          {h?.thumbnail && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={h.thumbnail}
                              alt={h?.title}
                              className="w-full h-36 object-cover"
                            />
                          )}
                          <div className="p-3">
                            <div className="font-semibold">{h?.title}</div>
                            {h?.price && (
                              <div className="text-sm text-muted-foreground mt-1">
                                {h.price}
                              </div>
                            )}
                            <div className="mt-2 text-xs text-muted-foreground">
                              {h?.distanceMinutes !== undefined
                                ? `${h.distanceMinutes} min commute`
                                : "Commute estimate not available"}
                            </div>
                          </div>
                        </a>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
              {/* Static amenity sections removed per user request */}
            </CardContent>
          </Card>

          {/* Error Display */}
          {error && (
            <Card className="border-red-200 bg-red-50">
              <CardContent className="pt-6">
                <p className="text-red-600">{error}</p>
              </CardContent>
            </Card>
          )}

          {/* Submit Actions */}
          <div className="flex items-center justify-between sticky bottom-0 bg-background p-4 border-t shadow-lg rounded-lg">
            <Button
              type="button"
              variant="outline"
              onClick={() => router.push("/dashboard/jobs")}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={loading} size="lg">
              {loading ? "Creating..." : "Create Job Posting"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
