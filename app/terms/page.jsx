import * as React from "react";
import Header from "../components/Header";
import PrivacyContent from "./PrivacyContent";

function PrivacyLayout() {
  return (
    <div className="flex overflow-hidden relative flex-col mx-auto w-full bg-white">
      <Header text="Terms and Conditions" />
      <div className="px-6 pt-[90px]">
        <PrivacyContent />
      </div>
    </div>
  );
}

export default PrivacyLayout;