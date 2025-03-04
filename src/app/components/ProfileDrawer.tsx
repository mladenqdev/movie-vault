"use client";

import Image from "next/image";
import { ChangeEvent, useState } from "react";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import * as yup from "yup";

import { useUser } from "@/contexts/UserContext";
import { useNotification } from "@/contexts/NotificationContext";

import { profileSchema } from "@/lib/validation/profileSchema";

import Loader from "./icons/Loader";

interface ProfileDrawerProps {
  onClose: () => void;
}

type ProfileFormInputs = yup.InferType<typeof profileSchema>;

export default function ProfileDrawer({ onClose }: ProfileDrawerProps) {
  const { user, setUser } = useUser();
  const { showNotification } = useNotification();
  const [updating, setUpdating] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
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

  async function onSubmit(data: ProfileFormInputs) {
    setUpdating(true);
    const res = await fetch("/api/user/update", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...(data.profileUsername ? { username: data.profileUsername } : {}),
        ...(data.profilePassword ? { password: data.profilePassword } : {}),
        ...(data.profileImage ? { profileImage: data.profileImage } : {}),
      }),
    });
    if (res.ok) {
      const responseData = await res.json();
      setUser(responseData.user);
      setUpdating(false);
      showNotification({
        message: "Profile updated successfully!",
        type: "success",
      });
    } else {
      const responseData = await res.json();
      setUpdating(false);
      showNotification({
        message: responseData.error || "Update failed",
        type: "error",
      });
    }
  }

  async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUpdating(true);

    const formData = new FormData();
    formData.append("file", file);

    const res = await fetch("/api/upload", {
      method: "POST",
      body: formData,
    });

    setUpdating(false);

    if (res.ok) {
      const data = await res.json();
      setValue("profileImage", data.url, { shouldDirty: true });
    } else {
      console.error("File upload failed");
    }
  }

  return (
    <div className="fixed inset-0 bg-black/30 z-40" onClick={onClose}>
      <div
        style={{
          background: "linear-gradient(180deg, #333 0%, #333 50%, #eee 100%)",
        }}
        className="
        fixed left-0 top-[71.5px]
        h-[calc(100%-71.5px)] w-full sm:w-96 
        bg-gray-900 text-white 
        p-4 shadow-lg z-50 
        transform animate-slideIn overflow-y-auto
      "
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="absolute top-2 right-2 text-4xl text-gray-400 hover:text-gray-200"
          aria-label="Close"
        >
          &times;
        </button>

        {/* Profile Info Section */}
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

        {/* Form Section for Updating Profile */}
        <form
          onSubmit={handleSubmit(onSubmit)}
          className="flex flex-col space-y-4"
        >
          <div>
            <label className="block mb-1">Update Username</label>
            <input
              type="text"
              placeholder="New username"
              {...register("profileUsername")}
              className="w-full p-2 bg-gray-500 text-white rounded2"
              style={{ outlineColor: "black" }}
            />
            {errors.profileUsername && (
              <p className="text-red-600 text-sm mt-1">
                {errors.profileUsername.message}
              </p>
            )}
          </div>
          <div>
            <label className="block mb-1">Update Password</label>
            <input
              type="password"
              autoComplete="new-password"
              placeholder="New password"
              {...register("profilePassword")}
              className="w-full p-2 bg-gray-500 text-white rounded"
              style={{ outlineColor: "black" }}
            />
            {errors.profilePassword && (
              <p className="text-red-600 text-sm mt-1">
                {errors.profilePassword.message}
              </p>
            )}
          </div>
          <div>
            <label className="block mb-1">Update Profile Image</label>
            <input
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="w-full p-2 bg-gray-500 text-white rounded"
            />
            {errors.profileImage && (
              <p className="text-red-600 text-sm mt-1">
                {errors.profileImage.message}
              </p>
            )}
          </div>
          <button
            type="submit"
            disabled={!isDirty}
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
          >
            {updating ? <Loader /> : "Save"}
          </button>
        </form>
      </div>
    </div>
  );
}
