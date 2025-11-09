// Usage: node scripts/test-signup.js <companyName> <subdomain> <email> <password>
// Example: node scripts/test-signup.js "Acme Inc" acme admin@acme.test P@ssw0rd

const [ , , companyName, subdomain, email, password] = process.argv;

if (!companyName || !subdomain || !email || !password) {
  console.error("Usage: node scripts/test-signup.js <companyName> <subdomain> <email> <password>");
  process.exit(1);
}

const BASE_URL = process.env.BASE_URL || "http://localhost:3000";
const ENDPOINT = `${BASE_URL.replace(/\/$/, "")}/api/auth/signup`;

(async () => {
  try {
    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ companyName, subdomain, email, password }),
    });
    const text = await res.text();
    let json;
    try { json = JSON.parse(text); } catch { json = text; }
    console.log("status:", res.status);
    console.log("body:", typeof json === "string" ? json : JSON.stringify(json, null, 2));
  } catch (err) {
    console.error("Request failed:", err);
    process.exit(2);
  }
})();