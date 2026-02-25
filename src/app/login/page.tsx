// app/login/page.tsx
"use client";

// core
import { useState, Suspense } from "react";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import Image from "next/image";

// utility
import { loginSchema } from "@/lib/validation/loginSchema";

// contexts
import { useNotification } from "@/contexts/NotificationContext";

// icons and components
import Loader from "@/app/components/icons/Loader";
import EyeIcon from "@/app/components/icons/EyeIcon";
import EyeSlashIcon from "@/app/components/icons/EyeSlashIcon";

// types
type LoginFormInputs = {
  email: string;
  password: string;
};

const LoginForm = () => {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { showNotification } = useNotification();
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormInputs>({
    resolver: yupResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const onSubmit = async (data: LoginFormInputs) => {
    setIsLoading(true);
    const res = await signIn("credentials", {
      email: data.email,
      password: data.password,
      redirect: false,
    });
    if (res?.ok) {
      const callbackUrl = searchParams.get("callbackUrl") || "/home";
      router.push(callbackUrl);
    } else {
      showNotification({
        message: "Invalid credentials",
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
            width={108}
            height={108}
            className="mb-2"
          />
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
          <div className="text-right mt-1">
            <button
              type="button"
              onClick={() => router.push("/forgot-password")}
              className="text-sm text-gray-600 hover:text-gray-800 hover:underline focus:outline-none focus:ring-2 focus:ring-gray-400 rounded px-2"
            >
              Forgot Password?
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between mt-6">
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
            "
          >
            {isLoading ? <Loader /> : "Sign In"}
          </button>
          <button
            type="button"
            onClick={() => router.push("/register")}
            className="text-gray-600 hover:text-gray-800 hover:underline focus:outline-none focus:ring-2 focus:ring-gray-400 rounded px-2"
          >
            Register Form
          </button>
        </div>
      </form>
    </div>
  );
};

const LoginPage = () => (
  <Suspense>
    <LoginForm />
  </Suspense>
);

export default LoginPage;
