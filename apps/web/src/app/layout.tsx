import type { Metadata } from "next";
import { Marcellus, Sora } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/lib/auth";
import { I18nProvider } from "@/lib/i18n";
import { ThemeProvider } from "@/lib/theme";
import { NavBar } from "@/components/nav-bar";

const sora = Sora({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-sora",
  display: "swap",
});
const marcellus = Marcellus({
  subsets: ["latin"],
  weight: ["400"],
  variable: "--font-marcellus",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Avalon — Álbum de estampillas digital",
  description: "Colecciona, intercambia y crea álbumes de estampillas digitales.",
};

// Evita el parpadeo de tema: fija data-theme antes de hidratar.
const themeScript = `(function(){try{var t=localStorage.getItem('avalon_theme');document.documentElement.dataset.theme=(t==='light'||t==='dark')?t:'dark';}catch(e){document.documentElement.dataset.theme='dark';}})();`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="es"
      data-theme="dark"
      className={`${sora.variable} ${marcellus.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <ThemeProvider>
          <I18nProvider>
            <AuthProvider>
              <div className="flex min-h-screen">
                <NavBar />
                <main className="flex-1 overflow-x-hidden">
                  <div className="mx-auto max-w-[1320px] px-6 py-8">{children}</div>
                </main>
              </div>
            </AuthProvider>
          </I18nProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
