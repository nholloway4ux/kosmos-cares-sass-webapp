"use client";
import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface Job {
  id: string;
  title: string;
  slug: string;
  status: string;
  createdAt: string;
  recruiterEmail: string | null;
  location: string;
}

interface PaginationData {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export default function JobsPage() {
  const router = useRouter();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [pagination, setPagination] = useState<PaginationData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);

  const fetchJobs = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const token = localStorage.getItem("jwt");
      const query = new URLSearchParams({
        page: page.toString(),
        limit: "10",
        ...(statusFilter !== "ALL" && { status: statusFilter }),
      });

      const res = await fetch(`/api/public/jobs?${query}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Failed to fetch jobs");
        return;
      }

      setJobs(data.jobs);
      setPagination(data.pagination);
    } catch (err) {
      setError("An error occurred while fetching jobs");
      console.error("Fetch error:", err);
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter]);

  useEffect(() => {
    fetchJobs();
  }, [fetchJobs]);

  async function handleDelete(jobId: string) {
    const token = localStorage.getItem("jwt");

    try {
      const res = await fetch(`/api/public/jobs/${jobId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) {
        setError("Failed to delete job");
        return;
      }

      setDeleteConfirm(null);
      fetchJobs();
    } catch (err) {
      setError("An error occurred while deleting the job");
      console.error("Delete error:", err);
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case "PUBLISHED":
        return "bg-green-100 text-green-800";
      case "DRAFT":
        return "bg-yellow-100 text-yellow-800";
      case "CLOSED":
        return "bg-gray-100 text-gray-800";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  return (
    <div className="min-h-screen p-6 bg-muted">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Job Postings</h1>
            <p className="text-muted-foreground mt-1">
              Manage and view all your job postings
            </p>
          </div>
          <Button onClick={() => router.push("/dashboard/jobs/new")}>
            Create New Job
          </Button>
        </div>

        {/* Filters */}
        <Card>
          <CardContent className="pt-6">
            <div className="flex gap-2">
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                className="border rounded-md p-2 bg-background"
              >
                <option value="ALL">All Status</option>
                <option value="PUBLISHED">Published</option>
                <option value="DRAFT">Draft</option>
                <option value="CLOSED">Closed</option>
              </select>
            </div>
          </CardContent>
        </Card>

        {/* Error Message */}
        {error && (
          <Card className="border-red-200 bg-red-50">
            <CardContent className="pt-6">
              <p className="text-red-600">{error}</p>
            </CardContent>
          </Card>
        )}

        {/* Jobs Table */}
        <Card>
          <CardHeader>
            <CardTitle>
              {pagination ? `Jobs (${pagination.total} total)` : "Jobs"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <p className="text-center py-8">Loading jobs...</p>
            ) : jobs.length === 0 ? (
              <p className="text-center py-8 text-muted-foreground">
                No jobs found
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b">
                      <th className="text-left py-3 px-4">Title</th>
                      <th className="text-left py-3 px-4">Location</th>
                      <th className="text-left py-3 px-4">Status</th>
                      <th className="text-left py-3 px-4">Created</th>
                      <th className="text-left py-3 px-4">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {jobs.map((job) => (
                      <tr key={job.id} className="border-b hover:bg-muted/50">
                        <td className="py-3 px-4 font-medium">{job.title}</td>
                        <td className="py-3 px-4">{job.location}</td>
                        <td className="py-3 px-4">
                          <Badge className={getStatusColor(job.status)}>
                            {job.status}
                          </Badge>
                        </td>
                        <td className="py-3 px-4 text-sm text-muted-foreground">
                          {new Date(job.createdAt).toLocaleDateString()}
                        </td>
                        <td className="py-3 px-4 flex gap-2 items-center">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              router.push(`/dashboard/jobs/${job.id}/edit`)
                            }
                          >
                            Edit
                          </Button>

                          {job.status === "DRAFT" ? (
                            // Show Preview only if user is authenticated
                            localStorage.getItem("jwt") ? (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() =>
                                  window.open(`/jobs/${job.slug}`, "_blank")
                                }
                              >
                                Preview
                              </Button>
                            ) : null
                          ) : job.status === "PUBLISHED" ? (
                            <>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() =>
                                  window.open(`/jobs/${job.slug}`, "_blank")
                                }
                              >
                                View
                              </Button>

                              <Button
                                size="sm"
                                variant="outline"
                                onClick={async () => {
                                  try {
                                    const url = `${window.location.origin}/jobs/${job.slug}`;
                                    if (
                                      navigator.clipboard &&
                                      navigator.clipboard.writeText
                                    ) {
                                      await navigator.clipboard.writeText(url);
                                      // lightweight feedback
                                      window.alert("Link copied to clipboard");
                                    } else {
                                      // fallback: prompt with the url, user can copy

                                      window.prompt("Copy link:", url);
                                    }
                                  } catch (err) {
                                    console.error("Copy failed:", err);

                                    window.prompt(
                                      "Copy link (fallback):",
                                      `${window.location.origin}/jobs/${job.slug}`
                                    );
                                  }
                                }}
                              >
                                Share
                              </Button>
                            </>
                          ) : (
                            // For other statuses show View but open in new tab (optional)
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                window.open(`/jobs/${job.slug}`, "_blank")
                              }
                            >
                              View
                            </Button>
                          )}

                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => setDeleteConfirm(job.id)}
                          >
                            Delete
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Pagination */}
        {pagination && pagination.totalPages > 1 && (
          <div className="flex justify-center gap-2">
            <Button
              variant="outline"
              disabled={page === 1}
              onClick={() => setPage(page - 1)}
            >
              Previous
            </Button>
            <span className="flex items-center px-4">
              Page {page} of {pagination.totalPages}
            </span>
            <Button
              variant="outline"
              disabled={page === pagination.totalPages}
              onClick={() => setPage(page + 1)}
            >
              Next
            </Button>
          </div>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      {deleteConfirm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <Card className="w-full max-w-md">
            <CardHeader>
              <CardTitle>Confirm Delete</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p>Are you sure you want to delete this job posting?</p>
              <div className="flex gap-2 justify-end">
                <Button
                  variant="outline"
                  onClick={() => setDeleteConfirm(null)}
                >
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  onClick={() => handleDelete(deleteConfirm)}
                >
                  Delete
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
