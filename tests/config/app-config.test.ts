import type { ConfigContext, ExpoConfig } from "expo/config";

import buildConfig from "../../app.config";

// A developer's .env.local must never decide what these cases see.
jest.mock("dotenv", () => ({ config: jest.fn() }));

const REQUIRED_ENV = {
  API_BASE_URL: "https://api.example.com",
  WORLD_URL: "wss://ws.example.com/socket",
};

const savedEnv = process.env;

afterEach(() => {
  process.env = savedEnv;
});

function configFor(env: Record<string, string>): ExpoConfig {
  process.env = { NODE_ENV: "test", ...REQUIRED_ENV, ...env };
  return buildConfig({ config: {} } as ConfigContext);
}

const webOriginOf = (config: ExpoConfig) =>
  (config.extra?.appConfig as { webOrigin: string }).webOrigin;

function invitationHostOf(config: ExpoConfig) {
  const data = config.android?.intentFilters?.[0]?.data;
  return Array.isArray(data) ? data[0]?.host : data?.host;
}

describe("app config: the web app a build pairs with", () => {
  it.each([
    ["development", {}, "https://dev.campusbyrise.com"],
    ["production", {}, "https://campusbyrise.com"],
    [
      "staging",
      { WEB_ORIGIN: "https://dev.campusbyrise.com" },
      "https://dev.campusbyrise.com",
    ],
  ])("%s with %j pairs with %s", (appEnv, env, origin) => {
    const config = configFor({ APP_ENV: appEnv, ...env });

    expect(webOriginOf(config)).toBe(origin);
    expect(invitationHostOf(config)).toBe(new URL(origin).hostname);
  });

  it.each([
    [{}, /WEB_ORIGIN is required for staging/],
    [{ WEB_ORIGIN: "https://dev.campusbyrise.com:8443" }, /without a port/],
    [{ WEB_ORIGIN: "http://dev.campusbyrise.com" }, /HTTPS origin/],
    [{ WEB_ORIGIN: "https://dev.campusbyrise.com/app" }, /HTTPS origin/],
  ])("refuses a staging build with %j", (env, message) => {
    expect(() => configFor({ APP_ENV: "staging", ...env })).toThrow(message);
  });
});
