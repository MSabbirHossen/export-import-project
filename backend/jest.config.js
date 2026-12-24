export default {
  testEnvironment: "node",
  testMatch: ["**/tests/**/*.test.js"],
  transform: {},
  globalSetup: "./tests/helpers/globalSetup.js",
  globalTeardown: "./tests/helpers/globalTeardown.js",
  collectCoverageFrom: ["src/**/*.js", "!src/server.js"],
  testTimeout: 20000,
};
