"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import Link from "next/link";

export default function DemoJobPage() {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [location, setLocation] = useState("");
  const [requirements, setRequirements] = useState("");
  const [showPreview, setShowPreview] = useState(false);
  const router = useRouter();

  function handlePreview(e: React.FormEvent) {
    e.preventDefault();
    setShowPreview(true);
  }

  function handleBack() {
    setShowPreview(false);
  }

  if (showPreview) {
    return (
      <div className="min-h-screen bg-muted p-4">
        <div className="max-w-4xl mx-auto space-y-4">
          <Alert variant="warning">
            <AlertTitle>Demo Preview Mode</AlertTitle>
            <AlertDescription>
              This is a preview of how your job posting would appear. Upgrade
              your subscription to publish real job listings.
            </AlertDescription>
          </Alert>

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-3xl">{title}</CardTitle>
                  <CardDescription className="text-base mt-2">
                    Your Company • {location}
                  </CardDescription>
                </div>
                <Button variant="outline" onClick={handleBack}>
                  Back to Edit
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              <div>
                <h3 className="font-semibold mb-2">Job Description</h3>
                <div className="prose max-w-none whitespace-pre-wrap">
                  {description}
                </div>
              </div>

              {requirements && (
                <div>
                  <h3 className="font-semibold mb-2">Requirements</h3>
                  <div className="prose max-w-none whitespace-pre-wrap">
                    {requirements}
                  </div>
                </div>
              )}

              <div className="pt-4 border-t">
                <h3 className="font-semibold mb-4">Application Form (Demo)</h3>
                <div className="space-y-3">
                  <Input placeholder="Full Name" disabled />
                  <Input placeholder="Email" disabled />
                  <Input placeholder="Phone" disabled />
                  <div className="border-2 border-dashed rounded p-4 text-center text-muted-foreground">
                    Resume upload (disabled in demo)
                  </div>
                  <Button className="w-full" disabled>
                    Submit Application (Demo)
                  </Button>
                </div>
              </div>

              <Alert>
                <AlertTitle>Want to publish this for real?</AlertTitle>
                <AlertDescription>
                  <Link
                    href="/onboarding/subscription"
                    className="underline font-medium"
                  >
                    Upgrade your subscription
                  </Link>{" "}
                  to create and publish real job listings that accept
                  applications.
                </AlertDescription>
              </Alert>
            </CardContent>
          </Card>

          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={() => router.push("/dashboard/home")}
            >
              Back to Dashboard
            </Button>
            <Link href="/onboarding/subscription">
              <Button>Upgrade to Publish</Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen p-4 bg-muted">
      <div className="max-w-3xl mx-auto space-y-4">
        <Alert variant="warning">
          <AlertTitle>Demo Mode</AlertTitle>
          <AlertDescription>
            Create a demo job posting to see how it works. Upgrade to publish
            real jobs.
          </AlertDescription>
        </Alert>

        <Card>
          <CardHeader>
            <CardTitle>Create Demo Job Posting</CardTitle>
            <CardDescription>
              Fill out the form to see a preview of your job listing
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handlePreview} className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">
                  Job Title *
                </label>
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Senior Software Engineer"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">
                  Location *
                </label>
                <Input
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="e.g. Remote, San Francisco, CA"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">
                  Job Description *
                </label>
                <textarea
                  className="w-full border rounded p-3 min-h-[200px]"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe the role, responsibilities, and what makes your company great..."
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">
                  Requirements
                </label>
                <textarea
                  className="w-full border rounded p-3 min-h-[150px]"
                  value={requirements}
                  onChange={(e) => setRequirements(e.target.value)}
                  placeholder="List qualifications, skills, and experience needed..."
                />
              </div>

              <div className="flex gap-2 pt-4">
                <Button type="submit" className="flex-1">
                  Preview Job Listing
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => router.push("/dashboard/home")}
                >
                  Cancel
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
