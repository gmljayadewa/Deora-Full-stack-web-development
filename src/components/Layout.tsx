import type { ReactNode } from "react";
import { AuthProvider } from "../context/AuthContext";
import { CartProvider } from "../context/CartContext";
import Navbar from "./Navbar";
import Footer from "./Footer";
import DeoLauncher from "./DeoLauncher";
import StorefrontFrame from "./StorefrontFrame";

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <AuthProvider>
      <CartProvider>
        <StorefrontFrame
          header={<Navbar />}
          footer={<Footer />}
          launcher={<DeoLauncher />}
        >
          {children}
        </StorefrontFrame>
      </CartProvider>
    </AuthProvider>
  );
}
