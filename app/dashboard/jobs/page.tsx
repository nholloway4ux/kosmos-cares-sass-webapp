"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface Job {
  id: string;
  title: string;
  status: string;
  createdAt: string;
  slug: string;
}

export default function JobsPage() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const token = localStorage.getItem("jwt");
    if (!token) {
      setError("Not authenticated");
      return;
    }
    fetch("/api/public/jobs", { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => r.json())
      .then((d: { jobs?: Job[] }) => {
        setJobs(Array.isArray(d.jobs) ? d.jobs : []);
      })
      .catch(() => setError("Failed to load"));
  }, []);

  return (
    <div className="p-4 min-h-screen bg-muted">
      <div className="max-w-4xl mx-auto">
        <div className="flex justify-between items-center mb-4">
          <h1 className="text-2xl font-bold">Jobs</h1>
          <div className="flex items-center gap-3">
            <Link href="/dashboard/team">
              <Button variant="outline">Team</Button>
            </Link>
            <Link href="/dashboard/jobs/new">
              <Button>Create job</Button>
            </Link>
          </div>
        </div>

        {error && <p className="text-red-600">{error}</p>}

        <div className="space-y-3">
          {jobs.map((j) => (
            <Card key={j.id}>
              <CardHeader>
                <CardTitle>{j.title}</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-sm">Status: {j.status}</div>
                <div className="text-sm">
                  Created: {new Date(j.createdAt).toLocaleString()}
                </div>
                <div className="mt-2">
                  <a
                    href={`/jobs/${j.slug}`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-blue-600 hover:underline"
                  >
                    Public listing
                  </a>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}
