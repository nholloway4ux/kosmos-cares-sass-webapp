"use client";
import { useState, useCallback, useEffect, use } from "react";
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
  // Prefer common fields for display
  if (typeof item === "object") {
    return ((item.name as string) ||
      (item.title as string) ||
      (item.label as string) ||
      (item.description as string) ||
      (item.image ? "Image" : "")) as string;
  }
  return String(item);
}

interface Job {
  id: string;
  title: string;
  description: string;
  location: string;
  requirements: string;
  recruiterEmail: string | null;
  salary: string | null;
  employmentType: string | null;
  responsibilities: string | null;
  qualifications: string | null;
  niceToHave: string | null;
  aboutCompany: string | null;
  companySize: string | null;
  industry: string | null;
  founded: string | null;
  website: string | null;
  missionValues: string | null;
  expiryDate: string | null;
  jobSetting: string | null;
  benefitsList: Array<{ heading: string; subheading: string }> | null;
  status: string;
  coverImageUrl: string | null;
  missionImageUrl: string | null;
  slug: string;
}

export default function EditJobPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const [job, setJob] = useState<Job | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingJob, setLoadingJob] = useState(true);
  const [loadingAmenities, setLoadingAmenities] = useState(false);

  // Form fields
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [location, setLocation] = useState("");
  const [recruiterEmail, setRecruiterEmail] = useState("");
  const [status, setStatus] = useState("DRAFT");
  const [salary, setSalary] = useState("");
  const [employmentType, setEmploymentType] = useState("Full-time");
  const [responsibilities, setResponsibilities] = useState("");
  const [qualifications, setQualifications] = useState("");
  const [requirements, setRequirements] = useState("");
  const [niceToHave, setNiceToHave] = useState("");
  const [aboutCompany, setAboutCompany] = useState("");
  const [companySize, setCompanySize] = useState("");
  const [industry, setIndustry] = useState("");
  const [founded, setFounded] = useState("");
  const [website, setWebsite] = useState("");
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
  const [amenities, setAmenities] = useState<LocationAmenities>({});
  const [amenitiesError, setAmenitiesError] = useState<string | null>(null);

  // Fetch job data
  useEffect(() => {
    async function fetchJob() {
      const token = localStorage.getItem("jwt");
      setLoadingJob(true);
      try {
        const res = await fetch(`/api/public/jobs/${id}`, {
          headers: { Authorization: `Bearer ${token || ""}` },
          credentials: "include", // ensure httpOnly cookie (jwt) is sent if present
        });
        if (!res.ok) {
          setError("Failed to load job");
          return;
        }
        const data = await res.json();
        const j = data.job;
        setJob(j);

        setTitle(j.title || "");
        setDescription(j.description || "");
        setLocation(j.location || "");
        setRecruiterEmail(j.recruiterEmail || "");
        setStatus(j.status || "DRAFT");
        setSalary(j.salary || "");
        setEmploymentType(j.employmentType || "Full-time");
        setResponsibilities(j.responsibilities || "");
        setQualifications(j.qualifications || "");
        setRequirements(j.requirements || "");
        setNiceToHave(j.niceToHave || "");
        setAboutCompany(j.aboutCompany || "");
        setCompanySize(j.companySize || "");
        setIndustry(j.industry || "");
        setFounded(j.founded || "");
        setWebsite(j.website || "");
        setMissionValues(j.missionValues || "");
        setJobSetting(j.jobSetting || "");

        if (j.expiryDate) {
          const d = new Date(j.expiryDate);
          const formatted = d.toISOString().split("T")[0];
          setExpiryDate(formatted);
        }

        if (j.benefitsList && Array.isArray(j.benefitsList)) {
          setBenefitsList(j.benefitsList);
        }

        if (j.coverImageUrl) setCoverPreview(j.coverImageUrl);
        if (j.missionImageUrl) setMissionPreview(j.missionImageUrl);
      } catch (err) {
        console.error("Fetch job error:", err);
        setError("Failed to load job");
      } finally {
        setLoadingJob(false);
      }
    }

    fetchJob();
  }, [id]);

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
          headers: { Authorization: `Bearer ${token}` },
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
      formData.append("benefitsList", JSON.stringify(benefitsList));
      if (coverImage) formData.append("coverImage", coverImage);
      if (missionImage) formData.append("missionImage", missionImage);

      const res = await fetch(`/api/public/jobs/${id}`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token || ""}`,
        },
        credentials: "include",
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data?.error ?? "Failed to update job");
        setLoading(false);
        return;
      }

      router.push("/dashboard/jobs");
    } catch (err) {
      setError("An error occurred while updating the job");
      setLoading(false);
      console.error("Job update error:", err);
    }
  }

  if (loadingJob) {
    return (
      <div className="min-h-screen p-4 bg-muted flex items-center justify-center">
        <p>Loading job...</p>
      </div>
    );
  }

  if (!job) {
    return (
      <div className="min-h-screen p-4 bg-muted flex items-center justify-center">
        <p>Job not found</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen p-4 bg-muted">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Edit Job Posting</h1>
            <p className="text-muted-foreground mt-1">
              Update the details for: {job.title}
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
                Upload a new wide image or keep existing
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
                Upload a new square image or keep existing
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
                  placeholder="• Lead development of new features&#10;• Collaborate with cross-functional teams"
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
                  placeholder="• 5+ years of software development experience"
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
                  placeholder="Technical skills and tools required..."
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
                  placeholder="• Experience with GraphQL"
                />
              </div>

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
                  placeholder="Describe your company's mission, culture..."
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
                    placeholder="e.g., Technology, Healthcare"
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

          {/* Location Amenities */}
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
                    <h3 className="font-semibold mb-2">Outdoor Activities</h3>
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
                    <h3 className="font-semibold mb-2">Shopping</h3>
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
                    <h3 className="font-semibold mb-2">Food & Drink</h3>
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
                    <h3 className="font-semibold mb-2">Home & Living</h3>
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
                    <h3 className="font-semibold mb-2">Education</h3>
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
              {loading ? "Updating..." : "Update Job Posting"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
