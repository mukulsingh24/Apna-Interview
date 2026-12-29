import type { Metadata } from "next";
import { Plus_Jakarta_Sans, Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import "./interface.css";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const jbmono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jbmono",
  display: "swap",
});

const title = "Apna Interview";
const description =
  "Find jobs that fit your resume and practice spoken interviews with AI follow-up questions and feedback.";
const socialCard = {
  url: "/apna-interview-share.png",
  width: 1200,
  height: 630,
  alt: "Apna Interview — Practice your next interview out loud",
};

export const metadata: Metadata = {
  metadataBase: new URL("https://apnainterview9.vercel.app"),
  title,
  description,
  applicationName: title,
  openGraph: {
    type: "website",
    title,
    description,
    siteName: title,
    images: [socialCard],
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
    images: [socialCard],
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body
        className={`${jakarta.variable} ${inter.variable} ${jbmono.variable} antialiased`}
      >
        {children}
      </body>
    </html>
  );
}
