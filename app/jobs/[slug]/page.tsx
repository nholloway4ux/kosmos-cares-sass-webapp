"use client";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export default function PublicJob() {
  const params = useParams();
  const slug = params?.slug ?? "";
  const [job, setJob] = useState<any>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [resume, setResume] = useState<File | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/public/jobs/${slug}`).then((r) => r.json()).then((d) => setJob(d.job));
  }, [slug]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const fd = new FormData();
    fd.append("name", name);
    fd.append("email", email);
    fd.append("phone", phone);
    if (resume) fd.append("resume", resume, resume.name);

    const res = await fetch(`/api/public/jobs/${slug}/apply`, { method: "POST", body: fd });
    if (res.ok) setStatus("sent");
    else setStatus("error");
  }

  if (!job) return <div className="p-8">Loading…</div>;

  return (
    <div className="p-4 max-w-4xl mx-auto">
      <h1 className="text-3xl font-bold mb-2">{job.title}</h1>
      <p className="text-sm text-muted-foreground mb-6">
        {job.organization?.name ?? "Unknown"} • {job.location}
      </p>
      <div className="prose mb-8" dangerouslySetInnerHTML={{ __html: job.description }} />

      {status === "sent" ? (
        <div className="p-4 bg-green-100 rounded">Your application was sent. Thank you!</div>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4">
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Full name" required />
          <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" required />
          <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone" />
          <input type="file" onChange={(e) => setResume(e.target.files?.[0] ?? null)} required />
          <Button type="submit">Submit application</Button>
          {status === "error" && <p className="text-red-600">Failed to send. Try again later.</p>}
        </form>
      )}
    </div>
  );
}