// Test-only module hooks: lets Node's native TypeScript stripping load app modules
// that import "next/server" (Next ships it as next/server.js without an exports map).
import { register } from "node:module";

register(
  "data:text/javascript," +
    encodeURIComponent(`
export async function resolve(specifier, context, next) {
  if (/^next\\/[a-z-]+$/.test(specifier)) return next(specifier + ".js", context);
  return next(specifier, context);
}`),
  import.meta.url,
);
