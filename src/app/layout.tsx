import type { Metadata } from "next";
import "./styles/globals.css";

import { NotificationProvider } from "@/contexts/NotificationContext";
import { UserProvider } from "@/contexts/UserContext";
import NotificationDisplay from "./components/NotificationDisplay";
import InstallPrompt from "./components/InstallPrompt";
import Providers from "./providers";

export const metadata: Metadata = {
  title: "Movie Vault",
  description:
    "Your personal cinephile's playground for exploring movies and shows",
  // Open Graph metadata
  openGraph: {
    title: "Movie Vault",
    description:
      "Your personal cinephile's playground for exploring movies and shows",
    url: "https://movie-vaultz.vercel.app",
    siteName: "Movie Vault",
    locale: "en_US",
    type: "website",
    images: [
      {
        url: "https://movie-vaultz.vercel.app/images/logo.png",
        width: 512,
        height: 512,
        alt: "Movie Vault - Your personal cinephile's playground",
      },
    ],
  },
  // Twitter Card metadata
  twitter: {
    card: "summary_large_image",
    title: "Movie Vault",
    description:
      "Your personal cinephile's playground for exploring movies and shows",
    images: ["https://movie-vaultz.vercel.app/images/logo.png"],
    creator: "@mladenq",
  },
  // Additional metadata
  applicationName: "Movie Vault",
  keywords: [
    "movies",
    "TV shows",
    "watchlist",
    "media streaming",
    "streaming",
    "film reviews",
    "discussions",
  ],
  authors: [{ name: "mladenq" }],
  creator: "mladenq",
  publisher: "Vercel",
  formatDetection: {
    telephone: false,
  },
  metadataBase: new URL("https://movie-vaultz.vercel.app"),
  alternates: {
    canonical: "/",
  },
  // PWA / installed-app appearance
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Movie Vault",
  },
  icons: {
    apple: "/icons/apple-touch-icon.png",
  },
};

export const viewport = {
  viewportFit: "cover" as const,
  themeColor: "#333333",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <Providers>
          <UserProvider>
            <NotificationProvider>
              {children} <NotificationDisplay />
              <InstallPrompt />
            </NotificationProvider>
          </UserProvider>
        </Providers>
      </body>
    </html>
  );
}
