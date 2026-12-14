declare module "*" with { as: "img" } { const src: { url: string }; export default src }
declare module "*.jpg" { const src: string; export default src }
