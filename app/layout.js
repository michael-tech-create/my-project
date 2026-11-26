import "./globals.css";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import AIAssistant from "@/components/ai/AIAssistant";
import Providers from "./providers";

export const metadata = {
  title: "Campus SkillHub | Skills, services and opportunities",
  description:
    "Discover student services and build a professional presence with Campus SkillHub, a campus-powered talent marketplace.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="antialiased">
        <Providers>
          <Navbar />
          <div className="min-h-[65vh]">{children}</div>
          <Footer />
          <AIAssistant />
        </Providers>
      </body>
    </html>
  );
}
