import type { Metadata } from "next";
import "./styles/globals.css";

import { NotificationProvider } from "@/contexts/NotificationContext";
import { UserProvider } from "@/contexts/UserContext";
import NotificationDisplay from "./components/NotificationDisplay";
import Providers from "./providers";

export const metadata: Metadata = {
  title: "Movie Vault",
  description: "cinephile's playground",
  viewport: {
    width: "device-width",
    initialScale: 1,
    maximumScale: 1,
    userScalable: false,
  },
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
            </NotificationProvider>
          </UserProvider>
        </Providers>
      </body>
    </html>
  );
}
