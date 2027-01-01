// publishes the live spaces first, then the website. The account is fixed here so another sign-in on the same PC cannot publish it
import { spawnSync } from "node:child_process"; import path from "node:path";

const env = { ...process.env, CLOUDFLARE_ACCOUNT_ID: "a95300ec8e263ffef6a12eeb8dca6b8f" };
const tool = path.resolve("node_modules/wrangler/bin/wrangler.js"), wrangler = (args, cwd = ".") => {
  const { status } = spawnSync(process.execPath, [tool, ...args], { stdio: "inherit", env, cwd });
  if (status) process.exit(status);
};
wrangler(["deploy", "--config", "worker/wrangler.jsonc"]);
const pages = ["pages", "deploy", "--branch", "main", "--commit-dirty=true"];
wrangler(pages);
// the first address, which only helps people move their payments over
wrangler(pages, "old-address");
