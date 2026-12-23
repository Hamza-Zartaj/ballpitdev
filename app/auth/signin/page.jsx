"use client";

import PhoneAuth from "../PhoneAuth";

export default function AuthPage() {
  return (
    <div className="fixed inset-0 overflow-y-auto bg-[#FAF9F6]">
      <div className="min-h-full flex items-center justify-center px-4 py-6">
        <PhoneAuth heading="Welcome to Ballpitt" chatClassName="h-[clamp(200px,45dvh,400px)]" />
      </div>
    </div>
  );
}
