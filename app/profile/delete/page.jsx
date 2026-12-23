"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Button from "@/app/components/Button";
import Modal from "@/app/components/Modal";
import { useNewNotification } from "@/app/contexts/NewNotificationProvider";
import { useAuth } from "@/app/contexts/AuthProvider";
import { isDemoMode } from "@/app/utils/demoMode";

const deleteAccount = async (email, password) => {
	const { EmailAuthProvider, signInWithCredential } = await import("firebase/auth");
	const { auth } = await import("@/app/config/firebase");
	const { firebaseSignOut } = await import("@/app/utils/firebase/firebaseAuth");

	// Signing in again proves the person at the keyboard knows the password.
	await signInWithCredential(auth, EmailAuthProvider.credential(email, password));

	// This route also records the deleted account, so signing up again gives no second free trial.
	const response = await fetch("/api/stripe/delete-account", { method: "POST" });
	if (!response.ok) {
		const { error } = await response.json();
		throw new Error(error || "Failed to delete account");
	}
	await firebaseSignOut();
};

export default function DeleteAccountPage() {
	const router = useRouter();
	const { user } = useAuth();
	const { showNotification } = useNewNotification();
	const [showPassword, setShowPassword] = useState(false);
	const [password, setPassword] = useState("");
	const [error, setError] = useState("");
	const [deleting, setDeleting] = useState(false);

	const handleSubmit = async (e) => {
		e.preventDefault();
		if (!password) return setError("Enter your password to continue");

		if (isDemoMode) {
			showNotification("Demo mode: no account was deleted.");
			router.push("/profile");
			return;
		}

		setDeleting(true);
		setError("");
		try {
			await deleteAccount(user.email, password);
			router.push("/auth/signin");
		} catch (err) {
			console.error("Delete account error:", err);
			setError(
				["auth/invalid-credential", "auth/wrong-password"].includes(err.code)
					? "That password is not correct. Please try again."
					: err.message || "The account could not be deleted. Please try again."
			);
			setDeleting(false);
		}
	};

	return (
		<Modal isOpen noCloseButton onClose={() => router.push("/profile")}>
			<h1 className="text-2xl">Delete your account?</h1>
			<p className="text-gray-600 mt-2">
				This cancels your subscription and removes your account and chats. It can&apos;t be undone.
			</p>
			<form onSubmit={handleSubmit} className="mt-6">
				<label htmlFor="password" className="block text-sm mb-2">Your password</label>
				<div className="relative">
					<input
						id="password"
						type={showPassword ? "text" : "password"}
						autoComplete="current-password"
						value={password}
						onChange={(e) => setPassword(e.target.value)}
						aria-invalid={Boolean(error)}
						className={`w-full py-3 pl-4 pr-12 border rounded-full text-base focus:border-Primary-500 focus:outline-none ${error ? "border-red-500" : "border-gray-300"}`}
					/>
					<button
						type="button"
						onClick={() => setShowPassword(!showPassword)}
						aria-label={showPassword ? "Hide password" : "Show password"}
						className="absolute top-1/2 right-2 -translate-y-1/2 p-2.5"
					>
						<img src={showPassword ? "/assets/svgs/view-off.svg" : "/assets/svgs/view.svg"} alt="" className="w-5 h-5" />
					</button>
				</div>
				{error && <p role="alert" className="text-red-700 text-sm mt-2">{error}</p>}
				<div className="flex gap-3 mt-6">
					<Button type="secondary" full onClick={(e) => { e.preventDefault(); router.push("/profile"); }}>Cancel</Button>
					<Button type="custom" full isLoading={deleting} className="bg-red-600 text-white">Delete</Button>
				</div>
			</form>
		</Modal>
	);
}
