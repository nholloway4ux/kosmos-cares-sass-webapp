"use client";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";

interface JobData {
  title: string;
  description: string;
  location: string;
  salary?: string;
  employmentType?: string;
  remote: boolean;
  benefits?: string;
  responsibilities?: string;
  qualifications?: string;
  niceToHave?: string;
  aboutCompany?: string;
  companySize?: string;
  industry?: string;
  founded?: string;
  website?: string;
  organization?: {
    name: string;
    slug: string;
  };
  createdAt: string;
}

export default function PublicJobPage() {
  const params = useParams();
  const slug = params?.slug ?? "";
  const [job, setJob] = useState<JobData | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [resume, setResume] = useState<File | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/public/jobs/${slug}`)
      .then((r) => r.json())
      .then((d) => {
        setJob(d.job);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [slug]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const fd = new FormData();
    fd.append("name", name);
    fd.append("email", email);
    fd.append("phone", phone);
    if (resume) fd.append("resume", resume, resume.name);

    const res = await fetch(`/api/public/jobs/${slug}/apply`, {
      method: "POST",
      body: fd,
    });
    if (res.ok) setStatus("sent");
    else setStatus("error");
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p>Loading...</p>
      </div>
    );
  }

  if (!job) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p>Job not found</p>
      </div>
    );
  }

  const benefits = job.benefits
    ? job.benefits.split(",").map((b) => b.trim())
    : [];

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Hero Section */}
      <div className="bg-gradient-to-r from-blue-600 to-purple-600 text-white py-16">
        <div className="max-w-5xl mx-auto px-4">
          <div className="mb-4">
            <Badge variant="secondary" className="mb-2">
              {job.employmentType || "Full-time"}
            </Badge>
            {job.remote && (
              <Badge variant="secondary" className="ml-2">
                Remote
              </Badge>
            )}
          </div>
          <h1 className="text-4xl md:text-5xl font-bold mb-4">{job.title}</h1>
          <div className="flex flex-wrap gap-4 text-lg">
            <span className="flex items-center gap-2">
              <svg
                className="w-5 h-5"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
                />
              </svg>
              {job.organization?.name}
            </span>
            <span className="flex items-center gap-2">
              <svg
                className="w-5 h-5"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"
                />
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"
                />
              </svg>
              {job.location}
            </span>
            {job.salary && (
              <span className="flex items-center gap-2">
                <svg
                  className="w-5 h-5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
                {job.salary}
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 py-12">
        <div className="grid md:grid-cols-3 gap-8">
          {/* Main Content */}
          <div className="md:col-span-2 space-y-8">
            {/* About the Role */}
            <Card>
              <CardHeader>
                <CardTitle>About the Role</CardTitle>
              </CardHeader>
              <CardContent>
                <div
                  className="prose max-w-none"
                  dangerouslySetInnerHTML={{ __html: job.description }}
                />
              </CardContent>
            </Card>

            {/* Responsibilities */}
            {job.responsibilities && (
              <Card>
                <CardHeader>
                  <CardTitle>What You&apos;ll Do</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="prose max-w-none whitespace-pre-wrap">
                    {job.responsibilities}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Qualifications */}
            {job.qualifications && (
              <Card>
                <CardHeader>
                  <CardTitle>What We&apos;re Looking For</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="prose max-w-none whitespace-pre-wrap">
                    {job.qualifications}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Nice to Have */}
            {job.niceToHave && (
              <Card>
                <CardHeader>
                  <CardTitle>Nice to Have</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="prose max-w-none whitespace-pre-wrap">
                    {job.niceToHave}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Benefits */}
            {benefits.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle>Benefits & Perks</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid md:grid-cols-2 gap-4">
                    {benefits.map((benefit, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <svg
                          className="w-5 h-5 text-green-600"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M5 13l4 4L19 7"
                          />
                        </svg>
                        <span>{benefit}</span>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* About the Company */}
            {job.aboutCompany && (
              <Card>
                <CardHeader>
                  <CardTitle>About {job.organization?.name}</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="prose max-w-none whitespace-pre-wrap mb-4">
                    {job.aboutCompany}
                  </div>
                  <Separator className="my-4" />
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                    {job.industry && (
                      <div>
                        <p className="text-muted-foreground">Industry</p>
                        <p className="font-medium">{job.industry}</p>
                      </div>
                    )}
                    {job.companySize && (
                      <div>
                        <p className="text-muted-foreground">Company Size</p>
                        <p className="font-medium">
                          {job.companySize} employees
                        </p>
                      </div>
                    )}
                    {job.founded && (
                      <div>
                        <p className="text-muted-foreground">Founded</p>
                        <p className="font-medium">{job.founded}</p>
                      </div>
                    )}
                    {job.website && (
                      <div>
                        <p className="text-muted-foreground">Website</p>
                        <a
                          href={job.website}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-medium text-blue-600 hover:underline"
                        >
                          Visit
                        </a>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            )}
          </div>

          {/* Sidebar - Application Form */}
          <div className="md:col-span-1">
            <div className="sticky top-4">
              <Card>
                <CardHeader>
                  <CardTitle>Apply for this Position</CardTitle>
                </CardHeader>
                <CardContent>
                  {status === "sent" ? (
                    <div className="p-4 bg-green-50 border border-green-200 rounded text-green-800">
                      <p className="font-medium">Application Submitted!</p>
                      <p className="text-sm mt-1">
                        We&apos;ll review your application and get back to you
                        soon.
                      </p>
                    </div>
                  ) : (
                    <form onSubmit={onSubmit} className="space-y-4">
                      <div>
                        <label className="block text-sm font-medium mb-1">
                          Full Name *
                        </label>
                        <Input
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder="John Doe"
                          required
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium mb-1">
                          Email *
                        </label>
                        <Input
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="john@example.com"
                          required
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium mb-1">
                          Phone
                        </label>
                        <Input
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="+1 (555) 123-4567"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium mb-1">
                          Resume/CV *
                        </label>
                        <input
                          type="file"
                          onChange={(e) =>
                            setResume(e.target.files?.[0] ?? null)
                          }
                          accept=".pdf,.doc,.docx"
                          className="w-full text-sm"
                          required
                        />
                        <p className="text-xs text-muted-foreground mt-1">
                          PDF, DOC, or DOCX (max 5MB)
                        </p>
                      </div>
                      <Button type="submit" className="w-full">
                        Submit Application
                      </Button>
                      {status === "error" && (
                        <p className="text-red-600 text-sm">
                          Failed to send. Try again later.
                        </p>
                      )}
                    </form>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
