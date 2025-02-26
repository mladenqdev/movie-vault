"use client";

import { useSession } from "next-auth/react";
import Image from "next/image";
import { useState, useEffect, ChangeEvent } from "react";

import { useUser } from "@/contexts/UserContext";
import { useNotification } from "@/contexts/NotificationContext";

interface ProfileDrawerProps {
  onClose: () => void;
}

export default function ProfileDrawer({ onClose }: ProfileDrawerProps) {
  const { data: session } = useSession();
  const { user, setUser } = useUser();
  const { showNotification } = useNotification();

  // Local state for form data
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [profileImage, setProfileImage] = useState("");
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (user) {
      setEmail(user.email ?? "");
      setUsername(user.username ?? "");
      setProfileImage(user.image ?? "");
    }
  }, [session, user]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();

    // POST to /api/user/update
    const res = await fetch("/api/user/update", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username,
        // Only send password if provided
        ...(password ? { password } : {}),
        profileImage,
      }),
    });
    if (res.ok) {
      const data = await res.json();
      setUser(data.user);

      showNotification({
        message: "Profile updated successfully!",
        type: "success",
      });
    } else {
      const data = await res.json();
      showNotification({
        message: data.error || "Update failed",
        type: "error",
      });
    }
  }

  async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);

    const formData = new FormData();
    formData.append("file", file);

    // Upload file to your /api/upload route
    const res = await fetch("/api/upload", {
      method: "POST",
      body: formData,
    });

    setUploading(false);

    if (res.ok) {
      const data = await res.json();
      setProfileImage(data.url);
    } else {
      console.error("File upload failed");
    }
  }

  return (
    <div
      className="
        fixed left-0 top-16 
        h-[calc(100%-4rem)] w-96 
        bg-gray-900 text-white 
        p-4 shadow-lg z-50 
        transform animate-slideIn overflow-y-auto
      "
    >
      <button onClick={onClose} className="mb-4 hover:text-gray-300">
        &larr; Close
      </button>

      {/* Profile Info Section */}
      <div className="mb-6 border-b border-gray-700 pb-4">
        <h2 className="text-2xl font-bold mb-2">Profile Info</h2>
        <p className="mt-2">
          <span className="font-semibold">Email:</span> {email}
        </p>
        <p className="mt-1">
          <span className="font-semibold">Username:</span> {username}
        </p>
        <div className="mt-2">
          <Image
            src={profileImage || "/default-profile.png"}
            alt="Profile Image"
            width={64}
            height={64}
            className="rounded-full object-cover"
          />
        </div>
      </div>

      {/* Form Section for Updating Profile */}
      <form onSubmit={handleSave} className="flex flex-col space-y-4">
        <div>
          <label className="block mb-1">Update Username</label>
          <input
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className="w-full p-2 bg-gray-700 text-white rounded"
          />
        </div>
        <div>
          <label className="block mb-1">New Password</label>
          <input
            type="password"
            placeholder="New password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full p-2 bg-gray-700 text-white rounded"
          />
        </div>
        <div>
          <label className="block mb-1">Upload Profile Image</label>
          <input
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="w-full p-2 bg-gray-700 text-white rounded"
          />
          {uploading && <p className="text-sm mt-1">Uploading...</p>}
        </div>
        <button
          type="submit"
          className="bg-blue-600 hover:bg-blue-700 text-white py-2 px-4 rounded"
        >
          Save
        </button>
      </form>
    </div>
  );
}
