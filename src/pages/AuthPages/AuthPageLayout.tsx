import React from "react";
import { Link } from "react-router";

export default function AuthLayout({
  children,
  backgroundImage,
}: {
  children: React.ReactNode;
  backgroundImage?: string;
}) {
  return (
    <div className="relative p-6 bg-white z-1 dark:bg-gray-900 sm:p-0">
      <div className="absolute h-full w-full left-0 top-0 z-0">
        <img
          src={backgroundImage ?? "/images/bg/auth.jpg"}
          alt="Background"
          style={{ height: "100vh", width: "100%", objectFit: "cover" }}
        />
      </div>
      <div className="relative flex flex-col justify-center w-full h-screen lg:flex-row dark:bg-gray-900 sm:p-0">
        {children}
        <div className="items-center hidden w-full h-full lg:w-1/2 lg:grid">
          <div className="relative flex items-center justify-center z-1">
            <div className="flex flex-col items-center max-w-xs">
              <Link to="/" className="block mb-4">
                
              </Link>
            </div>
          </div>
        </div>
        <div className="absolute left-5 top-5">
          <img
            width={80}
            height={48}
            src="/images/logo/logo.png"
            alt="Logo"
          />
        </div>
      </div>
    </div>
  );
}
