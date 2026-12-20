#!/usr/bin/env node
import { build } from "../build.js";

if (process.argv[2] !== "build") {
  console.log("usage: solofold build");
  process.exit(1);
}
console.log(await build(process.cwd()));
