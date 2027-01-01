export default { oxc: { jsx: { runtime: "automatic", importSource: "preact" } }, build: { target: "es2022", rollupOptions: { input: ["index.html", "privacy.html"] } }, server: { port: 5177 } };
