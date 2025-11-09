// Usage: node scripts/verify-login-token.js <email> <password>
// Make sure your .env is set (or set BASE_URL/JWT_SECRET env vars for this run)

const [,, email, password] = process.argv;
if (!email || !password) {
  console.error("Usage: node scripts/verify-login-token.js <email> <password>");
  process.exit(1);
}

const BASE_URL = process.env.BASE_URL || "http://localhost:3000";
const ENDPOINT = `${BASE_URL.replace(/\/$/, "")}/api/auth/login`;

(async () => {
  try {
    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const text = await res.text();
    let body;
    try { body = JSON.parse(text); } catch { body = text; }

    console.log("HTTP status:", res.status);
    console.log("Response body:", body);

    if (!body || !body.token) {
      console.error("No token in response. Copy full response above and paste it in the chat.");
      process.exit(2);
    }

    const token = body.token;
    console.log("Token (first 200 chars):", token.slice(0,200));
    // inspect JWT format
    if (token.split(".").length !== 3) {
      console.error("Token does not look like a JWT (missing 3 parts).");
      process.exit(2);
    }

    // decode payload (no verification)
    const payloadB64 = token.split(".")[1];
    const b64 = payloadB64.replace(/-/g,"+").replace(/_/g,"/");
    const padded = b64 + "===".slice((b64.length + 3) % 4);
    const payloadJson = Buffer.from(padded, "base64").toString("utf8");
    console.log("Decoded payload:", JSON.parse(payloadJson));

    // verify signature if JWT_SECRET provided
    const jwtSecret = process.env.JWT_SECRET;
    if (!jwtSecret) {
      console.warn("JWT_SECRET not provided in env; skipping signature verification.");
      process.exit(0);
    }
    const jwt = require("jsonwebtoken");
    try {
      const verified = jwt.verify(token, jwtSecret);
      console.log("Signature valid. Verified payload:", verified);
    } catch (err) {
      console.error("Signature verification failed:", err.message);
      process.exit(3);
    }
  } catch (err) {
    console.error("Request failed:", err);
    process.exit(4);
  }
})();