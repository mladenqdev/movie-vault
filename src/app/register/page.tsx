// app/register/page.tsx
"use client";

// core
import { useState } from "react";
import { useForm, SubmitHandler } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import { useRouter } from "next/navigation";
import Image from "next/image";

// utility
import { registerSchema } from "@/lib/validation/registerSchema";

// contexts
import { useNotification } from "@/contexts/NotificationContext";

// icons and components
import Loader from "@/app/components/icons/Loader";
import EyeIcon from "@/app/components/icons/EyeIcon";
import EyeSlashIcon from "@/app/components/icons/EyeSlashIcon";

// types
type RegisterFormInputs = {
  email: string;
  password: string;
  confirmPassword: string;
};

const RegisterPage = () => {
  const router = useRouter();
  const { showNotification } = useNotification();
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterFormInputs>({
    resolver: yupResolver(registerSchema),
    defaultValues: { email: "", password: "", confirmPassword: "" },
  });

  const onSubmit: SubmitHandler<RegisterFormInputs> = async (data) => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: data.email,
          password: data.password,
        }),
      });

      const responseData = await res.json();

      if (res.ok) {
        router.push("/login");
        showNotification({
          message: "You have successfully registered an account!",
          type: "success",
        });
      } else {
        showNotification({
          message: responseData.error || "Failed to register",
          type: "error",
        });
        setIsLoading(false);
      }
    } catch (error: unknown) {
      const errorMessage =
        error instanceof Error
          ? error.message
          : "Network error. Please try again.";
      showNotification({
        message: errorMessage,
        type: "error",
      });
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
            width={64}
            height={64}
            className="mb-2"
          />
          <div className="text-2xl font-bold text-gray-800">MovieVault</div>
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
            aria-invalid={errors.email ? "true" : "false"}
            aria-describedby={errors.email ? "email-error" : undefined}
          />
          {errors.email && (
            <p
              className="text-red-600 text-sm mt-1"
              id="email-error"
              role="alert"
            >
              {errors.email.message}
            </p>
          )}
        </div>

        <div className="mb-4">
          <label
            htmlFor="password"
            className="block mb-2 font-semibold text-gray-700"
          >
            Password
          </label>
          <div className="relative">
            <input
              id="password"
              type={showPassword ? "text" : "password"}
              {...register("password")}
              className="border border-gray-300 p-3 w-full rounded text-gray-800 focus:outline-none focus:ring-2 focus:ring-gray-400"
              aria-invalid={errors.password ? "true" : "false"}
              aria-describedby={errors.password ? "password-error" : undefined}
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
            <p
              className="text-red-600 text-sm mt-1"
              id="password-error"
              role="alert"
            >
              {errors.password.message}
            </p>
          )}
        </div>

        <div className="mb-6">
          <label
            htmlFor="confirmPassword"
            className="block mb-2 font-semibold text-gray-700"
          >
            Confirm Password
          </label>
          <div className="relative">
            <input
              id="confirmPassword"
              type={showConfirmPassword ? "text" : "password"}
              {...register("confirmPassword")}
              className="border border-gray-300 p-3 w-full rounded text-gray-800 focus:outline-none focus:ring-2 focus:ring-gray-400"
              aria-invalid={errors.confirmPassword ? "true" : "false"}
              aria-describedby={
                errors.confirmPassword ? "confirm-password-error" : undefined
              }
            />
            <button
              type="button"
              onClick={() => setShowConfirmPassword(!showConfirmPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-600 hover:text-gray-800"
              aria-label={
                showConfirmPassword
                  ? "Hide confirm password"
                  : "Show confirm password"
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
            <p
              className="text-red-600 text-sm mt-1"
              id="confirm-password-error"
              role="alert"
            >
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
              min-w-[80px]
              flex
              justify-center
              items-center
              focus:outline-none
              focus:ring-2
              focus:ring-gray-400
            "
          >
            {isLoading ? <Loader /> : "Register"}
          </button>
          <button
            type="button"
            onClick={() => router.push("/login")}
            className="text-gray-600 hover:text-gray-800 hover:underline focus:outline-none focus:ring-2 focus:ring-gray-400 rounded px-2"
          >
            Already have an account?
          </button>
        </div>
      </form>
    </div>
  );
};

export default RegisterPage;
