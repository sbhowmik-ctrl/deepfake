import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { AuthProvider } from "@/context/auth-context";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "TruthLens AI",
  description: "Deepfake image detection powered by AI",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`dark ${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="relative min-h-full flex flex-col bg-[var(--background)] text-[var(--foreground)]">
        {/* Animated scene background */}
        <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
          {/* Perspective grid */}
          <div
            className="absolute inset-0"
            style={{
              backgroundImage:
                "linear-gradient(rgba(34,211,238,0.025) 1px, transparent 1px), linear-gradient(90deg, rgba(34,211,238,0.025) 1px, transparent 1px)",
              backgroundSize: "64px 64px",
            }}
          />
          {/* Ambient orb — top-left cyan */}
          <div className="animate-orb-a absolute -left-[15%] -top-[15%] h-[70%] w-[70%] rounded-full bg-cyan-500/[0.05] blur-[100px]" />
          {/* Ambient orb — bottom-right violet */}
          <div className="animate-orb-b absolute -bottom-[15%] -right-[15%] h-[70%] w-[70%] rounded-full bg-violet-500/[0.05] blur-[100px]" />
          {/* Center diffuse glow */}
          <div className="absolute left-[30%] top-[30%] h-[50%] w-[50%] rounded-full bg-cyan-400/[0.025] blur-[80px]" />
          {/* Vignette */}
          <div
            className="absolute inset-0"
            style={{
              background:
                "radial-gradient(ellipse at center, transparent 40%, rgba(5,7,9,0.7) 100%)",
            }}
          />
        </div>

        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
