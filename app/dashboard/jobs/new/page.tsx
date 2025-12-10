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
  const [location, setLocation] = useState("");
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
      if (location) {
        fetchAmenities(location);
      }
    }, 800);

    return () => clearTimeout(timer);
  }, [location, fetchAmenities]);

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
      formData.append("location", location);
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
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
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
          {Object.keys(amenities).length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>
                  Things to Do Near {location || "Location"}
                </CardTitle>
                <CardDescription>
                  Automatically populated based on the job location
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {amenitiesError && (
                  <p className="text-sm text-yellow-600">{amenitiesError}</p>
                )}

                {amenities.outdoor && amenities.outdoor.length > 0 && (
                  <div>
                    <h3 className="font-semibold mb-2 flex items-center gap-2">
                      <svg
                        className="h-5 w-5"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                        />
                      </svg>
                      Outdoor Activities
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      {amenities.outdoor.map((item, idx) => (
                        <Badge key={idx} variant="secondary">
                          {amenityLabel(item)}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}

                {amenities.shopping && amenities.shopping.length > 0 && (
                  <div>
                    <h3 className="font-semibold mb-2 flex items-center gap-2">
                      <svg
                        className="h-5 w-5"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z"
                        />
                      </svg>
                      Shopping
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      {amenities.shopping.map((item, idx) => (
                        <Badge key={idx} variant="secondary">
                          {amenityLabel(item)}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}

                {amenities.foodDrink && amenities.foodDrink.length > 0 && (
                  <div>
                    <h3 className="font-semibold mb-2 flex items-center gap-2">
                      <svg
                        className="h-5 w-5"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4"
                        />
                      </svg>
                      Food & Drink
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      {amenities.foodDrink.map((item, idx) => (
                        <Badge key={idx} variant="secondary">
                          {amenityLabel(item)}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}

                {amenities.home && amenities.home.length > 0 && (
                  <div>
                    <h3 className="font-semibold mb-2 flex items-center gap-2">
                      <svg
                        className="h-5 w-5"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6"
                        />
                      </svg>
                      Home & Living
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      {amenities.home.map((item, idx) => (
                        <Badge key={idx} variant="secondary">
                          {amenityLabel(item)}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}

                {amenities.education && amenities.education.length > 0 && (
                  <div>
                    <h3 className="font-semibold mb-2 flex items-center gap-2">
                      <svg
                        className="h-5 w-5"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M12 14l9-5-9-5-9 5 9 5z"
                        />
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M12 14l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14z"
                        />
                      </svg>
                      Education
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      {amenities.education.map((item, idx) => (
                        <Badge key={idx} variant="secondary">
                          {amenityLabel(item)}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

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
