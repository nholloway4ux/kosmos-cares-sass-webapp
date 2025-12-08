"use client";
import React, { useState, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";

interface JobDetail {
  id: string;
  title: string;
  description: string;
  location: string;
  salary?: string;
  employmentType?: string;
  jobSetting?: string;
  responsibilities?: string;
  qualifications?: string;
  niceToHave?: string;
  requirements?: string;
  aboutCompany?: string;
  companySize?: string;
  industry?: string;
  founded?: string;
  website?: string;
  missionValues?: string;
  coverImageUrl?: string;
  missionImageUrl?: string;
  benefitsList?: Array<{ heading: string; subheading: string; icon?: string }>;
  organization: {
    id: string;
    name: string;
  };
}

interface AmenityItem {
  name: string;
  description?: string;
  image?: string;
}

interface CityImage {
  url: string;
  alt: string;
}

interface LocationAmenities {
  cityImages?: CityImage[];
  outdoor?: AmenityItem[];
  shopping?: AmenityItem[];
  foodDrink?: AmenityItem[];
  home?: AmenityItem[];
  education?: AmenityItem[];
}

// -- Demo data (pre-processed) --
const demoJob: JobDetail = {
  id: "demo-job-1",
  title: "General Surgeon, Partnership Opportunity",
  description:
    "We are seeking a seasoned General Surgeon to join our partnership team. This role combines clinical excellence with leadership in a collaborative environment. The ideal candidate will have broad operative experience, strong communication skills, and a passion for mentoring.",
  location: "Whitby, Ontario, Canada",
  salary: "$180,000 - $240,000",
  employmentType: "Full-time",
  jobSetting: "In-person",
  responsibilities:
    "• Perform a wide range of general surgical procedures\n• Mentor junior surgeons and contribute to educational programs\n• Participate in on-call rotation and multidisciplinary meetings",
  qualifications:
    "• Medical degree and completed surgical residency\n• Active license to practice in the province\n• Minimum 3 years post-residency experience",
  aboutCompany:
    "Whitby Health Associates is a community-driven healthcare organization focused on patient-centered care and clinical excellence. We invest in our staff and provide a supportive environment for career growth.",
  missionValues:
    "We prioritize quality, compassion, and continuous improvement. Our mission is to deliver exceptional care while supporting the wellbeing and development of our staff.",
  coverImageUrl:
    "https://images.unsplash.com/photo-1526256262350-7da7584cf5eb?q=80&w=1600&auto=format&fit=crop&ixlib=rb-4.0.3&s=0b8b4f6b1acfb4509a869e6b5b5b4d6f",
  missionImageUrl:
    "https://images.unsplash.com/photo-1542744173-8e7e53415bb0?q=80&w=1200&auto=format&fit=crop&ixlib=rb-4.0.3&s=7d01d7a9cb6d6a2b4b07d4f1bfbf2f36",
  benefitsList: [
    {
      heading: "Competitive Compensation",
      subheading: "Robust salary and incentives",
    },
    {
      heading: "Comprehensive Benefits",
      subheading: "Medical, dental, vision, RRSP match",
    },
    {
      heading: "Relocation Support",
      subheading: "Assistance for moving expenses",
    },
    {
      heading: "Professional Development",
      subheading: "CME allowance and mentorship",
    },
  ],
  organization: {
    id: "demo-org-1",
    name: "Whitby Health Associates",
  },
};

const demoAmenities: LocationAmenities = {
  cityImages: [
    {
      url: "https://images.unsplash.com/photo-1505765055757-72f4f7f9d9d1?q=80&w=1200&auto=format&fit=crop&ixlib=rb-4.0.3&s=8b2f9b2d1b8a5c31f3d2f2b4b6c1a3d5",
      alt: "Whitby - Waterfront Park",
    },
    {
      url: "https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?q=80&w=1200&auto=format&fit=crop&ixlib=rb-4.0.3&s=ad8f9f0e2c7f8fd5b1a1b2c3d4e5f6a7",
      alt: "Whitby - Downtown Streets",
    },
    {
      url: "https://images.unsplash.com/photo-1529333166437-7750a6dd5a70?q=80&w=1200&auto=format&fit=crop&ixlib=rb-4.0.3&s=3e8d3b2b5b7d4a9a1c2b3d4e5f6a7b8c",
      alt: "Whitby - Community Gardens",
    },
  ],
  outdoor: [
    {
      name: "Lakefront Trails",
      description: "Scenic trails along the lake",
      image: "",
    },
    {
      name: "North Shore Park",
      description: "Family-friendly green space",
      image: "",
    },
    { name: "Hiking Routes", description: "Trails for all levels", image: "" },
  ],
  shopping: [
    {
      name: "Downtown Market",
      description: "Local vendors and boutiques",
      image: "",
    },
    {
      name: "Artisan Shops",
      description: "Crafts and local makers",
      image: "",
    },
  ],
  foodDrink: [
    { name: "Harbour Café", description: "Local coffee and brunch", image: "" },
    { name: "Bistro North", description: "Contemporary dining", image: "" },
    { name: "The Fish House", description: "Seafood favorites", image: "" },
  ],
  home: [
    {
      name: "Downtown Living",
      description: "Condos and walkable neighborhoods",
      image: "",
    },
    {
      name: "Family Suburbs",
      description: "Quiet neighborhoods and parks",
      image: "",
    },
  ],
  education: [
    {
      name: "Whitby College",
      description: "Post-secondary options",
      image: "",
    },
    {
      name: "Community Learning Center",
      description: "Adult education programs",
      image: "",
    },
  ],
};

// ApplyModal is copied exactly from the public page (keeps real apply behavior).
function ApplyModal({
  open,
  onClose,
  jobTitle,
  slug,
}: {
  open: boolean;
  onClose: () => void;
  jobTitle: string;
  slug: string;
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setName("");
      setEmail("");
      setPhone("");
      setResumeFile(null);
      setMessage(null);
      setSubmitting(false);
    }
  }, [open]);

  const handleResumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0] ?? null;
    setResumeFile(f);
  };

  const validateFile = (file?: File | null) => {
    if (!file) return false;
    const allowedExt = [".pdf", ".docx"];
    const name = file.name || "";
    const lower = name.toLowerCase();
    return allowedExt.some((ext) => lower.endsWith(ext));
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setMessage(null);

    if (!name || !email || !phone) {
      setMessage("Please provide name, email, and phone.");
      setSubmitting(false);
      return;
    }

    if (!resumeFile) {
      setMessage("Please attach your resume (.pdf or .docx).");
      setSubmitting(false);
      return;
    }

    if (!validateFile(resumeFile)) {
      setMessage("Resume must be a .pdf or .docx file.");
      setSubmitting(false);
      return;
    }

    try {
      const formData = new FormData();
      formData.append("name", name);
      formData.append("email", email);
      formData.append("phone", phone);
      formData.append("resume", resumeFile);

      // Use the same API path as the public page; in demo you can keep this or
      // change to simulated endpoint. Keeping it allows a realistic test if you want.
      const res = await fetch(
        `/api/public/jobs/${encodeURIComponent(slug)}/apply`,
        {
          method: "POST",
          body: formData,
        }
      );

      const data = await res.json();
      if (!res.ok) {
        setMessage(data?.error || "Submission failed");
      } else {
        if (data?.warning) {
          setMessage("Saved, but failed to send email.");
        } else {
          setMessage("Application submitted. Thank you!");
        }
        setTimeout(() => {
          onClose();
        }, 1300);
      }
    } catch (err) {
      console.error("Submit error:", err);
      setMessage("Failed to submit application.");
    } finally {
      setSubmitting(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/50" onClick={onClose}></div>
      <div className="relative bg-white rounded-xl shadow-2xl max-w-xl w-full p-6 z-10">
        <h3 className="text-2xl font-bold mb-2">Apply for: {jobTitle}</h3>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700">
              Full name
            </label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 block w-full border rounded-md p-2"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">
              Email
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 block w-full border rounded-md p-2"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">
              Phone
            </label>
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="mt-1 block w-full border rounded-md p-2"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">
              Resume (.pdf or .docx)
            </label>
            <input
              type="file"
              accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              onChange={handleResumeChange}
              className="mt-1"
              required
            />
          </div>

          {message && <div className="text-sm text-gray-700">{message}</div>}

          <div className="flex gap-3 justify-end">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-md border"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 bg-[#0a2540] text-white rounded-md"
            >
              {submitting ? "Submitting..." : "Submit Application"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// -- Demo page component: exact UI with preprocessed data --
export default function DemoJobPage() {
  // Use demo data instead of fetching from DB
  const [job, setJob] = useState<JobDetail | null>(demoJob);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [amenities, setAmenities] = useState<LocationAmenities>(demoAmenities);

  const [applyOpen, setApplyOpen] = useState(false);

  // use same slug as identifier for apply endpoint (if you want to test apply)
  const slug = "demo-job";

  // Keep fetchAmenities signature for parity but we simply use demoAmenities
  const fetchAmenities = useCallback(async () => {
    // In demo mode we already have amenities prefilled
    setAmenities(demoAmenities);
  }, []);

  useEffect(() => {
    // No DB fetch; data is already set in state (demo)
    setLoading(false);
  }, []);

  useEffect(() => {
    if (job?.location) {
      fetchAmenities();
    }
  }, [fetchAmenities, job?.location]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0a2540]">
        <div className="text-white text-xl animate-pulse">Loading...</div>
      </div>
    );
  }

  if (error || !job) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0a2540]">
        <div className="text-white text-xl">{error || "Job not found"}</div>
      </div>
    );
  }

  const cityName = job.location.split(",")[0].trim();

  // From here, layout is identical to the public page, using `job` and `amenities`.
  return (
    <div className="min-h-screen bg-white">
      {/* Hero Section with Cover Image - Enhanced */}
      <div className="relative h-[600px] bg-gradient-to-br from-[#0a2540] via-[#0d3a5f] to-[#1a4d7a] overflow-hidden">
        {job.coverImageUrl && (
          <>
            <img
              src={job.coverImageUrl}
              alt="Cover"
              className="absolute inset-0 w-full h-full object-cover opacity-30"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-transparent to-black/60"></div>
          </>
        )}
        <div className="relative z-10 max-w-7xl mx-auto px-6 lg:px-8 h-full flex flex-col justify-center">
          <div className="max-w-4xl">
            <div className="inline-block px-4 py-2 bg-white/10 backdrop-blur-sm rounded-full text-white mb-6 border border-white/20">
              <span className="font-medium">Featured Opportunity</span>
            </div>
            <h1 className="text-5xl md:text-7xl font-bold mb-6 text-white leading-tight drop-shadow-lg">
              {job.title}
            </h1>
            <div className="flex items-center gap-6 mb-8 text-white/90">
              <div className="flex items-center gap-2">
                <svg
                  className="w-5 h-5"
                  fill="currentColor"
                  viewBox="0 0 20 20"
                >
                  <path
                    fillRule="evenodd"
                    d="M5.05 4.05a7 7 0 119.9 9.9L10 18.9l-4.95-4.95a7 7 0 010-9.9zM10 11a2 2 0 100-4 2 2 0 000 4z"
                    clipRule="evenodd"
                  />
                </svg>
                <span className="text-xl font-medium">{job.location}</span>
              </div>
              {job.salary && (
                <div className="flex items-center gap-2">
                  <svg
                    className="w-5 h-5"
                    fill="currentColor"
                    viewBox="0 0 20 20"
                  >
                    <path d="M8.433 7.418c.155-.103.346-.196.567-.267v1.698a2.305 2.305 0 01-.567-.267C8.07 8.34 8 8.114 8 8c0-.114.07-.34.433-.582zM11 12.849v-1.698c.22.071.412.164.567.267.364.243.433.468.433.582 0 .114-.07.34-.433.582a2.305 2.305 0 01-.567.267z" />
                    <path
                      fillRule="evenodd"
                      d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-13a1 1 0 10-2 0v.092a4.535 4.535 0 00-1.676.662C6.602 6.234 6 7.009 6 8c0 .99.602 1.765 1.324 2.246.48.32 1.054.545 1.676.662v1.941c-.391-.127-.68-.317-.843-.504a1 1 0 10-1.51 1.31c.562.649 1.413 1.076 2.353 1.253V15a1 1 0 102 0v-.092a4.535 4.535 0 001.676-.662C13.398 13.766 14 12.991 14 12c0-.99-.602-1.765-1.324-2.246A4.535 4.535 0 0011 9.092V7.151c.391.127.68.317.843.504a1 1 0 101.511-1.31c-.563-.649-1.413-1.076-2.354-1.253V5z"
                      clipRule="evenodd"
                    />
                  </svg>
                  <span className="text-xl font-medium">{job.salary}</span>
                </div>
              )}
            </div>
            <div className="flex items-center gap-4">
              <Button
                size="lg"
                onClick={() => setApplyOpen(true)}
                className="bg-white text-[#0a2540] hover:bg-gray-100 px-10 py-7 text-lg font-semibold shadow-2xl hover:shadow-xl transition-all duration-300 transform hover:scale-105"
              >
                Apply for This Position
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="bg-white text-[#0a2540] hover:bg-gray-100 px-10 py-7 text-lg font-bold shadow-2xl hover:shadow-xl transition-all duration-300 transform hover:scale-105"
              >
                Contact Us
              </Button>
            </div>
          </div>
        </div>
        {/* Wave divider */}
        <div className="absolute bottom-0 left-0 right-0">
          <svg
            viewBox="0 0 1440 120"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="w-full"
          >
            <path
              d="M0 0L60 10C120 20 240 40 360 46.7C480 53 600 47 720 43.3C840 40 960 40 1080 46.7C1200 53 1320 67 1380 73.3L1440 80V120H1380C1320 120 1200 120 1080 120C960 120 840 120 720 120C600 120 480 120 360 120C240 120 120 120 60 120H0V0Z"
              fill="white"
            />
          </svg>
        </div>
      </div>

      {/* About Section with Mission - Enhanced */}
      {(job.aboutCompany || job.missionValues) && (
        <section className="py-20 bg-white relative overflow-hidden">
          <div className="absolute top-0 right-0 w-96 h-96 bg-blue-50 rounded-full filter blur-3xl opacity-30 -mr-48 -mt-48"></div>
          <div className="max-w-7xl mx-auto px-6 lg:px-8 relative z-10">
            <div className="grid md:grid-cols-2 gap-16 items-center">
              <div className="order-2 md:order-1">
                <div className="inline-block px-4 py-1 bg-blue-100 text-[#0a2540] rounded-full text-sm font-semibold mb-4">
                  About Us
                </div>
                <h2 className="text-4xl lg:text-5xl font-bold text-[#0a2540] mb-6 leading-tight">
                  {job.organization.name}
                </h2>
                {job.aboutCompany && (
                  <p className="text-lg text-gray-700 mb-6 leading-relaxed">
                    {job.aboutCompany}
                  </p>
                )}
                {job.missionValues && (
                  <div className="mt-8 p-6 bg-gradient-to-br from-blue-50 to-indigo-50 rounded-xl border border-blue-100">
                    <h3 className="text-2xl font-bold text-[#0a2540] mb-4 flex items-center gap-3">
                      <svg
                        className="w-7 h-7"
                        fill="currentColor"
                        viewBox="0 0 20 20"
                      >
                        <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                      </svg>
                      Mission & Values
                    </h3>
                    <p className="text-gray-700 whitespace-pre-wrap leading-relaxed">
                      {job.missionValues}
                    </p>
                  </div>
                )}
              </div>
              {job.missionImageUrl && (
                <div className="order-1 md:order-2 relative group">
                  <div className="absolute inset-0 bg-gradient-to-br from-[#0a2540] to-[#1a4d7a] rounded-2xl transform rotate-3 group-hover:rotate-6 transition-transform duration-300"></div>
                  <div className="relative h-[500px] rounded-2xl overflow-hidden shadow-2xl transform -rotate-3 group-hover:rotate-0 transition-transform duration-300">
                    <img
                      src={job.missionImageUrl}
                      alt="Mission"
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Featured Opportunity Section - Enhanced */}
      <section className="py-20 bg-gradient-to-b from-gray-50 to-white">
        <div className="max-w-6xl mx-auto px-6 lg:px-8">
          <div className="text-center mb-12">
            <div className="inline-block px-4 py-1 bg-blue-100 text-[#0a25440] rounded-full text-sm font-semibold mb-4">
              <span>Position Details</span>
            </div>
            <h2 className="text-4xl lg:text-5xl font-bold text-[#0a2540]">
              What We are Looking For
            </h2>
          </div>

          <div className="bg-white rounded-2xl shadow-xl p-8 md:p-12 border border-gray-100">
            <h3 className="text-3xl font-bold text-[#0a25440] mb-8">
              {job.title}
            </h3>

            {/* Job Details Grid - Enhanced */}
            <div className="grid md:grid-cols-3 gap-6 mb-10">
              {job.employmentType && (
                <div className="p-5 bg-gradient-to-br from-blue-50 to-indigo-50 rounded-xl border border-blue-100">
                  <span className="text-sm font-semibold text-gray-500 uppercase tracking-wide">
                    Employment Type
                  </span>
                  <p className="text-lg font-bold text-[#0a2540] mt-1">
                    {job.employmentType}
                  </p>
                </div>
              )}
              {job.jobSetting && (
                <div className="p-5 bg-gradient-to-br from-blue-50 to-indigo-50 rounded-xl border border-blue-100">
                  <span className="text-sm font-semibold text-gray-500 uppercase tracking-wide">
                    Work Setting
                  </span>
                  <p className="text-lg font-bold text-[#0a2540] mt-1">
                    {job.jobSetting}
                  </p>
                </div>
              )}
              {job.salary && (
                <div className="p-5 bg-gradient-to-br from-green-50 to-emerald-50 rounded-xl border border-green-100">
                  <span className="text-sm font-semibold text-gray-500 uppercase tracking-wide">
                    Compensation
                  </span>
                  <p className="text-lg font-bold text-green-700 mt-1">
                    {job.salary}
                  </p>
                </div>
              )}
            </div>

            {/* Description */}
            {job.description && (
              <div className="mb-10 pb-10 border-b border-gray-200">
                <h4 className="text-2xl font-bold text-[#0a2540] mb-4 flex items-center gap-3">
                  <span className="w-2 h-8 bg-[#0a2540] rounded-full"></span>
                  Position Overview
                </h4>
                <p className="text-gray-700 whitespace-pre-wrap leading-relaxed text-lg">
                  {job.description}
                </p>
              </div>
            )}

            {/* Responsibilities */}
            {job.responsibilities && (
              <div className="mb-10 pb-10 border-b border-gray-200">
                <h4 className="text-2xl font-bold text-[#0a2540] mb-4 flex items-center gap-3">
                  <span className="w-2 h-8 bg-[#0a2540] rounded-full"></span>
                  Key Responsibilities
                </h4>
                <div className="text-gray-700 whitespace-pre-wrap leading-relaxed text-lg">
                  {job.responsibilities}
                </div>
              </div>
            )}

            {/* Qualifications */}
            {job.qualifications && (
              <div className="mb-10 pb-10 border-b border-gray-200">
                <h4 className="text-2xl font-bold text-[#0a2540] mb-4 flex items-center gap-3">
                  <span className="w-2 h-8 bg-[#0a2540] rounded-full"></span>
                  Required Qualifications
                </h4>
                <div className="text-gray-700 whitespace-pre-wrap leading-relaxed text-lg">
                  {job.qualifications}
                </div>
              </div>
            )}

            {/* Benefits - Enhanced */}
            {job.benefitsList && job.benefitsList.length > 0 && (
              <div className="mb-10">
                <h4 className="text-2xl font-bold text-[#0a2540] mb-6 flex items-center gap-3">
                  <span className="w-2 h-8 bg-[#0a2540] rounded-full"></span>
                  Benefits & Perks
                </h4>
                <div className="grid md:grid-cols-2 gap-5">
                  {job.benefitsList.map((benefit, idx) => (
                    <div
                      key={idx}
                      className="flex items-start gap-4 p-6 bg-gradient-to-br from-gray-50 to-blue-50 rounded-xl border border-gray-200 hover:shadow-lg transition-shadow duration-300"
                    >
                      <div className="flex-shrink-0 w-10 h-10 bg-[#0a2540] rounded-full flex items-center justify-center">
                        <svg
                          className="w-6 h-6 text-white"
                          fill="currentColor"
                          viewBox="0 0 20 20"
                        >
                          <path
                            fillRule="evenodd"
                            d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                            clipRule="evenodd"
                          />
                        </svg>
                      </div>
                      <div className="flex-1">
                        <h5 className="font-bold text-gray-900 text-lg mb-1">
                          {benefit.heading}
                        </h5>
                        <p className="text-gray-600">{benefit.subheading}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="pt-8">
              <Button
                size="lg"
                className="w-full md:w-auto bg-gradient-to-r from-[#0a2540] to-[#1a4d7a] hover:from-[#1a2540] hover:to-[#0a2540] px-12 py-7 text-lg font-semibold shadow-lg hover:shadow-xl transition-all duration-300"
                onClick={() => setApplyOpen(true)}
              >
                Apply for this Position →
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Your City is the Spotlight Section - Enhanced with Real Images */}
      <section className="py-20 bg-gradient-to-b from-white to-gray-50 relative overflow-hidden">
        <div className="absolute top-20 left-0 w-96 h-96 bg-purple-50 rounded-full filter blur-3xl opacity-30 -ml-48"></div>
        <div className="max-w-7xl mx-auto px-6 lg:px-8 relative z-10">
          <div className="text-center mb-16">
            <div className="inline-block px-4 py-1 bg-purple-100 text-purple-900 rounded-full text-sm font-semibold mb-4">
              Explore Your New Home
            </div>
            <h2 className="text-4xl md:text-6xl font-bold text-[#0a2540] mb-6">
              Your City is the Spotlight
            </h2>
            <p className="text-xl text-gray-600 max-w-3xl mx-auto leading-relaxed">
              Discover what makes {cityName} an incredible place to live, work,
              and thrive
            </p>
          </div>

          {/* City Image Grid - With Real Images */}
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-12">
            {amenities.cityImages && amenities.cityImages.length > 0
              ? amenities.cityImages.map((image: CityImage, idx: number) => (
                  <div
                    key={idx}
                    className="relative h-72 overflow-hidden rounded-2xl shadow-lg group cursor-pointer"
                  >
                    <img
                      src={image.url}
                      alt={image.alt}
                      className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent opacity-80 group-hover:opacity-90 transition-opacity duration-300"></div>
                    <div className="absolute bottom-0 left-0 right-0 p-6 transform translate-y-2 group-hover:translate-y-0 transition-transform duration-300">
                      <span className="text-white font-bold text-xl drop-shadow-lg">
                        {image.alt.split(" - ")[1] || `View ${idx + 1}`}
                      </span>
                    </div>
                  </div>
                ))
              : // Fallback if no images
                Array.from({ length: 6 }, (_, i) => (
                  <div
                    key={i}
                    className="relative h-72 overflow-hidden rounded-2xl shadow-lg bg-gradient-to-br from-blue-400 to-purple-500"
                  >
                    <div className="absolute inset-0 flex items-center justify-center">
                      <span className="text-white font-bold text-2xl">
                        {cityName}
                      </span>
                    </div>
                  </div>
                ))}
          </div>
        </div>
      </section>

      {/* Things to Do Section - Enhanced */}
      {amenities.outdoor && amenities.outdoor.length > 0 && (
        <section className="py-20 bg-white">
          <div className="max-w-7xl mx-auto px-6 lg:px-8">
            <div className="text-center mb-16">
              <div className="inline-block px-4 py-1 bg-green-100 text-green-900 rounded-full text-sm font-semibold mb-4">
                Recreation & Adventure
              </div>
              <h2 className="text-4xl md:text-5xl font-bold text-[#0a2540] mb-6">
                Things to Do
              </h2>
              <p className="text-xl text-gray-600 max-w-3xl mx-auto">
                Endless opportunities for outdoor adventure and recreation
              </p>
            </div>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {amenities.outdoor.slice(0, 6).map((item, idx) => (
                <div
                  key={idx}
                  className="relative h-80 rounded-2xl overflow-hidden shadow-xl group cursor-pointer"
                >
                  {item.image && (
                    <img
                      src={item.image}
                      alt={item.name}
                      className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-b from-transparent via-black/40 to-black/80"></div>
                  <div className="absolute inset-0 flex flex-col justify-end p-6 text-white">
                    <h3 className="text-2xl font-bold mb-2 drop-shadow-lg">
                      {item.name}
                    </h3>
                    {item.description && (
                      <p className="text-gray-200 mb-4 drop-shadow">
                        {item.description}
                      </p>
                    )}
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-fit bg-white/20 backdrop-blur-sm border-white/50 text-white hover:bg-white hover:text-[#0a2540] transition-all duration-300"
                    >
                      Learn More →
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Shopping Section - Enhanced */}
      {amenities.shopping && amenities.shopping.length > 0 && (
        <section className="py-20 bg-gradient-to-br from-blue-50 to-indigo-50">
          <div className="max-w-7xl mx-auto px-6 lg:px-8">
            <div className="text-center mb-16">
              <div className="inline-block px-4 py-1 bg-indigo-100 text-indigo-900 rounded-full text-sm font-semibold mb-4">
                Retail & Markets
              </div>
              <h2 className="text-4xl md:text-5xl font-bold text-[#0a2540] mb-6">
                Shopping in {cityName}
              </h2>
              <p className="text-xl text-gray-600 max-w-3xl mx-auto">
                From local boutiques to artisan markets, find everything you
                need
              </p>
            </div>
            <div className="grid md:grid-cols-2 gap-6">
              {amenities.shopping.map((item, idx) => (
                <div
                  key={idx}
                  className="bg-white rounded-2xl shadow-lg p-8 hover:shadow-2xl transition-all duration-300 transform hover:-translate-y-1 border border-gray-100"
                >
                  <div className="flex items-start gap-4">
                    <div className="flex-shrink-0 w-14 h-14 bg-gradient-to-br from-[#0a2540] to-[#1a4d7a] rounded-xl flex items-center justify-center">
                      <svg
                        className="w-8 h-8 text-white"
                        fill="currentColor"
                        viewBox="0 0 20 20"
                      >
                        <path d="M3 1a1 1 0 000 2h1.22l.305 1.222a.997.997 0 00.01.042l1.358 5.43-.893.892C3.74 11.846 4.632 14 6.414 14H15a1 1 0 000-2H6.414l1-1H14a1 1 0 00.894-.553l3-6A1 1 0 0017 3H6.28l-.31-1.243A1 1 0 005 1H3zM16 16.5a1.5 1.5 0 11-3 0 1.5 1.5 0 013 0zM6.5 18a1.5 1.5 0 100-3 1.5 1.5 0 000 3z" />
                      </svg>
                    </div>
                    <div className="flex-1">
                      <h3 className="text-2xl font-bold text-[#0a2540] mb-2">
                        {item.name}
                      </h3>
                      <p className="text-gray-600 text-lg">
                        {item.description ||
                          "Explore local shops and boutiques"}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Food and Drink Section - Enhanced */}
      {amenities.foodDrink && amenities.foodDrink.length > 0 && (
        <section className="py-20 bg-white">
          <div className="max-w-7xl mx-auto px-6 lg:px-8">
            <div className="text-center mb-16">
              <div className="inline-block px-4 py-1 bg-orange-100 text-orange-900 rounded-full text-sm font-semibold mb-4">
                Culinary Scene
              </div>
              <h2 className="text-4xl md:text-5xl font-bold text-[#0a2540] mb-6">
                Food & Drink
              </h2>
              <p className="text-xl text-gray-600 max-w-3xl mx-auto">
                Savor the diverse culinary landscape of {cityName}
              </p>
            </div>
            <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
              {amenities.foodDrink.slice(0, 8).map((item, idx) => (
                <div
                  key={idx}
                  className="relative h-72 rounded-2xl overflow-hidden shadow-lg group cursor-pointer"
                >
                  {item.image && (
                    <img
                      src={item.image}
                      alt={item.name}
                      className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent"></div>
                  <div className="absolute bottom-0 left-0 right-0 p-6 text-white">
                    <h3 className="font-bold text-xl mb-1 drop-shadow-lg">
                      {item.name}
                    </h3>
                    {item.description && (
                      <p className="text-sm text-gray-200 drop-shadow">
                        {item.description}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Find Your New Home Section - Enhanced */}
      {amenities.home && amenities.home.length > 0 && (
        <section className="py-20 bg-gradient-to-b from-gray-50 to-white">
          <div className="max-w-7xl mx-auto px-6 lg:px-8">
            <div className="text-center mb-16">
              <div className="inline-block px-4 py-1 bg-pink-100 text-pink-900 rounded-full text-sm font-semibold mb-4">
                Housing Options
              </div>
              <h2 className="text-4xl md:text-5xl font-bold text-[#0a2540] mb-6">
                Find Your New Home in {cityName}
              </h2>
              <p className="text-xl text-gray-600 max-w-3xl mx-auto">
                Discover neighborhoods that match your lifestyle
              </p>
            </div>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
              {amenities.home.slice(0, 6).map((item, idx) => (
                <div
                  key={idx}
                  className="bg-white rounded-2xl shadow-xl overflow-hidden hover:shadow-2xl transition-all duration-300 transform hover:-translate-y-2 border border-gray-100"
                >
                  <div className="relative h-56">
                    {item.image ? (
                      <img
                        src={item.image}
                        alt={item.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-gray-200 to-gray-300"></div>
                    )}
                    <div className="absolute top-4 right-4 bg-white px-3 py-1 rounded-full text-sm font-semibold text-[#0a2540] shadow-lg">
                      Featured
                    </div>
                  </div>
                  <div className="p-6">
                    <h3 className="text-2xl font-bold text-[#0a2540] mb-3">
                      {item.name}
                    </h3>
                    <p className="text-gray-600 mb-6 text-lg">
                      {item.description || "Available listings in the area"}
                    </p>
                    <Button
                      variant="outline"
                      className="w-full border-2 border-[#0a2540] text-[#0a2540] hover:bg-[#0a2540] hover:text-white font-semibold transition-all duration-300"
                    >
                      View Details →
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Education Section - Enhanced */}
      {amenities.education && amenities.education.length > 0 && (
        <section className="py-20 bg-white">
          <div className="max-w-7xl mx-auto px-6 lg:px-8">
            <div className="text-center mb-16">
              <div className="inline-block px-4 py-1 bg-purple-100 text-purple-900 rounded-full text-sm font-semibold mb-4">
                Learning & Growth
              </div>
              <h2 className="text-4xl md:text-5xl font-bold text-[#0a2540] mb-6">
                Education
              </h2>
              <p className="text-xl text-gray-600 max-w-3xl mx-auto">
                World-class educational institutions for all ages
              </p>
            </div>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {amenities.education.map((item, idx) => (
                <div
                  key={idx}
                  className="text-center p-8 bg-gradient-to-br from-gray-50 to-purple-50 rounded-2xl border border-purple-100 hover:shadow-lg transition-all duration-300 transform hover:-translate-y-1"
                >
                  <div className="w-20 h-20 bg-gradient-to-br from-[#0a2540] to-[#1a4d7a] rounded-full flex items-center justify-center mx-auto mb-6 shadow-lg">
                    <svg
                      className="w-10 h-10 text-white"
                      fill="currentColor"
                      viewBox="0 0 20 20"
                    >
                      <path d="M10.394 2.08a1 1 0 00-.788 0l-7 3a1 1 0 000 1.84L5.25 8.051a.999.999 0 01.356-.257l4-1.714a1 1 0 11.788 1.838L7.667 9.088l1.94.831a1 1 0 00.787 0l7-3a1 1 0 000-1.838l-7-3zM3.31 9.397L5 10.12v4.102a8.969 8.969 0 00-1.05-.174 1 1 0 01-.89-.89 11.115 11.115 0 01.25-3.762zM9.3 16.573A9.026 9.026 0 007 14.935v-3.957l1.818.78a3 3 0 002.364 0l5.508-2.361a11.026 11.026 0 01.25 3.762 1 1 0 01-.89.89 8.968 8.968 0 00-5.35 2.524 1 1 0 01-1.4 0zM6 18a1 1 0 001-1v-2.065a8.935 8.935 0 00-2-.712V17a1 1 0 001 1z" />
                    </svg>
                  </div>
                  <h3 className="text-2xl font-bold text-[#0a2540] mb-3">
                    {item.name}
                  </h3>
                  {item.description && (
                    <p className="text-gray-600 text-lg">{item.description}</p>
                  )}
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Contact/Footer CTA - Enhanced */}
      <section className="py-24 bg-gradient-to-br from-[#0a2540] via-[#0d3a5f] to-[#1a4d7a] text-white relative overflow-hidden">
        <div className="absolute inset-0 opacity-10">
          <div className="absolute top-0 left-0 w-96 h-96 bg-white rounded-full filter blur-3xl"></div>
          <div className="absolute bottom-0 right-0 w-96 h-96 bg-blue-300 rounded-full filter blur-3xl"></div>
        </div>
        <div className="max-w-4xl mx-auto px-6 lg:px-8 text-center relative z-10">
          <div className="inline-block px-4 py-1 bg-white/20 backdrop-blur-sm rounded-full text-white text-sm font-semibold mb-6">
            Ready to Start?
          </div>
          <h2 className="text-4xl md:text-6xl font-bold mb-6 leading-tight">
            Discover where staff and providers thrive
          </h2>
          <p className="text-xl md:text-2xl mb-10 opacity-90 max-w-2xl mx-auto leading-relaxed">
            Join {job.organization.name} and be part of something extraordinary
            in {cityName}
          </p>
          <div className="flex flex-col sm:flex-row gap-5 justify-center">
            <Button
              size="lg"
              onClick={() => setApplyOpen(true)}
              className="bg-white text-[#0a2540] hover:bg-gray-100 px-10 py-7 text-lg font-bold shadow-2xl hover:shadow-xl transition-all duration-300 transform hover:scale-105"
            >
              Apply Now →
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="bg-white text-[#0a2540] hover:bg-gray-100 px-10 py-7 text-lg font-bold shadow-2xl hover:shadow-xl transition-all duration-300 transform hover:scale-105"
            >
              Contact Us
            </Button>
          </div>
        </div>
      </section>

      <ApplyModal
        open={applyOpen}
        onClose={() => setApplyOpen(false)}
        jobTitle={job.title}
        slug={slug || ""}
      />
    </div>
  );
}
