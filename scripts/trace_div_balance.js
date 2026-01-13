const fs = require("fs");
const path = "app/dashboard/jobs/new/page.tsx";
const src = fs.readFileSync(path, "utf8");
const lines = src.split("\n");
let balance = 0;
for (let i = 0; i < lines.length; i++) {
  const line = lines[i];
  const opens = (line.match(/<div(\s|>)/g) || []).length;
  const closes = (line.match(/<\/div>/g) || []).length;
  const prev = balance;
  balance += opens - closes;
  if (balance !== prev) {
    console.log(
      `line ${i + 1}: opens=${opens} closes=${closes} balance=${balance}`
    );
  }
  if (balance < 0) {
    console.log("Negative balance at line", i + 1, "-- context:");
    const start = Math.max(0, i - 20);
    for (let j = start; j <= Math.min(lines.length - 1, i + 2); j++) {
      console.log((j + 1).toString().padStart(4, " ") + ": " + lines[j]);
    }
    process.exit(1);
  }
}
console.log("final balance", balance);
