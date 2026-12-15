/**
 * Points the generated release build at a throwaway upload keystore.
 * Passwords come from the environment and are never written into the repo.
 *
 *   SKILLSETU_KEYSTORE          absolute path to the .keystore
 *   SKILLSETU_STORE_PASSWORD
 *   SKILLSETU_KEY_ALIAS
 *   SKILLSETU_KEY_PASSWORD
 */
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const file = resolve("android/app/build.gradle");
let source = readFileSync(file, "utf8");
if (source.includes("SKILLSETU_KEYSTORE")) {
  console.log("release signing already patched");
  process.exit(0);
}

const releaseBlock = `
        release {
            def store = System.getenv("SKILLSETU_KEYSTORE")
            if (store == null || store.isEmpty()) {
                throw new GradleException("SKILLSETU_KEYSTORE is required for the review APK")
            }
            storeFile file(store)
            storePassword System.getenv("SKILLSETU_STORE_PASSWORD")
            keyAlias System.getenv("SKILLSETU_KEY_ALIAS")
            keyPassword System.getenv("SKILLSETU_KEY_PASSWORD")
        }`;

if (!source.includes("signingConfigs {")) {
  throw new Error("signingConfigs block not found in android/app/build.gradle");
}
source = source.replace("signingConfigs {", `signingConfigs {${releaseBlock}`);
source = source.replace(
  /release\s*\{\s*\/\/ Caution![\s\S]*?signingConfig signingConfigs\.debug\s*\}/,
  `release {
            // Caution! See apps/mobile/REVIEW.md — the review APK is signed with the upload key.
            signingConfig signingConfigs.release
        }`,
);
if (!source.includes("signingConfigs.release")) {
  source = source.replace(/release \{([^}]*?)signingConfig signingConfigs\.debug/, "release {$1signingConfig signingConfigs.release");
}
if (!source.includes("signingConfigs.release")) {
  throw new Error("Could not switch the release build type off the debug keystore");
}
writeFileSync(file, source);
console.log("patched", file);
