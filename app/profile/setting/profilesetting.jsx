import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "../../contexts/AuthProvider";
import { Spinner } from "@/app/components/Spinner";
import { EmailAuthProvider, reauthenticateWithCredential } from "firebase/auth";
import { auth } from "@/app/config/firebase";
import Button from "@/app/components/Button";
import { isDemoMode } from "@/app/utils/demoMode";

const ProfileSetting = () => {
	const router = useRouter();
	const { user, updateUser } = useAuth();
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState(null);
	const [successMessage, setSuccessMessage] = useState(null);
	const [formData, setFormData] = useState({
		name: "",
		email: "",
		phoneNumber: "",
		businessUrl: "",
		qualificationCriteria: "",
		notificationstate: false,
	});
	const [showPasswordForm, setShowPasswordForm] = useState(false);
	const [passwordData, setPasswordData] = useState({
		currentPassword: "",
		newPassword: "",
		confirmPassword: "",
	});

	useEffect(() => {
		if (user) {
			setFormData({
				name: user.name || "",
				email: user.email || "",
				phoneNumber: user.phoneNumber || "",
				businessUrl: user.businessUrl || "",
				qualificationCriteria: user.qualificationCriteria || "",
				notificationstate: user.notificationstate || false,
			});
		}
	}, [user]);

	const handleInputChange = (e) => {
		const { name, value, type, checked } = e.target;
		setFormData((prev) => ({
			...prev,
			[name]: type === "checkbox" ? checked : value,
		}));
		setError(null);
	};

	const handlePasswordChange = (e) => {
		const { name, value } = e.target;
		setPasswordData((prev) => ({
			...prev,
			[name]: value,
		}));
		setError(null);
	};

	const handleSaveProfile = async () => {
		try {
			setLoading(true);
			setSuccessMessage(null);
			setError(null);

			// The email is the login, so it is shown here but can't be changed.
			const { email, ...profile } = formData;

			if (isDemoMode) {
				updateUser(profile);
				setSuccessMessage("Saved for this visit. Demo mode doesn't store changes.");
				return;
			}

			const response = await fetch(`/api/users?id=${user.uid}`, {
				method: "PUT",
				headers: {
					"Content-Type": "application/json",
				},
				body: JSON.stringify(profile),
			});

			if (!response.ok) {
				const errorData = await response.json();
				throw new Error(errorData.error || "Failed to update profile");
			}

			const updatedUser = await response.json();
			updateUser(updatedUser);
			setSuccessMessage("Profile updated successfully!");
			setTimeout(() => setSuccessMessage(null), 3000);
		} catch (err) {
			console.error("Error updating profile:", err);
			setError(err.message || "Failed to update profile");
		} finally {
			setLoading(false);
		}
	};

	const handleChangePassword = async () => {
		try {
			setLoading(true);
			setSuccessMessage(null);
			setError(null);

			if (passwordData.newPassword !== passwordData.confirmPassword) {
				throw new Error("Passwords do not match");
			}

			if (passwordData.newPassword.length < 8) {
				throw new Error("Password must be at least 8 characters");
			}

			if (isDemoMode) {
				setSuccessMessage("Demo mode: no password was changed.");
				setShowPasswordForm(false);
				return;
			}

			if (!auth.currentUser?.email) {
				throw new Error("Please sign in again before changing your password");
			}

			const credential = EmailAuthProvider.credential(
				auth.currentUser.email,
				passwordData.currentPassword
			);
			await reauthenticateWithCredential(auth.currentUser, credential);

			const response = await fetch(`/api/auth/change-password`, {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
				},
				body: JSON.stringify({
					newPassword: passwordData.newPassword,
				}),
			});

			if (!response.ok) {
				const errorData = await response.json();
				throw new Error(errorData.error || "Failed to change password");
			}

			// Changing the password ends every session, this one included.
			const { firebaseSignIn } = await import("@/app/utils/firebase/firebaseAuth");
			await firebaseSignIn(auth.currentUser.email, passwordData.newPassword);

			setSuccessMessage("Password changed successfully!");
			setPasswordData({
				currentPassword: "",
				newPassword: "",
				confirmPassword: "",
			});
			setShowPasswordForm(false);
			setTimeout(() => setSuccessMessage(null), 3000);
		} catch (err) {
			console.error("Error changing password:", err);
			setError(err.message || "Failed to change password");
		} finally {
			setLoading(false);
		}
	};

	if (!user) {
		return <Spinner />;
	}

	return (
		<div className="w-full p-6 overflow-y-auto flex-1" style={{ color: "#171717" }}>
			{/* Success Message */}
			{successMessage && (
				<div className="mb-4 p-4 bg-green-50 border border-green-200 rounded-lg">
					<p className="text-green-800">{successMessage}</p>
				</div>
			)}

			{/* Error Message */}
			{error && (
				<div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg">
					<p className="text-red-800">{error}</p>
				</div>
			)}

			{/* Profile Information Section */}
			<div className="space-y-6">
				<div>
					<h2 className="text-2xl font-cabinet font-bold mb-6" style={{ color: "#171717" }}>Profile Settings</h2>

					{/* Name */}
					<div className="mb-4">
						<label htmlFor="name" className="block text-sm font-medium mb-1" style={{ color: "#171717" }}>
							Name
						</label>
						<input
							type="text"
							name="name"
							id="name"
							value={formData.name}
							onChange={handleInputChange}
							className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-Primary-500"
							placeholder="Enter your name"
						/>
					</div>

					{/* Email */}
					<div className="mb-4">
						<label htmlFor="email" className="block text-sm font-medium mb-1" style={{ color: "#171717" }}>
							Email
						</label>
						<input
							type="email"
							name="email"
							id="email"
							value={formData.email}
							readOnly
							aria-describedby="email-hint"
							className="w-full px-4 py-2 border border-gray-300 rounded-lg bg-gray-100 text-gray-600 focus:outline-none focus:ring-2 focus:ring-Primary-500"
						/>
						<p id="email-hint" className="mt-1 text-sm text-gray-600">You sign in with this address, so it can&apos;t be changed here.</p>
					</div>

					{/* Phone Number */}
					<div className="mb-4">
						<label htmlFor="phoneNumber" className="block text-sm font-medium mb-1" style={{ color: "#171717" }}>
							Phone Number
						</label>
						<input
							type="tel"
							name="phoneNumber"
							id="phoneNumber"
							value={formData.phoneNumber}
							onChange={handleInputChange}
							className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-Primary-500"
							placeholder="Enter your phone number"
						/>
					</div>

					{/* Business URL */}
					<div className="mb-4">
						<label htmlFor="businessUrl" className="block text-sm font-medium mb-1" style={{ color: "#171717" }}>
							Business URL
						</label>
						<input
							type="url"
							name="businessUrl"
							id="businessUrl"
							value={formData.businessUrl}
							onChange={handleInputChange}
							className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-Primary-500"
							placeholder="https://example.com"
						/>
					</div>

					{/* Qualification Criteria */}
					<div className="mb-4">
						<label htmlFor="qualificationCriteria" className="block text-sm font-medium mb-1" style={{ color: "#171717" }}>
							Qualification Criteria
						</label>
						<textarea
							name="qualificationCriteria"
							id="qualificationCriteria"
							value={formData.qualificationCriteria}
							onChange={handleInputChange}
							className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-Primary-500"
							placeholder="e.g., Budget, timeline, location"
							rows="4"
						/>
					</div>

					{/* Notifications */}
					<div className="mb-6">
						<label className="flex items-center">
							<input
								type="checkbox"
								name="notificationstate"
								checked={formData.notificationstate}
								onChange={handleInputChange}
								className="w-4 h-4 text-blue-600 border border-gray-300 rounded focus:ring-2 focus:ring-Primary-500"
							/>
						<span className="ml-2 text-sm font-medium" style={{ color: "#171717" }}>
								Email me finished chats
							</span>
						</label>
					</div>

					{/* Save Profile Button */}
					<div className="mb-8">
						<Button
							onClick={handleSaveProfile}
							disabled={loading}
							className="w-full"
						>
							{loading ? "Saving..." : "Save Profile"}
						</Button>
					</div>
				</div>

				{/* Password Change Section */}
				<div className="border-t-2 border-gray-200 pt-6">
					<h3 className="text-lg font-cabinet font-bold mb-4" style={{ color: "#171717" }}>Security</h3>

					{!showPasswordForm ? (
						<button
							onClick={() => setShowPasswordForm(true)}
							className="px-4 py-2 bg-Primary-500 text-white rounded-lg hover:opacity-90 transition-colors font-medium"
						>
							Change Password
						</button>
					) : (
						<div>
							<div className="mb-4">
								<label htmlFor="currentPassword" className="block text-sm font-medium mb-1" style={{ color: "#171717" }}>
									Current Password
								</label>
								<input
									type="password"
									name="currentPassword"
									id="currentPassword"
									value={passwordData.currentPassword}
									onChange={handlePasswordChange}
									className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-Primary-500"
									placeholder="Enter current password"
								/>
							</div>

							<div className="mb-4">
								<label htmlFor="newPassword" className="block text-sm font-medium mb-1" style={{ color: "#171717" }}>
									New Password
								</label>
								<input
									type="password"
									name="newPassword"
									id="newPassword"
									value={passwordData.newPassword}
									onChange={handlePasswordChange}
									className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-Primary-500"
									placeholder="Enter new password"
								/>
							</div>

							<div className="mb-4">
								<label htmlFor="confirmPassword" className="block text-sm font-medium mb-1" style={{ color: "#171717" }}>
									Confirm Password
								</label>
								<input
									type="password"
									name="confirmPassword"
									id="confirmPassword"
									value={passwordData.confirmPassword}
									onChange={handlePasswordChange}
									className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-Primary-500"
									placeholder="Confirm new password"
								/>
							</div>

							<div className="flex gap-3">
								<button
									onClick={handleChangePassword}
									disabled={loading}
									className="flex-1 px-4 py-2 bg-Primary-500 text-white rounded-lg hover:opacity-90 transition-colors font-medium disabled:opacity-50"
								>
									{loading ? "Updating..." : "Update Password"}
								</button>
								<button
									onClick={() => setShowPasswordForm(false)}
									className="flex-1 px-4 py-2 bg-gray-200 rounded-lg hover:bg-gray-300 transition-colors font-medium"
									style={{ color: "#171717" }}
								>
									Cancel
								</button>
							</div>
						</div>
					)}
				</div>
			</div>
		</div>
	);
};

export default ProfileSetting;
