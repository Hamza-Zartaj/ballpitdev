"use client";
import { useCallback } from "react";
import { useRouter } from "next/navigation";
import Button from "@/app/components/Button";
import Modal from "@/app/components/Modal";
import { isDemoMode } from "@/app/utils/demoMode";

export default function LogoutDialog() {
  const router = useRouter();
  const handleCancel = useCallback(() => router.push("/profile"), [router]);

  const handleLogout = async () => {
    try {
      sessionStorage.clear();
      localStorage.clear();
      if (!isDemoMode) {
        const { firebaseSignOut } = await import("@/app/utils/firebase/firebaseAuth");
        await firebaseSignOut();
      }
    } finally {
      router.push("/auth/signin");
    }
  };

  return (
    <Modal isOpen noCloseButton onClose={handleCancel}>
      <img src="/assets/images/logout.png" alt="" className="w-20 h-20 object-contain" />
      <h1 className="text-2xl mt-4">Log out?</h1>
      <p className="text-gray-600 mt-1">You can sign back in at any time.</p>
      <div className="flex gap-4 mt-6">
        <Button type="secondary" full onClick={handleCancel}>Cancel</Button>
        <Button full onClick={handleLogout}>Log out</Button>
      </div>
    </Modal>
  );
}
