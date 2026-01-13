const fs = require("fs");
const path = "app/dashboard/jobs/new/page.tsx";
const src = fs.readFileSync(path, "utf8");
const lines = src.split("\n");
const tags = ["div"];
for (const tag of tags) {
  const stack = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    // count openings like <div or <div class= etc but ignore </div>
    const opens = (line.match(new RegExp(`<${tag}(\\s|>)`, "g")) || []).length;
    const closes = (line.match(new RegExp(`</${tag}>`, "g")) || []).length;
    for (let j = 0; j < opens; j++) stack.push({ line: i + 1 });
    for (let j = 0; j < closes; j++) {
      if (stack.length === 0) {
        console.log(`Unmatched closing </${tag}> at line ${i + 1}`);
        process.exit(1);
      }
      stack.pop();
    }
  }
  if (stack.length > 0) {
    console.log(
      `Unmatched <${tag}> openings: ${stack.length}, first unclosed at line ${stack[0].line}`
    );
  } else {
    console.log(`<${tag}> balanced`);
  }
}
