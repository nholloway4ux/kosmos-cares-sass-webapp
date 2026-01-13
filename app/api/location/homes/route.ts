import { NextResponse } from "next/server";

// Placeholder API route for home listings near a location.
// Intended to be implemented as a server-side proxy to a realtor/Zillow-like API.
// NOTE: Zillow does not provide a free public JSON API; you must obtain access
// to an authorized partner API or use a licensed data provider. This route
// currently returns mocked data and a clear error message when no mock is used.

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const location = url.searchParams.get("location") || "";
    const lat = url.searchParams.get("lat");
    const lon = url.searchParams.get("lon");

    // If you have a Zillow / partner API, implement server-side fetching here
    // to avoid exposing API keys and to bypass CORS. Example (pseudo):
    // const resp = await fetch(`https://partner.api/zillow?lat=${lat}&lon=${lon}&...`, { headers: { Authorization: `Bearer ${ZILLOW_KEY}` } });
    // const data = await resp.json();

    // For now, return a small mocked result set when a location is provided,
    // otherwise return an instructional error message.
    if (!location && (!lat || !lon)) {
      return NextResponse.json(
        { error: "Provide `location` or `lat` and `lon` query parameters" },
        { status: 400 }
      );
    }

    // Provide manual curated listings with live photos from Unsplash's source endpoint.
    // The Unsplash source (source.unsplash.com) can be used without a key for simple
    // image hotlinking. We craft queries including the location to bias images.
    const q = location ? `${location},house` : "house,apartment";
    const imgFor = (term: string) =>
      `https://source.unsplash.com/600x400/?${encodeURIComponent(term)}`;

    const listings = [
      {
        id: "manual-1",
        title: "2 bed apartment near downtown",
        price: "$1,850/mo",
        beds: 2,
        baths: 1,
        distanceMinutes: 18,
        thumbnail: imgFor(q + ",apartment"),
        url: "https://www.example.com/listing/manual-1",
      },
      {
        id: "manual-2",
        title: "3 bed family house with yard",
        price: "$2,700/mo",
        beds: 3,
        baths: 2,
        distanceMinutes: 27,
        thumbnail: imgFor(q + ",house,garden"),
        url: "https://www.example.com/listing/manual-2",
      },
      {
        id: "manual-3",
        title: "Modern studio close to transit",
        price: "$1,350/mo",
        beds: 0,
        baths: 1,
        distanceMinutes: 12,
        thumbnail: imgFor(q + ",studio,city"),
        url: "https://www.example.com/listing/manual-3",
      },
    ];

    return NextResponse.json({ listings });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
