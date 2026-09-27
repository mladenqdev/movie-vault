"use client";

import Image from "next/image";
import { ChangeEvent, useState, useEffect } from "react";
import { signOut, useSession } from "next-auth/react";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import * as yup from "yup";

import { useUser } from "@/contexts/UserContext";
import { useNotification } from "@/contexts/NotificationContext";

import { profileSchema } from "@/lib/validation/profileSchema";

import Loader from "./icons/Loader";
import BaseModal from "./BaseModal";

interface ProfileDrawerProps {
  onClose: () => void;
}

type ProfileFormInputs = yup.InferType<typeof profileSchema>;

export default function ProfileDrawer({ onClose }: ProfileDrawerProps) {
  const { user, setUser } = useUser();
  const { update: updateSession } = useSession();
  const { showNotification } = useNotification();
  const [updating, setUpdating] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors, isDirty },
  } = useForm<ProfileFormInputs>({
    resolver: yupResolver(profileSchema),
    defaultValues: {
      profileUsername: user && user.username ? user.username : "",
      profilePassword: "",
      profileImage: user && user.image ? user.image : "",
    },
  });

  const watchedProfileImage = watch("profileImage");

  // Handle escape key
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [onClose]);

  async function onSubmit(data: ProfileFormInputs) {
    setUpdating(true);
    try {
    const res = await fetch("/api/user/update", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...(data.profileUsername ? { username: data.profileUsername } : {}),
        ...(data.profilePassword ? { password: data.profilePassword, currentPassword: data.currentPassword } : {}),
        ...(data.profileImage ? { profileImage: data.profileImage } : {}),
      }),
    });
    if (res.ok) {
      const responseData = await res.json();
      if (data.profilePassword) { await signOut({ callbackUrl: "/login" }); return; }
      setUser(responseData.user);
      // sync the JWT so the new username/image survive session refreshes
      await updateSession({
        username: responseData.user?.username,
        image: responseData.user?.image,
      });
      // re-baseline the form to the saved values, otherwise isDirty keeps
      // comparing against the values from when the drawer was opened
      reset({
        profileUsername: responseData.user?.username ?? "",
        profilePassword: "",
        profileImage: responseData.user?.image ?? "",
      });
      showNotification({
        message: "Profile updated successfully!",
        type: "success",
      });
    } else {
      const responseData = await res.json();

      showNotification({
        message: responseData.error || "Update failed",
        type: "error",
      });
    }

    } catch {
      showNotification({ message: "Could not update profile. Please try again.", type: "error" });
    } finally { setUpdating(false); }
  }

  async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUpdating(true);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });

      if (res.ok) {
        const data = await res.json();
        setValue("profileImage", data.url, { shouldDirty: true });
      } else {
        showNotification({
          message: "File upload failed",
          type: "error",
        });
      }

    } catch {
      showNotification({ message: "File upload failed", type: "error" });
    } finally { setUpdating(false); }
  }

  return (
    <BaseModal onClose={onClose} ariaLabel="Profile settings" backdropClassName="bg-black/30">
      <div
        style={{
          background: "linear-gradient(180deg, #333 0%, #333 50%, #eee 100%)",
        }}
        className="
        fixed left-0 top-[71.5px]
        h-[calc(100dvh-71.5px)] w-full sm:w-96
        bg-gray-900 text-white 
        p-4 shadow-lg z-50 
        transform animate-slideIn overflow-y-auto
      "
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="absolute top-[-3px] right-2 text-4xl text-gray-400 hover:text-gray-200"
          aria-label="Close profile drawer"
        >
          &times;
        </button>

        {/* profile info section */}
        <div className="mb-6 border-b border-gray-700 pb-4">
          <p>
            <span>Email:</span>{" "}
            <span className="font-semibold">{user?.email}</span>
          </p>
          <p className="mt-1">
            <span>Username:</span>{" "}
            <span className="font-semibold">{user?.username}</span>
          </p>
          <div className="mt-2 relative w-16 h-16">
            <Image
              src={
                watchedProfileImage ||
                user?.image ||
                "/images/default-profile-image.svg"
              }
              alt="Profile Image"
              fill
              className="rounded-full object-cover"
            />
          </div>
        </div>

        {/* update profile form */}
        <form
          onSubmit={handleSubmit(onSubmit)}
          className="flex flex-col space-y-4"
        >
          <div>
            <label htmlFor="username" className="block mb-1">
              Update Username
            </label>
            <input
              id="username"
              type="text"
              placeholder="New username"
              {...register("profileUsername")}
              className="w-full p-2 bg-gray-500 text-white rounded2"
              style={{ outlineColor: "black" }}
              aria-invalid={!!errors.profileUsername}
              aria-describedby={
                errors.profileUsername ? "username-error" : undefined
              }
            />
            {errors.profileUsername && (
              <p id="username-error" className="text-red-600 text-sm mt-1">
                {errors.profileUsername.message}
              </p>
            )}
          </div>
          <div>
            <label htmlFor="current-password" className="block mb-1">Current password (required to change password)</label>
            <input id="current-password" type="password" autoComplete="current-password" {...register("currentPassword")} className="w-full p-2 bg-gray-500 text-white rounded" />
            {errors.currentPassword && <p className="text-red-600 text-sm mt-1">{errors.currentPassword.message}</p>}
          </div>
          <div>
            <label htmlFor="new-password" className="block mb-1">
              Update Password
            </label>
            <input
              id="new-password"
              type="password"
              autoComplete="new-password"
              placeholder="New password"
              {...register("profilePassword")}
              className="w-full p-2 bg-gray-500 text-white rounded"
              style={{ outlineColor: "black" }}
              aria-invalid={!!errors.profilePassword}
              aria-describedby={
                errors.profilePassword ? "password-error" : undefined
              }
            />
            {errors.profilePassword && (
              <p id="password-error" className="text-red-600 text-sm mt-1">
                {errors.profilePassword.message}
              </p>
            )}
          </div>
          <div>
            <label htmlFor="image" className="block mb-1">
              Update Profile Image
            </label>
            <input
              id="image"
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="w-full p-2 bg-gray-500 text-white rounded"
              aria-invalid={!!errors.profileImage}
              aria-describedby={errors.profileImage ? "image-error" : undefined}
            />
            {errors.profileImage && (
              <p id="image-error" className="text-red-600 text-sm mt-1">
                {errors.profileImage.message}
              </p>
            )}
          </div>
          <button
            type="submit"
            disabled={!isDirty || updating}
            className={` bg-gray-200 text-black hover:bg-gray-600 
              flex
              justify-center
              hover:text-white 
              transition-colors 
              duration-300 
              ease-in-out py-2 px-4 rounded ${
                !isDirty || updating
                  ? "opacity-50 text-white bg-gray-600 hover:bg-gray-600 hover:text-white  cursor-not-allowed"
                  : ""
              }`}
            aria-disabled={!isDirty || updating}
          >
            {updating ? <Loader /> : "Save"}
          </button>
        </form>
      </div>
    </BaseModal>
  );
}
