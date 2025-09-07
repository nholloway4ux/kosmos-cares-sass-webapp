"use client";
import { signIn } from "next-auth/react";
import { useState } from "react";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const res = await signIn("credentials", { email, password, redirect: false });
    if (res?.error) alert("Invalid login");
    else window.location.href = "/dashboard";
  }

  return (
    <div className="min-h-screen grid place-items-center p-6">
      <form onSubmit={onSubmit} className="w-full max-w-sm space-y-4 border rounded-xl p-6">
        <h1 className="text-xl font-semibold">HR Login</h1>
        <input className="w-full border rounded px-3 py-2" placeholder="Email" onChange={(e)=>setEmail(e.target.value)} />
        <input className="w-full border rounded px-3 py-2" type="password" placeholder="Password" onChange={(e)=>setPassword(e.target.value)} />
        <button className="w-full bg-blue-600 text-white rounded py-2">Sign in</button>
      </form>
    </div>
  );
}
