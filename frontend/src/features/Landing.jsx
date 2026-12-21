import Header from "./Header";
import Hero from "./Hero";
import Features from "./Features";
import Security from "./Security";
import ContactSection from "./ContactSection";
import Footer from "./Footer";

export default function Landing() {
  return (
    <div className="min-h-screen overflow-x-hidden">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-brand focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-[#fff]"
      >
        Skip to main content
      </a>
      <Header />
      <main id="main">
        <Hero />
        <Features />
        <Security />
        <ContactSection />
      </main>
      <Footer />
    </div>
  );
}
