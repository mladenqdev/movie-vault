"use client";

// core
import { useState, Suspense } from "react";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import * as yup from "yup";
import { useRouter, useSearchParams } from "next/navigation";
import Image from "next/image";

// contexts
import { useNotification } from "@/contexts/NotificationContext";

// icons and components
import Loader from "@/app/components/icons/Loader";
import EyeIcon from "@/app/components/icons/EyeIcon";
import EyeSlashIcon from "@/app/components/icons/EyeSlashIcon";

// validation rules
const passwordRules = /^(?=.*\d)(?=.*[a-z])(?=.*[A-Z])(?=.*[!@#$%^&*]).{8,}$/;

const resetPasswordSchema = yup.object({
  password: yup
    .string()
    .min(8, "Password must be at least 8 characters")
    .matches(passwordRules, {
      message:
        "Password must contain at least 1 uppercase letter, 1 lowercase letter, 1 number, and 1 special character",
    })
    .required("Password is required"),
  confirmPassword: yup
    .string()
    .oneOf([yup.ref("password")], "Passwords must match")
    .required("Please confirm your password"),
});

// types
type ResetPasswordFormInputs = {
  password: string;
  confirmPassword: string;
};

// Inner component that uses useSearchParams
const ResetPasswordForm = () => {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { showNotification } = useNotification();
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const token = searchParams.get("token");

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ResetPasswordFormInputs>({
    resolver: yupResolver(resetPasswordSchema),
    defaultValues: { password: "", confirmPassword: "" },
  });

  const onSubmit = async (data: ResetPasswordFormInputs) => {
    if (!token) {
      showNotification({
        message: "Invalid reset token",
        type: "error",
      });
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetch("/api/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
          password: data.password,
        }),
      });

      const responseData = await res.json();

      if (res.ok) {
        showNotification({
          message: "Password has been reset successfully",
          type: "success",
        });
        router.push("/login");
      } else {
        showNotification({
          message: responseData.error || "Failed to reset password",
          type: "error",
        });
      }
    } catch {
      showNotification({
        message: "An error occurred. Please try again later.",
        type: "error",
      });
    } finally {
      setIsLoading(false);
    }
  };

  if (!token) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-200 px-4">
        <div className="bg-white p-6 rounded shadow-md">
          <p className="text-red-600">Invalid or missing reset token.</p>
          <button
            onClick={() => router.push("/login")}
            className="mt-4 text-blue-600 hover:underline"
          >
            Return to Login
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen flex items-center justify-center bg-gray-200 px-4">
      <div
        className="absolute inset-0 bg-no-repeat bg-cover bg-center opacity-60"
        style={{ backgroundImage: "url('/images/cover.jpg')" }}
      />
      <div className="absolute inset-0 bg-black opacity-30" />

      <form
        onSubmit={handleSubmit(onSubmit)}
        className="relative z-10 w-full sm:w-96 bg-white bg-opacity-70 text-black p-6 rounded shadow-md"
        noValidate
      >
        <div className="mb-4 flex flex-col items-center">
          <Image
            src="/images/logo.png"
            alt="Logo"
            width={108}
            height={108}
            className="mb-4"
          />
          <div className="text-2xl font-bold text-gray-800">
            Set New Password
          </div>
        </div>

        <div className="mb-4">
          <label
            htmlFor="password"
            className="block mb-2 font-semibold text-gray-700"
          >
            New Password
          </label>
          <div className="relative">
            <input
              id="password"
              type={showPassword ? "text" : "password"}
              {...register("password")}
              className="border border-gray-300 p-3 w-full rounded text-gray-800 focus:outline-none focus:ring-2 focus:ring-gray-400"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-600 hover:text-gray-800"
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? (
                <EyeSlashIcon width={20} height={20} />
              ) : (
                <EyeIcon width={20} height={20} />
              )}
            </button>
          </div>
          {errors.password && (
            <p className="text-red-600 text-sm mt-1">
              {errors.password.message}
            </p>
          )}
        </div>

        <div className="mb-6">
          <label
            htmlFor="confirmPassword"
            className="block mb-2 font-semibold text-gray-700"
          >
            Confirm New Password
          </label>
          <div className="relative">
            <input
              id="confirmPassword"
              type={showConfirmPassword ? "text" : "password"}
              {...register("confirmPassword")}
              className="border border-gray-300 p-3 w-full rounded text-gray-800 focus:outline-none focus:ring-2 focus:ring-gray-400"
            />
            <button
              type="button"
              onClick={() => setShowConfirmPassword(!showConfirmPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-600 hover:text-gray-800"
              aria-label={
                showConfirmPassword ? "Hide password" : "Show password"
              }
            >
              {showConfirmPassword ? (
                <EyeSlashIcon width={20} height={20} />
              ) : (
                <EyeIcon width={20} height={20} />
              )}
            </button>
          </div>
          {errors.confirmPassword && (
            <p className="text-red-600 text-sm mt-1">
              {errors.confirmPassword.message}
            </p>
          )}
        </div>

        <div className="flex items-center justify-between">
          <button
            type="submit"
            disabled={isLoading}
            className="
              bg-gray-200 
              text-black 
              rounded-full 
              px-4 
              py-1.5 
              hover:bg-[#444]
              hover:text-white 
              transition-colors 
              duration-300 
              ease-in-out
              disabled:opacity-50
              disabled:cursor-not-allowed
              min-w-[148px]
              flex
              justify-center
              items-center
            "
          >
            {isLoading ? <Loader /> : "Reset Password"}
          </button>
          <button
            type="button"
            onClick={() => router.push("/login")}
            className="text-gray-600 hover:text-gray-800 hover:underline focus:outline-none focus:ring-2 focus:ring-gray-400 rounded px-2"
          >
            Back to Login
          </button>
        </div>
      </form>
    </div>
  );
};

const ResetPasswordPage = () => {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-gray-200">
          <Loader />
        </div>
      }
    >
      <ResetPasswordForm />
    </Suspense>
  );
};

export default ResetPasswordPage;
