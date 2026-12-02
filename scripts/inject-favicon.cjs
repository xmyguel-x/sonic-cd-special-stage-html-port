const fs = require("node:fs");
const file = "index.html";
let html = fs.readFileSync(file, "utf8");

if (!html.includes("./favicon-spinner.js")) {
  const snippet = `
  <!-- Animated favicon, activated on first input. -->
  <script src="./favicon-spinner.js" data-image="./favicon.svg" data-speed="1.8" data-fps="30"></script>
  <script>
    (function () {
      function startFaviconSpin() {
        if (window.FaviconSpin && !window.FaviconSpin.isSpinning()) {
          window.FaviconSpin.start().catch(function () {});
        }
      }
      document.addEventListener("pointerdown", startFaviconSpin, { once: true, passive: true });
      document.addEventListener("keydown", startFaviconSpin, { once: true });
      document.addEventListener("visibilitychange", function () {
        if (document.hidden && window.FaviconSpin) window.FaviconSpin.stop();
      });
    })();
  </script>
`;
  if (!html.includes("</body>")) throw new Error("index.html is missing </body>");
  html = html.replace("</body>", snippet + "</body>");
  fs.writeFileSync(file, html);
  console.log("Injected animated favicon into Pages artifact.");
} else {
  console.log("Favicon spinner already present; skipping injection.");
}
