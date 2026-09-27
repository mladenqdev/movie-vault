"use client";

import { SessionProvider } from "next-auth/react";
import { SWRConfig } from "swr";
import { ReactNode } from "react";
import RealtimeSync from "./components/RealtimeSync";
import { fetcher } from "@/lib/fetcher";

export default function Providers({ children }: { children: ReactNode }) {
  return (
    <SessionProvider>
      <SWRConfig
        value={{
          fetcher,
          revalidateOnFocus: false,
          dedupingInterval: 60000,
        }}
      >
        <RealtimeSync />
        {children}
      </SWRConfig>
    </SessionProvider>
  );
}
