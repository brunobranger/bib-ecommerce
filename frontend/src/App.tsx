import { BrowserRouter, Routes, Route, Navigate } from 'react-router'
import Navbar from './components/layout/Navbar'
import Home from './pages/Home'
import ProductsSection from './components/product/ProductsSection'
import Auth from './pages/Auth'
import CartScreen from './pages/Cart'
import { CartProvider } from './context/CartContext'
import { AuthProvider } from './context/AuthContext'
import ProductDetailsPage from './pages/ProductDetailsPage'
import UserProfile from './pages/UserProfile'
import { useAuth } from './context/AuthContext'

import AdminPanel from './pages/AdminPanel'

// Component to protect the route /profile
const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
    const { isAuthenticated, loading } = useAuth()

    if (loading) return null // Avoid flickers while loading localStorage
    return isAuthenticated ? children : <Navigate to="/login" replace />
}

const AdminRoute = ({ children }: { children: React.ReactNode }) => {
    const { isAuthenticated, loading, user } = useAuth()
    if (loading) return null
    if (!isAuthenticated) return <Navigate to="/login" replace />
    if (user?.role !== 'admin') return <Navigate to="/" replace />
    return children
}

function App() {
    return (
        <AuthProvider>
            <CartProvider>
                <BrowserRouter>
                    <div className="min-h-screen bg-white">
                        <Navbar />
                        <Routes>
                            <Route
                                path="/admin"
                                element={
                                    <AdminRoute>
                                        <AdminPanel />
                                    </AdminRoute>
                                }
                            />
                            <Route path="/" element={<Home />} />
                            <Route path="/category/:slug" element={<ProductsSection />} />
                            <Route
                                path="/category/:categorySlug/:subcategorySlug"
                                element={<ProductsSection />}
                            />
                            <Route path="/product/:slug" element={<ProductDetailsPage />} />{' '}
                            <Route path="/products" element={<ProductsSection />} />
                            <Route path="/login" element={<Auth />} />
                            <Route path="/cart" element={<CartScreen />} />
                            {/* FIX: Ahora la ruta de perfil está protegida */}
                            <Route
                                path="/profile"
                                element={
                                    <ProtectedRoute>
                                        <UserProfile />
                                    </ProtectedRoute>
                                }
                            />
                        </Routes>
                    </div>
                </BrowserRouter>
            </CartProvider>
        </AuthProvider>
    )
}

export default App
