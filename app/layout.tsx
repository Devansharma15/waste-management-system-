'use client'
import { useState, useEffect } from "react";
import "./globals.css"
import {Inter} from 'next/font/google';

import {Toaster} from 'react-hot-toast';
import Header from "@/components/Header";
import Sidebar from "@/components/Sidebar";
import { appMetadata } from "./metadata";


const inter = Inter({
  subsets: ['latin'],

})

export default function RootLayout ({
  children
}:Readonly<
  {children: React.ReactNode}>) 
{
  const [sidebarOpen, setsidebarOpen] = useState(false);
  const [totalEarnings, setTotalEarnings] = useState(0);

  useEffect(() => {
    // Demo mode - get earnings from localStorage or default to 0
    const fetchTotalEarnings = () => {
      try {
        const userEmail = localStorage.getItem('userEmail');
        if(userEmail){
          // Get stored earnings from localStorage
          const storedEarnings = localStorage.getItem(`totalEarnings_${userEmail}`);
          if(storedEarnings){
            setTotalEarnings(parseFloat(storedEarnings) || 0);
          } else {
            setTotalEarnings(0);
          }
        } else {
          setTotalEarnings(0);
        }
      } catch (error) {
         console.error("Error fetching total earnings", error);
         setTotalEarnings(0);
      }
    }
    fetchTotalEarnings();

    // Listen for balance updates
    const handleBalanceUpdate = (event: CustomEvent) => {
      const userEmail = localStorage.getItem('userEmail');
      if(userEmail){
        localStorage.setItem(`totalEarnings_${userEmail}`, event.detail.toString());
        setTotalEarnings(event.detail);
      }
    };

    window.addEventListener("balanceUpdated", handleBalanceUpdate as EventListener);
    
    return () => {
      window.removeEventListener("balanceUpdated", handleBalanceUpdate as EventListener);
    };
  }, []);

  return (
    <html lang="en">
      <head>
        <title>{String(appMetadata.title) ?? 'Default Title'}</title>
        <meta name="description" content={appMetadata.description ?? 'Default description'} />
      </head>
      <body className={inter.className}>
        <div className="min-h-screen bg-gray-50 flex flex-col">
                <Header onMenuClick={() => setsidebarOpen(!sidebarOpen)} totalEarnings={totalEarnings}/>
              <div className="flex flex-1">
                    <Sidebar open={sidebarOpen}/>
                    <main className="flex-1 p-4 lg:p-8 ml-0 lg:ml-64 transition-all duration-300">
                        {children}
                    </main>
              </div> 
        </div>
        <Toaster/>
      </body>
    </html>
  );
}
