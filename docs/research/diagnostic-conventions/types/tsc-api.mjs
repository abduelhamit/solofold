// Gets TS 7 diagnostics as structured data through typescript/unstable/sync (spawns the tsgo binary, talks over a pipe).
// Usage: node types/tsc-api.mjs types/tsconfig.p.json
import { API } from "typescript/unstable/sync";
import { resolve } from "node:path";

const t0 = performance.now();
const api = new API({ cwd: process.cwd() });
const config = resolve(process.argv[2]);
const snapshot = api.updateSnapshot({ openProjects: [config] });
const project = snapshot.getProject(config);
const diags = [
  ...project.program.getConfigFileParsingDiagnostics(),
  ...project.program.getSyntacticDiagnostics(),
  ...project.program.getSemanticDiagnostics(),
];
const strip = ({ fileName, pos, end, code, category, text, messageChain, relatedInformation }) => ({
  fileName, pos, end, code, category, text,
  ...(messageChain?.length && { messageChain: messageChain.map(strip) }),
  ...(relatedInformation?.length && { relatedInformation: relatedInformation.map(strip) }),
});
console.log(JSON.stringify(diags.map(strip), null, 1));
console.error(`${diags.length} diagnostics in ${Math.round(performance.now() - t0)} ms`);
api.close();
