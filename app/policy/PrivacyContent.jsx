import * as React from "react";

function PrivacyContent() {
  return (
    <div className="flex flex-col w-full">
      <div className="flex flex-col w-full">
        <div className="mt-2 mb-10 text-base tracking-tight leading-7 text-gray-900">
          
          {/* Privacy Policy Section */}
          <h2 className="text-2xl font-semibold">Privacy Policy for Ballpitt</h2>
          <p className="mt-1">Effective Date: 1 January 2025</p>
          <p className="mt-4">
            Ballpitt ("we," "us," "our") values your privacy. This Privacy Policy explains how we collect, use, and protect your personal information.
          </p>

          <h3 className="text-xl font-semibold mt-6">1. Information We Collect</h3>
          <ul className="list-disc ml-6 mt-2">
            <li>
              <strong>Personal Information:</strong> Name, email address, business details, and what you write in a chat.
            </li>
            <li>
              <strong>Usage Data:</strong> Information about how you interact with the Platform, including device information and cookies.
            </li>
          </ul>

          <h3 className="text-xl font-semibold mt-6">2. How We Use Your Information</h3>
          <ul className="list-disc ml-6 mt-2">
            <li>To provide and improve our services.</li>
            <li>To send chat transcripts to the business you chatted with.</li>
            <li>To ensure security and prevent fraud or identity theft.</li>
          </ul>

          <h3 className="text-xl font-semibold mt-6">3. Data Sharing</h3>
          <p className="mt-2">
            We do not sell your data. It is shared only with the services that run the Platform: Firebase (accounts and messages), Google Gemini (AI replies), Stripe (payments), Resend (email) and Google Sheets (transcript export).
          </p>

          <h3 className="text-xl font-semibold mt-6">4. Children’s Privacy</h3>
          <p className="mt-2">
            Users under 18 must obtain parental consent before using the Platform. We do not knowingly collect personal data from minors without such consent.
          </p>

          <h3 className="text-xl font-semibold mt-6">5. Data Security</h3>
          <p className="mt-2">
            We implement security measures to protect your data, including email verification to prevent fraud and identity theft.
          </p>

          <h3 className="text-xl font-semibold mt-6">6. Your Rights</h3>
          <p className="mt-2">You have the right to access, correct, or delete your personal data.</p>

          <h3 className="text-xl font-semibold mt-6">7. Changes to This Policy</h3>
          <p className="mt-2">
            We may update this Privacy Policy periodically. Changes will be posted on this page with an updated effective date.
          </p>
        </div>
      </div>
    </div>
  );
}

export default PrivacyContent;