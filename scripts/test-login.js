// Usage: node scripts/test-login.js <email> <password>
// Example: node scripts/test-login.js admin@acme.test P@ssw0rd

const [ , , email, password] = process.argv;

if (!email || !password) {
  console.error("Usage: node scripts/test-login.js <email> <password>");
  process.exit(1);
}

const BASE_URL = process.env.BASE_URL || "http://localhost:3000";
const ENDPOINT = `${BASE_URL.replace(/\/$/, "")}/api/auth/login`;

(async () => {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);

    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
      signal: controller.signal,
    });

    clearTimeout(timeout);

    const text = await res.text();
    let json;
    try { json = JSON.parse(text); } catch { json = text; }

    console.log("request:", ENDPOINT);
    console.log("status:", res.status);
    console.log("body:", typeof json === "string" ? json : JSON.stringify(json, null, 2));
  } catch (err) {
    if (err.name === "AbortError") {
      console.error("Request timed out. Is the dev server running?");
    } else if (err.cause && err.cause.code === "ECONNREFUSED") {
      console.error("Connection refused. Start dev server (npm run dev) and try again.");
    } else {
      console.error("Request failed:", err);
    }
    process.exit(2);
  }
})();