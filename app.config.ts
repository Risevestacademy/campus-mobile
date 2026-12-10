import { config as loadDotenv } from "dotenv";
import { ConfigContext, ExpoConfig } from "expo/config";

loadDotenv({ path: [".env.local", ".env"], quiet: true });

const HOSTS = {
  development: "dev.campusbyrise.com",
  staging: "staging.campusbyrise.com",
  production: "campusbyrise.com",
} as const;

const INVALID_WORLD_URL_MESSAGE =
  "WORLD_URL must be a wss:// URL without credentials or a query string.";

const INVALID_ORIGIN_MESSAGE =
  "API_BASE_URL must be an HTTPS origin or a Railway private HTTP origin.";

function isAllowedProtocol(url: URL): boolean {
  const isHttps = url.protocol === "https:";
  const isRailwayPrivateHttp =
    url.protocol === "http:" && url.hostname.endsWith(".railway.internal");

  return isHttps || isRailwayPrivateHttp;
}

const INVALID_WEB_ORIGIN_MESSAGE =
  "WEB_ORIGIN must be an HTTPS origin, such as https://dev.campusbyrise.com.";

function parseApiOrigin(value: string): URL {
  let url: URL;

  try {
    url = new URL(value);
  } catch {
    throw new Error(INVALID_ORIGIN_MESSAGE);
  }

  const isOrigin =
    isAllowedProtocol(url) &&
    !url.username &&
    !url.password &&
    url.pathname === "/" &&
    !url.search &&
    !url.hash;

  if (!isOrigin) {
    throw new Error(INVALID_ORIGIN_MESSAGE);
  }

  return url;
}

function readApiBaseUrl(environment = process.env): string {
  const configuredBaseUrl = environment.API_BASE_URL?.trim();

  if (!configuredBaseUrl) {
    throw new Error("API_BASE_URL is required.");
  }

  return parseApiOrigin(configuredBaseUrl).origin;
}

function readWorldUrl(environment = process.env): string {
  const configured = environment.WORLD_URL?.trim();

  if (!configured) {
    throw new Error("WORLD_URL is required.");
  }

  let url: URL;
  try {
    url = new URL(configured);
  } catch {
    throw new Error(INVALID_WORLD_URL_MESSAGE);
  }

  if (url.protocol !== "wss:" || url.username || url.password || url.search) {
    throw new Error(INVALID_WORLD_URL_MESSAGE);
  }

  return url.toString();
}

// The web app this build pairs with: the origin it presents to world (which
// admits only its own web app) and the host its invitation links open on.
// Defaults to the web app for APP_ENV; set WEB_ORIGIN when the build talks to
// another environment's servers (staging builds use the dev servers for now).
function readWebOrigin(
  appEnv: keyof typeof HOSTS,
  environment = process.env,
): string {
  const configured = environment.WEB_ORIGIN?.trim();

  if (!configured) {
    return `https://${HOSTS[appEnv]}`;
  }

  let url: URL;
  try {
    url = new URL(configured);
  } catch {
    throw new Error(INVALID_WEB_ORIGIN_MESSAGE);
  }

  const isOrigin =
    url.protocol === "https:" &&
    !url.username &&
    !url.password &&
    url.pathname === "/" &&
    !url.search &&
    !url.hash;

  if (!isOrigin) {
    throw new Error(INVALID_WEB_ORIGIN_MESSAGE);
  }

  return url.origin;
}

function loadEnv() {
  const appEnv = process.env.APP_ENV;

  if (!appEnv) {
    throw new Error("APP_ENV is required.");
  }

  if (!["development", "staging", "production"].includes(appEnv)) {
    throw new Error(
      `Invalid APP_ENV: ${appEnv}. Expected development, staging, or production.`,
    );
  }

  return {
    env: appEnv as "development" | "staging" | "production",
    apiBaseUrl: readApiBaseUrl(),
    worldUrl: readWorldUrl(),
    webOrigin: readWebOrigin(appEnv as keyof typeof HOSTS),
    googleIosUrlScheme: process.env.GOOGLE_IOS_URL_SCHEME,
    googleIosClientId: process.env.GOOGLE_IOS_CLIENT_ID,
    googleWebClientId: process.env.GOOGLE_WEB_CLIENT_ID,
  };
}

export default ({ config }: ConfigContext): ExpoConfig => {
  const appConfig = loadEnv();
  const suffix = appConfig.env === "production" ? "" : `.${appConfig.env}`;
  // Invitation links open the app on the web app it pairs with, which is
  // also where that site's assetlinks.json vouches for this build.
  const host = new URL(appConfig.webOrigin).host;

  return {
    ...config,
    version: "1.0.0",
    name:
      appConfig.env === "production"
        ? "Rise Campus"
        : `Rise Campus (${appConfig.env})`,
    slug: "rise-campus",
    ios: { ...config.ios, bundleIdentifier: `com.rise.campus${suffix}` },
    android: {
      ...config.android,
      package: `com.rise.campus${suffix}`,
      intentFilters: [
        {
          action: "VIEW",
          autoVerify: true,
          data: [{ scheme: "https", host, pathPrefix: "/invitation" }],
          category: ["BROWSABLE", "DEFAULT"],
        },
      ],
    },
    plugins: [
      ...(config.plugins ?? []),
      [
        "react-native-nitro-google-signin",
        { iosUrlScheme: process.env.GOOGLE_IOS_URL_SCHEME },
      ],
      [
        "expo-image-picker",
        {
          photosPermission:
            "Campus uses your photos for your profile picture and the screenshots you add to feedback.",
          // Pictures come from the library only, for now.
          cameraPermission: false,
          microphonePermission: false,
        },
      ],
    ],
    extra: { ...config.extra, appConfig },
  };
};
