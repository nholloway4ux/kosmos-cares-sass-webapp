import { NextResponse } from "next/server";

interface CityImage {
  url: string;
  alt: string;
}

interface AmenityItem {
  name: string;
  description?: string;
  image?: string;
}

interface LocationAmenities {
  cityImages: CityImage[];
  outdoor: AmenityItem[];
  shopping: AmenityItem[];
  foodDrink: AmenityItem[];
  home: AmenityItem[];
  education: AmenityItem[];
}

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const location = url.searchParams.get("location");

    if (!location) {
      return NextResponse.json(
        { error: "Location parameter is required" },
        { status: 400 }
      );
    }

    const amenities = await fetchLocationAmenities(location);

    return NextResponse.json({ amenities });
  } catch (error) {
    console.error("[location/amenities] Error:", error);
    return NextResponse.json(
      { error: "Failed to fetch amenities" },
      { status: 500 }
    );
  }
}

async function fetchLocationAmenities(
  location: string
): Promise<LocationAmenities> {
  const locationLower = location.toLowerCase();

  // Fetch city images from Unsplash
  const cityImages = await fetchCityImages(location);

  // Location-specific amenities data
  const amenitiesData: Record<string, Partial<LocationAmenities>> = {
    asheville: {
      outdoor: [
        {
          name: "Blue Ridge Parkway",
          description: "Scenic mountain drives and hiking",
          image:
            "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=800",
        },
        {
          name: "Pisgah National Forest",
          description: "500,000 acres of outdoor adventure",
          image:
            "https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=800",
        },
        {
          name: "Biltmore Estate",
          description: "America's largest home with gardens",
          image:
            "https://images.unsplash.com/photo-1564501049412-61c2a3083791?w=800",
        },
        {
          name: "French Broad River",
          description: "Kayaking and river activities",
          image:
            "https://images.unsplash.com/photo-1544551763-46a013bb70d5?w=800",
        },
        {
          name: "Botanical Gardens",
          description: "10 acres of cultivated gardens",
          image:
            "https://images.unsplash.com/photo-1585320806297-9794b3e4eeae?w=800",
        },
        {
          name: "Mountain Biking Trails",
          description: "World-class trail systems",
          image:
            "https://images.unsplash.com/photo-1544191696-102dbdaeeaa0?w=800",
        },
      ],
      shopping: [
        {
          name: "Grove Arcade",
          description: "Historic shopping center with local boutiques",
        },
        {
          name: "River Arts District",
          description: "Art galleries and artisan studios",
        },
        { name: "Biltmore Village", description: "Upscale shops and dining" },
        { name: "Downtown Shopping", description: "Unique local retailers" },
        {
          name: "Farmers Markets",
          description: "Fresh local produce and crafts",
        },
      ],
      foodDrink: [
        {
          name: "Wicked Weed Brewing",
          description: "Craft brewery and restaurant",
          image:
            "https://images.unsplash.com/photo-1559056199-641a0ac8b55e?w=600",
        },
        {
          name: "Cúrate",
          description: "Authentic Spanish tapas",
          image:
            "https://images.unsplash.com/photo-1555939594-58d7cb561ad1?w=600",
        },
        {
          name: "The Admiral",
          description: "Farm-to-table dining",
          image:
            "https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=600",
        },
        {
          name: "Biscuit Head",
          description: "Southern breakfast favorites",
          image:
            "https://images.unsplash.com/photo-1525351484163-7529414344d8?w=600",
        },
        {
          name: "Highland Brewing",
          description: "Local craft beer",
          image:
            "https://images.unsplash.com/photo-1436076863939-06870fe779c2?w=600",
        },
        {
          name: "Tupelo Honey",
          description: "Southern comfort food",
          image:
            "https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=600",
        },
        {
          name: "White Duck Taco",
          description: "Creative taco shop",
          image:
            "https://images.unsplash.com/photo-1565299507177-b0ac66763828?w=600",
        },
        {
          name: "Sunny Point Cafe",
          description: "Brunch destination",
          image:
            "https://images.unsplash.com/photo-1533777324565-a040eb52facd?w=600",
        },
      ],
      home: [
        {
          name: "West Asheville",
          description: "Trendy neighborhood with cafes and shops",
          image:
            "https://images.unsplash.com/photo-1560518883-ce09059eeffa?w=600",
        },
        {
          name: "Historic Montford",
          description: "Victorian homes and tree-lined streets",
          image:
            "https://images.unsplash.com/photo-1568605114967-8130f3a36994?w=600",
        },
        {
          name: "Biltmore Park",
          description: "Master-planned community",
          image:
            "https://images.unsplash.com/photo-1580587771525-78b9dba3b914?w=600",
        },
        {
          name: "Downtown Condos",
          description: "Urban living in the heart of the city",
          image:
            "https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?w=600",
        },
        {
          name: "North Asheville",
          description: "Family-friendly neighborhoods",
          image:
            "https://images.unsplash.com/photo-1516156008625-3a9d6067fab5?w=600",
        },
        {
          name: "Kenilworth",
          description: "Arts and crafts style homes",
          image:
            "https://images.unsplash.com/photo-1605146769289-440113cc3d00?w=600",
        },
      ],
      education: [
        {
          name: "UNC Asheville",
          description: "Public liberal arts university",
        },
        {
          name: "AB Tech",
          description: "Community college with career programs",
        },
        {
          name: "Warren Wilson College",
          description: "Work-study liberal arts college",
        },
        {
          name: "Asheville City Schools",
          description: "Top-rated public schools",
        },
        {
          name: "Private Schools",
          description: "Christ School, Carolina Day School",
        },
      ],
    },
    default: {
      outdoor: [
        {
          name: "City Parks",
          description: "Green spaces and recreation",
          image:
            "https://images.unsplash.com/photo-1519331379826-f10be5486c6f?w=800",
        },
        {
          name: "Hiking Trails",
          description: "Nature walks and scenic views",
          image:
            "https://images.unsplash.com/photo-1551632811-561732d1e306?w=800",
        },
        {
          name: "Botanical Gardens",
          description: "Cultivated plant displays",
          image:
            "https://images.unsplash.com/photo-1585320806297-9794b3e4eeae?w=800",
        },
        {
          name: "Waterfront",
          description: "Lakes and river activities",
          image:
            "https://images.unsplash.com/photo-1544551763-46a013bb70d5?w=800",
        },
        {
          name: "Sports Facilities",
          description: "Recreation centers and fields",
          image:
            "https://images.unsplash.com/photo-1461896836934-ffe607ba8211?w=800",
        },
        {
          name: "Bike Paths",
          description: "Cycling routes and trails",
          image:
            "https://images.unsplash.com/photo-1541625602330-2277a4c46182?w=800",
        },
      ],
      shopping: [
        { name: "Downtown District", description: "Local shops and boutiques" },
        { name: "Shopping Centers", description: "Major retailers and brands" },
        { name: "Farmers Markets", description: "Fresh produce and crafts" },
        { name: "Artisan Markets", description: "Handcrafted goods" },
      ],
      foodDrink: [
        {
          name: "Local Restaurants",
          description: "Diverse dining options",
          image:
            "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=600",
        },
        {
          name: "Craft Breweries",
          description: "Local beer scene",
          image:
            "https://images.unsplash.com/photo-1559056199-641a0ac8b55e?w=600",
        },
        {
          name: "Coffee Shops",
          description: "Cafes and roasters",
          image:
            "https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?w=600",
        },
        {
          name: "Fine Dining",
          description: "Upscale restaurants",
          image:
            "https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=600",
        },
        {
          name: "Food Trucks",
          description: "Street food favorites",
          image:
            "https://images.unsplash.com/photo-1565299507177-b0ac66763828?w=600",
        },
        {
          name: "Ethnic Cuisine",
          description: "International flavors",
          image:
            "https://images.unsplash.com/photo-1555939594-58d7cb561ad1?w=600",
        },
        {
          name: "Bakeries",
          description: "Fresh bread and pastries",
          image:
            "https://images.unsplash.com/photo-1509440159596-0249088772ff?w=600",
        },
        {
          name: "Wine Bars",
          description: "Tasting rooms",
          image:
            "https://images.unsplash.com/photo-1510812431401-41d2bd2722f3?w=600",
        },
      ],
      home: [
        {
          name: "Downtown Living",
          description: "Urban apartments and condos",
          image:
            "https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?w=600",
        },
        {
          name: "Suburban Areas",
          description: "Family neighborhoods",
          image:
            "https://images.unsplash.com/photo-1560518883-ce09059eeffa?w=600",
        },
        {
          name: "New Developments",
          description: "Modern housing communities",
          image:
            "https://images.unsplash.com/photo-1580587771525-78b9dba3b914?w=600",
        },
        {
          name: "Historic Districts",
          description: "Charming older homes",
          image:
            "https://images.unsplash.com/photo-1568605114967-8130f3a36994?w=600",
        },
        {
          name: "Luxury Properties",
          description: "High-end real estate",
          image:
            "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=600",
        },
        {
          name: "Starter Homes",
          description: "Affordable options",
          image:
            "https://images.unsplash.com/photo-1516156008625-3a9d6067fab5?w=600",
        },
      ],
      education: [
        { name: "Public Schools", description: "K-12 education" },
        { name: "Private Schools", description: "Independent education" },
        { name: "Universities", description: "Higher education" },
        { name: "Community Colleges", description: "Career training" },
        { name: "Libraries", description: "Public resources" },
      ],
    },
  };

  // Match location or use default
  let locationData = amenitiesData.default;
  for (const [key, data] of Object.entries(amenitiesData)) {
    if (locationLower.includes(key)) {
      locationData = data;
      break;
    }
  }

  return {
    cityImages,
    outdoor: locationData.outdoor || amenitiesData.default.outdoor!,
    shopping: locationData.shopping || amenitiesData.default.shopping!,
    foodDrink: locationData.foodDrink || amenitiesData.default.foodDrink!,
    home: locationData.home || amenitiesData.default.home!,
    education: locationData.education || amenitiesData.default.education!,
  };
}

async function fetchCityImages(location: string): Promise<CityImage[]> {
  try {
    // Use Unsplash API (no key required for source.unsplash.com)
    const cityName = location.split(",")[0].trim();
    const images: CityImage[] = [];

    // Generate diverse city images
    const queries = [
      `${cityName}+downtown`,
      `${cityName}+skyline`,
      `${cityName}+parks`,
      `${cityName}+street`,
      `${cityName}+architecture`,
      `${cityName}+cityscape`,
    ];

    for (let i = 0; i < queries.length; i++) {
      images.push({
        url: `https://source.unsplash.com/800x600/?${queries[i]}&sig=${i}`,
        alt: `${location} - ${queries[i].replace(/\+/g, " ")}`,
      });
    }

    return images;
  } catch (error) {
    console.error("Error fetching city images:", error);
    // Fallback to generic images
    return Array.from({ length: 6 }, (_, i) => ({
      url: `https://images.unsplash.com/photo-1449824913935-59a10b8d2000?w=800&sig=${i}`,
      alt: `${location} view ${i + 1}`,
    }));
  }
}
