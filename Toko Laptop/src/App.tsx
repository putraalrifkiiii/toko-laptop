import { useEffect } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import CompareTray from "@/components/CompareTray";
import Home from "@/pages/Home";
import Products from "@/pages/Products";
import ProductDetail from "@/pages/ProductDetail";
import Recommendation from "@/pages/Recommendation";
import Cart from "@/pages/Cart";
import Checkout from "@/pages/Checkout";
import RequireAdmin from "@/components/admin/RequireAdmin";
import AdminDashboard from "@/pages/admin/AdminDashboard";
import AdminLogin from "@/pages/admin/AdminLogin";
import AdminAHP from "@/pages/admin/AdminAHP";
import AdminLaptops from "./pages/admin/AdminLaptops";

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export default function App() {
  const { pathname } = useLocation();

  // Area admin: tanpa navbar/footer toko, halaman user tetap tidak berubah
  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    return (
      <>
        <ScrollToTop />
        <Routes>
          <Route path="/admin/login" element={<AdminLogin />} />
          <Route
            path="/admin"
            element={
              <RequireAdmin>
                <AdminDashboard />
              </RequireAdmin>
            }
          />
          <Route
            path="/admin/ahp"
            element={
              <RequireAdmin>
                <AdminAHP />
              </RequireAdmin>
            }
          />
          <Route
            path="/admin/laptops"
            element={
              <RequireAdmin>
                <AdminLaptops />
              </RequireAdmin>
            }
          />
          <Route path="/admin/*" element={<Navigate to="/admin" replace />} />
        </Routes>
      </>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <ScrollToTop />
      <Navbar />
      <main className="flex-1">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/produk" element={<Products mode="all" />} />
          <Route
            path="/kategori/:slug"
            element={<Products mode="category" />}
          />
          <Route path="/promo" element={<Products mode="promo" />} />
          <Route path="/rekomendasi" element={<Recommendation />} />
          <Route path="/produk/:id" element={<ProductDetail />} />
          <Route path="/keranjang" element={<Cart />} />
          <Route path="/checkout" element={<Checkout />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <Footer />
      <CompareTray />
    </div>
  );
}
