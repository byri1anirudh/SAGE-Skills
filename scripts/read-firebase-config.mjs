/**
 * Reads gitignored Firebase files and prints shell exports for the JS bundle.
 * Missing files print nothing. No secrets are written into the repo.
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const androidFile = resolve(root, "google-services.json");
const iosFile = resolve(root, "GoogleService-Info.plist");

function sh(key, value) {
  if (!value) return;
  const safe = String(value).replace(/'/g, `'\\''`);
  console.log(`export ${key}='${safe}'`);
}

if (existsSync(androidFile)) {
  const json = JSON.parse(readFileSync(androidFile, "utf8"));
  const project = json.project_info ?? {};
  const client = (json.client ?? []).find((item) => item?.client_info?.android_client_info?.package_name === "in.sesacademy.skillsetu") ?? json.client?.[0];
  const oauth = client?.oauth_client ?? [];
  const androidId = oauth.find((item) => item.client_type === 1)?.client_id ?? "";
  const webId = oauth.find((item) => item.client_type === 3)?.client_id ?? "";
  sh("EXPO_PUBLIC_FIREBASE_API_KEY", client?.api_key?.[0]?.current_key ?? "");
  sh("EXPO_PUBLIC_FIREBASE_PROJECT_ID", project.project_id ?? "");
  sh("EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN", project.project_id ? `${project.project_id}.firebaseapp.com` : "");
  sh("EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET", project.storage_bucket ?? "");
  sh("EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID", project.project_number ?? "");
  sh("EXPO_PUBLIC_FIREBASE_APP_ID", client?.client_info?.mobilesdk_app_id ?? "");
  sh("EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID", androidId);
  sh("EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID", webId);
}

if (existsSync(iosFile)) {
  const xml = readFileSync(iosFile, "utf8");
  const value = (key) => xml.match(new RegExp(`<key>${key}</key>\\s*<string>([^<]*)</string>`))?.[1] ?? "";
  sh("EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID", value("CLIENT_ID"));
  sh("EXPO_PUBLIC_GOOGLE_IOS_URL_SCHEME", value("REVERSED_CLIENT_ID"));
  if (!existsSync(androidFile)) {
    sh("EXPO_PUBLIC_FIREBASE_API_KEY", value("API_KEY"));
    sh("EXPO_PUBLIC_FIREBASE_PROJECT_ID", value("PROJECT_ID"));
    sh("EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN", value("PROJECT_ID") ? `${value("PROJECT_ID")}.firebaseapp.com` : "");
    sh("EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET", value("STORAGE_BUCKET"));
    sh("EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID", value("GCM_SENDER_ID"));
    sh("EXPO_PUBLIC_FIREBASE_APP_ID", value("GOOGLE_APP_ID"));
  }
}
