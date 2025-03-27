import type { Metadata } from "next";
import "./styles/globals.css";

import { NotificationProvider } from "@/contexts/NotificationContext";
import { UserProvider } from "@/contexts/UserContext";
import NotificationDisplay from "./components/NotificationDisplay";
import Providers from "./providers";

export const metadata: Metadata = {
  title: "Movie Vault",
  description: "cinephile's playground",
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
