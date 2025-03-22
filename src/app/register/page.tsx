"use client";

import { useForm, SubmitHandler } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import { registerSchema } from "@/lib/validation/registerSchema";
import { useRouter } from "next/navigation";
import Image from "next/image";
import Loader from "@/app/components/icons/Loader";
import { useState } from "react";

import { useNotification } from "@/contexts/NotificationContext";

type RegisterFormInputs = {
  email: string;
  password: string;
};

export default function RegisterPage() {
  const router = useRouter();
  const { showNotification } = useNotification();
  const [isLoading, setIsLoading] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterFormInputs>({
    resolver: yupResolver(registerSchema),
    defaultValues: { email: "", password: "" },
  });

  const onSubmit: SubmitHandler<RegisterFormInputs> = async (data) => {
    setIsLoading(true);
    const res = await fetch("/api/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });

    if (res.ok) {
      router.push("/login");
      showNotification({
        message: "You have successfuly registered an account!",
        type: "success",
      });
    } else {
      const responseData = await res.json();
      showNotification({
        message: responseData.error || "Failed to register",
        type: "error",
      });
      setIsLoading(false);
    }
  };

  function handleLogin() {
    router.push("/login");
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
            className="border border-gray-300 p-3 w-full rounded text-gray-800"
            required
          />
          {errors.email && (
            <p className="text-red-600 text-sm mt-1">{errors.email.message}</p>
          )}
        </div>

        <div className="mb-6">
          <label
            htmlFor="password"
            className="block mb-2 font-semibold text-gray-700"
          >
            Password
          </label>
          <input
            id="password"
            type="password"
            {...register("password")}
            className="border border-gray-300 p-3 w-full rounded text-gray-800"
            required
          />
          {errors.password && (
            <p className="text-red-600 text-sm mt-1">
              {errors.password.message}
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
            "
          >
            {isLoading ? <Loader /> : "Register"}
          </button>
          <button
            type="button"
            onClick={handleLogin}
            className="text-gray-400 hover:underline"
          >
            Login Form
          </button>
        </div>
      </form>
    </div>
  );
}
