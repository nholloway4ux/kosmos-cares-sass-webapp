"use client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function DashboardHome() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-muted p-4">
      <Card className="w-full max-w-3xl">
        <CardHeader>
          <CardTitle>Dashboard Home</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="mb-4">Welcome to the dashboard.</p>
          <div className="flex gap-2">
            <Button>Open Candidates</Button>
            <Button variant="secondary">Organization Settings</Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}