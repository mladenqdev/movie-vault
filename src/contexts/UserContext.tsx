"use client";

import React, { createContext, useContext, useState, ReactNode } from "react";

interface UserData {
  id?: string;
  email?: string | null;
  username?: string | null;
  image?: string | null;
  hashedPassword?: string;
  updatedAt?: string;
  createdAt?: string;
}

interface UserContextValue {
  user: UserData | null;
  setUser: (user: UserData | null) => void;
}

const UserContext = createContext<UserContextValue | undefined>(undefined);

export function UserProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserData | null>(null);

  return (
    <UserContext.Provider value={{ user, setUser }}>
      {children}
    </UserContext.Provider>
  );
}

// Custom hook za jednostavnije korištenje
export function useUser() {
  const context = useContext(UserContext);
  if (!context) {
    throw new Error("useUser must be used within a UserProvider");
  }
  return context;
}
