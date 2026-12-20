import { ClerkProvider } from "@clerk/nextjs";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { clerkEnabled, clerkPublishableKey } from "@/lib/config";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Delegate AI · Model UN practice that makes you think", template: "%s · Delegate AI" },
  description:
    "Three Model UN practice agents that challenge your speech, check your research and score you like a chair. The AI argues. The student thinks.",
  openGraph: {
    title: "Delegate AI",
    description: "The AI argues. The student thinks. Model UN practice without the AI writing for you.",
    type: "website",
  },
};

export const viewport: Viewport = { themeColor: "#ffffff" };

export default function RootLayout({ children }: { children: ReactNode }) {
  const page = (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
  // Clerk is only loaded when both keys are in the environment variables.
  return clerkEnabled ? <ClerkProvider publishableKey={clerkPublishableKey}>{page}</ClerkProvider> : page;
}
