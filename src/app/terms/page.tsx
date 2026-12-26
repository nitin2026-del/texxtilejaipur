'use client';

import React, { useState } from 'react';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { BottomNav } from '@/components/BottomNav';
import { CartSidebar } from '@/components/CartSidebar';
import { CheckoutModal } from '@/components/CheckoutModal';

export default function TermsOfServicePage() {
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);

  return (
    <main className="min-h-screen bg-[#FDFBF7] text-zinc-900 pb-24">
      <Navbar onCartOpen={() => setCartOpen(true)} />
      <CartSidebar 
        isOpen={cartOpen} 
        onClose={() => setCartOpen(false)} 
        onCheckout={() => { setCartOpen(false); setCheckoutOpen(true); }} 
      />
      <CheckoutModal 
        isOpen={checkoutOpen} 
        onClose={() => setCheckoutOpen(false)} 
      />
      <BottomNav onCartOpen={() => setCartOpen(true)} />

      <div className="pt-32 px-6 max-w-3xl mx-auto">
        <h1 className="text-4xl font-serif font-bold text-zinc-900 mb-8">Terms of Service</h1>
        
        <div className="prose prose-zinc max-w-none text-zinc-700 space-y-6">
          <p>Last Updated: {new Date().toLocaleDateString()}</p>
          
          <h2 className="text-2xl font-serif font-bold text-zinc-900 mt-8 mb-4">1. Acceptance of Terms &amp; Legal Entity</h2>
          <p>
            By accessing and using Textile Jaipur&apos;s website (<strong>www.textilejaipur.com</strong>), you accept and agree to be bound by the terms and provisions of this agreement. This website is owned and operated by <strong>HIYA INTERNATIONAL</strong> (Proprietor: <strong>Priyanshu Gupta</strong>), Jaipur Export Zone, Jaipur, Rajasthan 302001, India. For any business, billing, or legal inquiries, contact <strong>priyanshug863@gmail.com</strong> or <strong>+91 63784 80787</strong> (customer support: <strong>textileofrajasthan.info@gmail.com</strong> / <strong>+91 87646 55537</strong>).
          </p>

          <h2 className="text-2xl font-serif font-bold text-zinc-900 mt-8 mb-4">2. Handcrafted Goods Disclaimer</h2>
          <p>
            Please note that our products are entirely handcrafted by artisans. Due to this nature, slight irregularities in color, print, and weave are not defects but rather the hallmark of an authentic handcrafted product.
          </p>
          
          <h2 className="text-2xl font-serif font-bold text-zinc-900 mt-8 mb-4">3. Prices and Payments</h2>
          <p>
            All product prices are displayed clearly on every product card and product page in your selected currency (INR, USD, EUR, GBP, AUD, NZD, CAD, AED, or MXN). Standard worldwide shipping is free on all orders. Current catalog price ranges are:
          </p>
          <div className="overflow-x-auto not-prose my-4 rounded-xl border border-zinc-200 bg-white">
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="bg-zinc-50 border-b border-zinc-200 text-zinc-700">
                  <th className="p-3 font-semibold">Product Category</th>
                  <th className="p-3 font-semibold">Price Range (INR)</th>
                  <th className="p-3 font-semibold">Approx. USD</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 text-zinc-700">
                <tr><td className="p-3">Handcrafted Cotton Tote Bags</td><td className="p-3">₹1,880 – ₹2,100</td><td className="p-3">$20 – $22</td></tr>
                <tr><td className="p-3">Velvet Embroidered Vests</td><td className="p-3">₹5,200 – ₹5,999</td><td className="p-3">$54 – $62</td></tr>
                <tr><td className="p-3">Cotton Suzani Dresses</td><td className="p-3">₹5,500</td><td className="p-3">$57</td></tr>
                <tr><td className="p-3">Cotton Suzani Jackets</td><td className="p-3">₹5,600 – ₹5,950</td><td className="p-3">$58 – $62</td></tr>
                <tr><td className="p-3">TNT Suzani Jackets</td><td className="p-3">₹5,200 – ₹6,900</td><td className="p-3">$54 – $72</td></tr>
                <tr><td className="p-3">Corduroy Embroidered Jackets</td><td className="p-3">₹6,785 – ₹7,589</td><td className="p-3">$71 – $79</td></tr>
                <tr><td className="p-3">Velvet Short Kimonos</td><td className="p-3">₹6,850 – ₹7,890</td><td className="p-3">$71 – $82</td></tr>
                <tr><td className="p-3">Velvet Suzani Jackets</td><td className="p-3">₹5,200 – ₹8,596</td><td className="p-3">$54 – $89</td></tr>
                <tr><td className="p-3">Long Suzani Kimonos (Cotton / Velvet)</td><td className="p-3">₹7,952 – ₹8,596</td><td className="p-3">$83 – $89</td></tr>
                <tr><td className="p-3">Velvet Fur Body Warmers</td><td className="p-3">₹7,350 – ₹8,500</td><td className="p-3">$76 – $88</td></tr>
                <tr><td className="p-3">Velvet Printed Fur Jackets</td><td className="p-3">₹10,500 – ₹15,699</td><td className="p-3">$109 – $163</td></tr>
              </tbody>
            </table>
          </div>
          <p>
            All prices are subject to change without notice. We make every effort to provide you with the most accurate, up-to-date pricing. However, pricing errors may occasionally occur. If an item&apos;s correct price is higher than our stated price, we will, at our discretion, either contact you for instructions before shipping or cancel your order and notify you of such cancellation.
          </p>

          <h2 className="text-2xl font-serif font-bold text-zinc-900 mt-8 mb-4">4. Shipping, Duties &amp; Returns</h2>
          <p>
            We offer free worldwide UPS Express shipping on all orders, with export paperwork and customs duties handled by Textile Jaipur so there are no surprise customs fees at delivery. For full delivery estimates and tracking details, see our{' '}
            <a href="/shipping" className="text-brand-700 font-semibold underline">Shipping Policy</a>. Eligible unworn items with original tags may be returned or exchanged within 14 days of delivery per our{' '}
            <a href="/refund-policy" className="text-brand-700 font-semibold underline">Return &amp; Refund Policy</a>.
          </p>

          <h2 className="text-2xl font-serif font-bold text-zinc-900 mt-8 mb-4">5. Governing Law</h2>
          <p>
            These terms and conditions are governed by and construed in accordance with the laws of Rajasthan, India and you irrevocably submit to the exclusive jurisdiction of the courts in that State or location.
          </p>
        </div>
      </div>
      
      <div className="mt-20">
        <Footer />
      </div>
    </main>
  );
}
