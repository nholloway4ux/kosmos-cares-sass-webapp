"use client";
import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";

interface TeamMember {
  id: string;
  email: string;
  role: "ADMIN" | "EDITOR" | "VIEWER";
  createdAt: string;
}

export default function TeamManagementPage() {
  const router = useRouter();
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [newEmail, setNewEmail] = useState("");
  const [newRole, setNewRole] = useState<"EDITOR" | "VIEWER">("EDITOR");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [userRole, setUserRole] = useState<string | null>(null);

  const loadTeam = useCallback(async () => {
    try {
      const token = localStorage.getItem("jwt");
      if (!token) {
        router.push("/login");
        return;
      }

      // Decode to check role
      const payload = JSON.parse(atob(token.split(".")[1]));
      setUserRole(payload.role);

      if (payload.role !== "ADMIN") {
        setError("Only admins can manage team members");
        return;
      }

      const res = await fetch("/api/team/members", {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.ok) {
        const data = await res.json();
        setMembers(data.members || []);
      }
    } catch {
      // error object unused — set a friendly message
      setError("Failed to load team");
    }
  }, [router]);

  useEffect(() => {
    loadTeam();
  }, [loadTeam]);

  async function inviteMember(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const token = localStorage.getItem("jwt");
      const res = await fetch("/api/team/invite", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ email: newEmail, role: newRole }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setNewEmail("");
      await loadTeam();
    } catch (err: unknown) {
      // Narrow unknown to Error for a message; fallback to a string representation otherwise.
      if (err instanceof Error) {
        setError(err.message || "Failed to invite member");
      } else {
        setError(String(err) || "Failed to invite member");
      }
    } finally {
      setLoading(false);
    }
  }

  async function removeMember(memberId: string) {
    if (!confirm("Remove this team member?")) return;

    try {
      const token = localStorage.getItem("jwt");
      const res = await fetch(`/api/team/members/${memberId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.ok) {
        await loadTeam();
      }
    } catch {
      setError("Failed to remove member");
    }
  }

  if (userRole && userRole !== "ADMIN") {
    return (
      <div className="min-h-screen p-4 bg-muted">
        <Alert variant="destructive">
          <AlertDescription>
            Only admins can access team management.
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  return (
    <div className="min-h-screen p-4 bg-muted">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-3xl font-bold">Team Management</h1>
          <Button
            variant="outline"
            onClick={() => router.push("/dashboard/home")}
          >
            Back to Dashboard
          </Button>
        </div>

        {/* Invite Form */}
        <Card>
          <CardHeader>
            <CardTitle>Invite Team Member</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={inviteMember} className="space-y-4">
              <div className="grid md:grid-cols-3 gap-4">
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium mb-1">
                    Email Address
                  </label>
                  <Input
                    type="email"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    placeholder="colleague@example.com"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Role</label>
                  <select
                    value={newRole}
                    onChange={(e) =>
                      setNewRole(e.target.value as "EDITOR" | "VIEWER")
                    }
                    className="w-full border rounded p-2"
                  >
                    <option value="EDITOR">Editor</option>
                    <option value="VIEWER">Viewer</option>
                  </select>
                </div>
              </div>
              <Button type="submit" disabled={loading}>
                {loading ? "Inviting..." : "Send Invite"}
              </Button>
              {error && <p className="text-red-600 text-sm">{error}</p>}
            </form>
          </CardContent>
        </Card>

        {/* Team Members List */}
        <Card>
          <CardHeader>
            <CardTitle>Team Members ({members.length})</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {members.map((member) => (
                <div
                  key={member.id}
                  className="flex items-center justify-between p-3 border rounded hover:bg-muted/50"
                >
                  <div>
                    <p className="font-medium">{member.email}</p>
                    <p className="text-sm text-muted-foreground">
                      Added {new Date(member.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge
                      variant={
                        member.role === "ADMIN"
                          ? "default"
                          : member.role === "EDITOR"
                            ? "secondary"
                            : "outline"
                      }
                    >
                      {member.role}
                    </Badge>
                    {member.role !== "ADMIN" && (
                      <Button
                        variant="destructive"
                        size="sm"
                        onClick={() => removeMember(member.id)}
                      >
                        Remove
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
