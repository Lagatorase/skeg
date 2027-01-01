// publishes the live spaces first, then the website. The account is fixed here so another sign-in on the same PC cannot publish it
import { spawnSync } from "node:child_process";

const env = { ...process.env, CLOUDFLARE_ACCOUNT_ID: "a95300ec8e263ffef6a12eeb8dca6b8f" };
const wrangler = (...args) => {
  const { status } = spawnSync(process.execPath, ["node_modules/wrangler/bin/wrangler.js", ...args], { stdio: "inherit", env });
  if (status) process.exit(status);
};
wrangler("deploy", "--config", "worker/wrangler.jsonc");
wrangler("pages", "deploy", "--branch", "main", "--commit-dirty=true");
