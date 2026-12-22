"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { Sheet, SheetTrigger } from "@/components/ui/sheet";
import { MobileNav } from "@/components/navigation/MobileNav";
import { DesktopNav } from "@/components/navigation/DesktopNav";
import { Button } from "@/components/ui/button";
import { InsureTalkWordmark } from "@/components/InsureTalkWordmark";
import { Menu } from "lucide-react";

const NavMenu = () => {
  const [isOpen, setIsOpen] = useState(false);
  const pathname = usePathname();

  return (
    <>
      {/* Liquid Glass SVG Displacement Filter (placed once) */}
      <svg
        width="0"
        height="0"
        style={{ position: "absolute", pointerEvents: "none" }}
        aria-hidden="true"
      >
        <defs>
          <filter
            id="liquid-glass-filter"
            x="-15%"
            y="-15%"
            width="130%"
            height="130%"
            colorInterpolationFilters="sRGB"
          >
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.012 0.045"
              numOctaves={2}
              seed={7}
              result="noise"
            />
            <feGaussianBlur
              in="noise"
              stdDeviation={2.5}
              result="smoothNoise"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="smoothNoise"
              scale={21}
              xChannelSelector="R"
              yChannelSelector="G"
            />
          </filter>
        </defs>
      </svg>

      <header className="sticky top-0 z-50 h-16 bg-card/85 backdrop-blur-md border-b border-border flex items-center px-4">
        {/* Desktop Liquid Glass Navigation */}
        <div className="hidden md:flex w-full max-w-7xl mx-auto items-center justify-between gap-4">
          <DesktopNav pathname={pathname} />
        </div>

        {/* Mobile Header + Sheet */}
        <div className="flex md:hidden w-full items-center justify-between">
          <Sheet open={isOpen} onOpenChange={setIsOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="Toggle menu">
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <MobileNav pathname={pathname} setIsOpen={setIsOpen} />
          </Sheet>
          <InsureTalkWordmark size="sm" />
          <div className="w-9" />
        </div>
      </header>
    </>
  );
};

export { NavMenu };
