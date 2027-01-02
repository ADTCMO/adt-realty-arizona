"use client";
import Script from "next/script";
import {useEffect} from "react";
import {usePathname} from "next/navigation";
type Tracker = {page:()=>void};
export default function SiteAnalytics(){
 const pathname=usePathname();
 useEffect(()=>{(window as Window & {ADTTracking?:Tracker}).ADTTracking?.page()},[pathname]);
 return <Script id="adt-tracking-consent" src="/adt-tracking.js?v=4" strategy="afterInteractive"/>;
}

