// The admin keeps a copy of the backend's permission map. Fails when the two differ, so a role rule can never be changed in one place only.
import { readFileSync } from "node:fs";
const strip = (text) => text.replace(/^\/\/ Copy of[^\n]*\n/, "");
const a = strip(readFileSync(new URL("../src/lib/permissions.ts", import.meta.url), "utf8"));
const b = readFileSync(new URL("../../backend/src/lib/permissions.ts", import.meta.url), "utf8");
if (a !== b) { console.error("apps/admin/src/lib/permissions.ts differs from apps/backend/src/lib/permissions.ts. Copy the backend file over it."); process.exit(1); }
console.log("permissions in sync");
