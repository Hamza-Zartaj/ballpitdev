import NavBar from "./components/NavBar";
import HeroSection from "./components/HeroSection";
import ChatForm from "./components/ChatForm";
import LeadDeliverySection from "./components/LeadDeliverySection";
import VideoExplainer from "./components/VideoExplainer";
import CoreValueSection from "./components/CoreValueSection";
import EndCTA from "./components/EndCTA";
import Footer from "./components/Footer";

export default function LandingPage() {
  return (
    <>
      <NavBar />
      <main>
        <HeroSection />
        <ChatForm />
        <LeadDeliverySection />
        <VideoExplainer />
        <CoreValueSection />
        <EndCTA />
      </main>
      <Footer />
    </>
  );
}
