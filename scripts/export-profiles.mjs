/**
 * Download SAGE learner profiles as CSV. Requires a Firebase Admin service account.
 *
 *   export GOOGLE_APPLICATION_CREDENTIALS=/absolute/path/service-account.json
 *   export FIREBASE_PROJECT_ID=your-project-id
 *   node apps/mobile/scripts/export-profiles.mjs > profiles.csv
 *
 * The service account is an admin key. Do not commit it. Students cannot run this;
 * Firestore rules block public reads. Deploy apps/mobile/firestore.rules first.
 *
 * Cloud Function alternative: an HTTPS function that checks request.auth.token.admin == true,
 * reads users/*, and returns the same CSV. Set the admin claim with the Admin SDK.
 * Do not deploy a function that lists users without that check.
 */
import { writeFileSync } from "node:fs";

const out = process.argv[2] && !process.argv[2].startsWith("-") ? process.argv[2] : "";

function csvCell(value) {
  const text = value == null ? "" : String(value);
  return `"${text.replace(/"/g, '""')}"`;
}

const header = ["uid", "fullName", "email", "phone", "cityState", "educationOrOccupation", "dateOfBirth", "consentToContact", "consentUpdatedAt", "savedAt"];

let admin;
try {
  admin = await import("firebase-admin");
} catch {
  console.error("Install firebase-admin first: pnpm add -D firebase-admin");
  process.exit(1);
}

if (!process.env.GOOGLE_APPLICATION_CREDENTIALS) {
  console.error("Set GOOGLE_APPLICATION_CREDENTIALS to a service account JSON path.");
  process.exit(1);
}

const { initializeApp, applicationDefault, getApps } = admin;
const { getFirestore } = await import("firebase-admin/firestore");
if (!getApps().length) {
  initializeApp({ credential: applicationDefault(), projectId: process.env.FIREBASE_PROJECT_ID });
}
const snap = await getFirestore().collection("users").get();
const lines = [header.join(",")];
for (const doc of snap.docs) {
  const data = doc.data();
  lines.push(header.map((key) => csvCell(key === "uid" ? doc.id : data[key])).join(","));
}
const csv = `${lines.join("\n")}\n`;
if (out) writeFileSync(out, csv);
else process.stdout.write(csv);
