"use client";

// core
import { useState } from "react";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import * as yup from "yup";
import { useRouter } from "next/navigation";
import Image from "next/image";

// contexts
import { useNotification } from "@/contexts/NotificationContext";

// icons and components
import Loader from "@/app/components/icons/Loader";

// validation schema
const forgotPasswordSchema = yup.object({
  email: yup
    .string()
    .email("Please enter a valid email address")
    .required("Email is required")
    .matches(
      /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/,
      "Please enter a valid email address"
    ),
});

// types
type ForgotPasswordFormInputs = {
  email: string;
};

const ForgotPasswordPage = () => {
  const router = useRouter();
  const { showNotification } = useNotification();
  const [isLoading, setIsLoading] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ForgotPasswordFormInputs>({
    resolver: yupResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });

  const onSubmit = async (data: ForgotPasswordFormInputs) => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: data.email }),
      });

      const responseData = await res.json();

      if (res.ok) {
        showNotification({
          message: "Password reset instructions have been sent to your email",
          type: "success",
        });
        router.push("/login");
      } else {
        showNotification({
          message: responseData.error || "Failed to process request",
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
          <div className="text-2xl font-bold text-gray-800">Reset Password</div>
          <p className="text-center text-gray-600 mt-2">
            Enter your email address and we&apos;ll send you instructions to
            reset your password.
          </p>
        </div>

        <div className="mb-4">
          <label
            htmlFor="email"
            className="block mb-2 font-semibold text-gray-700"
          >
            Email
          </label>
          <input
            id="email"
            type="email"
            placeholder="example@example.com"
            {...register("email")}
            className="border border-gray-300 p-3 w-full rounded text-gray-800 focus:outline-none focus:ring-2 focus:ring-gray-400"
          />
          {errors.email && (
            <p className="text-red-600 text-sm mt-1">{errors.email.message}</p>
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
              min-w-[155px]
              flex
              justify-center
              items-center
            "
          >
            {isLoading ? <Loader /> : "Send Instructions"}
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

export default ForgotPasswordPage;
