// import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function Home() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-muted p-8">
      <header className="w-full max-w-3xl mb-8">
        <h1 className="text-3xl font-bold text-center">Job Saas Platform</h1>
      </header>

      <main className="w-full max-w-md">
        <div className="flex flex-col gap-4">
          <Link href="/login">
            <Button className="w-full">Login</Button>
          </Link>
          <Link href="/signup">
            <Button variant="outline" className="w-full">
              Sign up
            </Button>
          </Link>
        </div>
      </main>

      <footer className="w-full max-w-3xl mt-12 text-center text-sm text-muted-foreground">
        <p>Welcome:- Sign in or create an account to manage job postings.</p>
      </footer>
    </div>
  );
}
