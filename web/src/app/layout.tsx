import type { Metadata } from "next";
import { Nunito } from "next/font/google";
import "./globals.css";
import "./skillsetu.css";

const nunito = Nunito({
  subsets: ["latin"],
  weight: ["600", "700", "800", "900"],
  variable: "--font-nunito",
});

export const metadata: Metadata = {
  title: "SkillSetu by SES Academy",
  description:
    "Learn digital marketing in 5 minutes a day. Free bite-sized lessons, streaks and real client briefs from SES Academy.",
  applicationName: "SkillSetu",
  icons: { icon: "/favicon.svg" },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={`${nunito.variable} antialiased`}>{children}</body>
    </html>
  );
}
