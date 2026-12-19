export default {
  devIndicators: false,
  serverExternalPackages: ["@daytonaio/sdk", "sharp", "@napi-rs/canvas"],
  outputFileTracingExcludes: { "/*": ["./.films/**/*", "./.voices/**/*"] },
  outputFileTracingIncludes: {
    "/api/film": ["./lib/**/*.ts", "./scripts/remote.*", "./scripts/*.py", "./package.json", "./bun.lock"],
  },
}
