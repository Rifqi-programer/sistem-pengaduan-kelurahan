import { CategoriesSection } from "@/components/landing/categories-section";
import { Footer } from "@/components/landing/footer";
import { HeroTrackSection } from "@/components/landing/hero-track-section";
import { Navbar } from "@/components/landing/navbar";
import { StatsSection } from "@/components/landing/stats-section";
import { WorkflowSection } from "@/components/landing/workflow-section";

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC]">
      <Navbar />
      <main className="flex-1">
        <HeroTrackSection />
        <StatsSection />
        <WorkflowSection />
        <CategoriesSection />
      </main>
      <Footer />
    </div>
  );
}
