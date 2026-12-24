/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef, useState, useEffect, useMemo } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Users,
  Briefcase,
  ShoppingBag,
  Wind,
  CheckCircle2,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  MapPin,
  Clock,
  Car,
  Loader2,
  AlertCircle,
  Route,
} from 'lucide-react';
import { useApp } from '../lib/store';
import { Vehicle } from '../types';
import { calculateAuthoritativeFare, formatLKR, resolveCategoryPricingTiers } from '../lib/fareEngine';
import { calculateRouteDistance, RouteDistanceResult } from '../lib/routeDistanceService';
import {
  getActivePublicVehicles,
  getCategoryFallbackImage,
  normalizeVehicleImageUrl,
} from '../lib/vehicleHelpers';
import { OptimizedImage } from './OptimizedImage';

interface VehicleSelectionCarouselProps {
  pickupLocation: string;
  destinationLocation: string;
  pickupDate: string;
  pickupTime: string;
  passengerCount?: number;
  luggageCount?: number;
  selectedVehicleId: string;
  onSelectVehicle: (vehicleId: string) => void;
  onContinueBooking: (vehicleId?: string) => void;
  serviceType?: string;
  className?: string;
  onRouteCalculated?: (route: RouteDistanceResult) => void;
}

interface DisplayVehicleItem {
  id: string;
  name: string;
  modelSubtitle: string;
  classLabel: string;
  category: Vehicle['category'];
  passengers: number;
  largeLuggage: number;
  handLuggage: number;
  acLabel: string;
  imageUrl: string;
  description: string;
  plateNumber: string;
  rawVehicle: Vehicle;
}

export const VehicleSelectionCarousel: React.FC<VehicleSelectionCarouselProps> = ({
  pickupLocation,
  destinationLocation,
  pickupDate,
  pickupTime,
  passengerCount,
  luggageCount,
  selectedVehicleId,
  onSelectVehicle,
  onContinueBooking,
  serviceType = 'AIRPORT DROP',
  className = '',
  onRouteCalculated,
}) => {
  const {
    vehicles,
    fareRules,
    currencies,
    currency,
    formatFare,
    isFirebaseActive,
    isPublicDataLoaded,
  } = useApp();

  const sliderRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);
  const [activeSlideIndex, setActiveSlideIndex] = useState(0);

  // Dynamic Route Distance & Live Fare Calculation State
  const [routeResult, setRouteResult] = useState<RouteDistanceResult | null>(null);
  const [isCalculatingRoute, setIsCalculatingRoute] = useState(false);

  // Trigger dynamic driving route calculation whenever pickup or destination changes
  useEffect(() => {
    const p = pickupLocation?.trim();
    const d = destinationLocation?.trim();

    if (!p || p.length < 3 || !d || d.length < 3) {
      setRouteResult(null);
      setIsCalculatingRoute(false);
      return;
    }

    let isMounted = true;
    setIsCalculatingRoute(true);

    const debounceTimer = setTimeout(async () => {
      try {
        const res = await calculateRouteDistance(p, d, fareRules);
        if (isMounted) {
          setRouteResult(res);
          setIsCalculatingRoute(false);
          if (onRouteCalculated) {
            onRouteCalculated(res);
          }
        }
      } catch (err) {
        if (isMounted) {
          setIsCalculatingRoute(false);
        }
      }
    }, 400);

    return () => {
      isMounted = false;
      clearTimeout(debounceTimer);
    };
  }, [pickupLocation, destinationLocation, fareRules, onRouteCalculated]);

  // Mouse drag-to-scroll state for desktop
  const [isMouseDown, setIsMouseDown] = useState(false);
  const [startX, setStartX] = useState(0);
  const [scrollLeftState, setScrollLeftState] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  // The 6 requested vehicle configurations with fallback images & metadata
  const CAROUSEL_SPECS = [
    {
      id: 'veh-mini-car',
      preferredName: 'BUDGET MINI CAR',
      modelSubtitle: 'Suzuki Alto / Wagon R',
      classLabel: 'Economy Class',
      passengers: 3,
      largeLuggage: 2,
      handLuggage: 1,
      acLabel: 'Fully Air-Conditioned',
      fallbackImage: '/assets/images/regenerated_image_1793161723258.webp',
      category: 'Mini Car' as const,
    },
    {
      id: 'veh-sedan-std',
      preferredName: 'SEDAN CAR',
      modelSubtitle: 'Toyota Premio / Allion / Axio',
      classLabel: 'Executive Business Class',
      passengers: 4,
      largeLuggage: 3,
      handLuggage: 2,
      acLabel: 'Dual-Zone Climate Control',
      fallbackImage: '/assets/images/regenerated_image_1793163512211.webp',
      category: 'SEDAN CAR' as const,
    },
    {
      id: 'veh-shuttle',
      preferredName: 'SHUTTLE',
      modelSubtitle: 'Toyota HiAce Minibus Shuttle',
      classLabel: 'Group Shuttle Class',
      passengers: 7,
      largeLuggage: 5,
      handLuggage: 4,
      acLabel: 'Dual Air-Conditioned',
      fallbackImage: '/assets/images/regenerated_image_1793465213680.webp',
      category: 'Mini Van' as const,
    },
    {
      id: 'veh-suv-4wd',
      preferredName: 'SUV CAR',
      modelSubtitle: 'Toyota Prado / Fortuner 4x4',
      classLabel: 'Luxury All-Wheel SUV',
      passengers: 5,
      largeLuggage: 4,
      handLuggage: 3,
      acLabel: 'Tri-Zone Climate Control',
      fallbackImage: '/assets/images/regenerated_image_1793464744920.webp',
      category: 'SUV CAR' as const,
    },
    {
      id: 'veh-kdh-flat',
      preferredName: 'KDH FLAT ROOF',
      modelSubtitle: 'Toyota KDH Flat Roof 200',
      classLabel: 'VIP Touring Van',
      passengers: 8,
      largeLuggage: 6,
      handLuggage: 5,
      acLabel: 'Dual High-Capacity A/C',
      fallbackImage: '/assets/images/vehicle_premium_van_1793121943671.webp',
      category: 'KDH FLAT ROOF' as const,
    },
    {
      id: 'veh-kdh-high',
      preferredName: 'KDH HIGH ROOF',
      modelSubtitle: 'Toyota KDH High-Roof Commuter GL',
      classLabel: 'Executive High-Roof VIP',
      passengers: 10,
      largeLuggage: 8,
      handLuggage: 6,
      acLabel: 'Rear Climate Control A/C',
      fallbackImage: '/assets/images/regenerated_image_1793464621511.webp',
      category: 'KDH HIGH ROOF' as const,
    },
  ];

  // Derive active vehicles dynamically from Admin / Store
  const carouselVehicles: DisplayVehicleItem[] = useMemo(() => {
    const sourceVehicles = getActivePublicVehicles(vehicles);

    // Wait for live Firestore fleet instead of flashing outdated 6-vehicle static defaults
    if (!sourceVehicles || sourceVehicles.length === 0) {
      if (isFirebaseActive && !isPublicDataLoaded) {
        return [];
      }
      if (isFirebaseActive) {
        return [];
      }
      return CAROUSEL_SPECS.map((spec) => ({
        id: spec.id,
        name: spec.preferredName,
        modelSubtitle: spec.modelSubtitle,
        classLabel: spec.classLabel,
        category: spec.category,
        passengers: spec.passengers,
        largeLuggage: spec.largeLuggage,
        handLuggage: spec.handLuggage,
        acLabel: spec.acLabel,
        imageUrl: spec.fallbackImage,
        description: `${spec.preferredName} with professional English-speaking chauffeur.`,
        plateNumber: 'SP CAR-2026',
        rawVehicle: {
          id: spec.id,
          name: spec.preferredName,
          category: spec.category,
          plateNumber: 'SP CAR-2026',
          passengers: spec.passengers,
          luggage: spec.largeLuggage,
          handLuggage: spec.handLuggage,
          description: `${spec.preferredName} with professional English-speaking chauffeur.`,
          pricePerKm:
            (spec.category as string) === 'Mini Car'
              ? 190
              : (spec.category as string) === 'SEDAN CAR' || (spec.category as string) === 'Sedan'
              ? 240
              : (spec.category as string) === 'SUV CAR' || (spec.category as string) === 'SUV'
              ? 380
              : (spec.category as string) === 'KDH HIGH ROOF'
              ? 360
              : 320,
          baseFare: 1500,
          imageUrl: spec.fallbackImage,
          isAvailable: true,
          features: [spec.acLabel, 'Tolls Included', 'Chauffeur Allowance', 'Luggage Space'],
        },
      }));
    }

    // sourceVehicles is already sorted cleanly by Admin displayOrder via getActivePublicVehicles
    return sourceVehicles.map((v) => {
      const matchedSpec = CAROUSEL_SPECS.find((s) => s.id === v.id);

      const categoryTiers = resolveCategoryPricingTiers(v.category, fareRules, v.pricingTiers);

      const dynamicPricePerKm =
        (categoryTiers && categoryTiers.find((t) => t.ratePerKm > 0)?.ratePerKm) ||
        v.pricePerKm ||
        ((v.category as string) === 'Mini Car'
          ? 190
          : (v.category as string) === 'SEDAN CAR' || (v.category as string) === 'Sedan'
          ? 240
          : (v.category as string) === 'SUV CAR' || (v.category as string) === 'SUV'
          ? 380
          : (v.category as string) === 'KDH HIGH ROOF'
          ? 360
          : 320);
      const dynamicBaseFare = v.baseFare || fareRules.baseFare || 1500;
      const resolvedImageUrl = normalizeVehicleImageUrl(
        v.imageUrl || matchedSpec?.fallbackImage,
        v.category,
        v.id,
        v.name
      );

      const rawVehicle: Vehicle = {
        ...v,
        id: v.id,
        name: v.name, // Real, edited name from Admin!
        category: v.category, // Real, edited category from Admin!
        plateNumber: v.plateNumber || 'SP CAR-2026',
        passengers: v.passengers ?? (matchedSpec?.passengers || 4),
        luggage: v.luggage ?? (matchedSpec?.largeLuggage || 3),
        handLuggage: v.handLuggage ?? (matchedSpec?.handLuggage || 2),
        description: v.description || `${v.name} with professional English-speaking chauffeur.`,
        pricePerKm: dynamicPricePerKm,
        baseFare: dynamicBaseFare,
        pricingTiers: categoryTiers,
        imageUrl: resolvedImageUrl,
        isAvailable: v.isAvailable !== false,
        features:
          v.features && v.features.length > 0
            ? v.features
            : [matchedSpec?.acLabel || 'Fully Air-Conditioned', 'Tolls Included', 'Chauffeur Allowance', 'Luggage Space'],
      };

      const acLabel =
        (v.features &&
          v.features.find(
            (f) =>
              f.toLowerCase().includes('air') ||
              f.toLowerCase().includes('climate') ||
              f.toLowerCase().includes('a/c')
          )) ||
        matchedSpec?.acLabel ||
        'Fully Air-Conditioned';

      return {
        id: v.id,
        name: v.name,
        modelSubtitle: v.modelSubtitle || matchedSpec?.modelSubtitle || '',
        classLabel: v.classLabel || matchedSpec?.classLabel || `${v.category} Class`,
        category: v.category,
        passengers: rawVehicle.passengers,
        largeLuggage: rawVehicle.luggage,
        handLuggage: rawVehicle.handLuggage || 2,
        acLabel,
        imageUrl: rawVehicle.imageUrl,
        description: rawVehicle.description,
        plateNumber: rawVehicle.plateNumber,
        rawVehicle,
      };
    });
  }, [vehicles, fareRules, isFirebaseActive, isPublicDataLoaded]);

  // Helper: smoothly center/align a specific vehicle card in the horizontal mobile carousel without hijacking vertical scroll
  const scrollVehicleIntoView = (vehicleId: string, behavior: ScrollBehavior = 'smooth') => {
    const slider = sliderRef.current;
    if (!slider) return;
    if (slider.scrollWidth <= slider.clientWidth + 4) return;

    const targetIdx = carouselVehicles.findIndex((c) => c.id === vehicleId);
    if (targetIdx < 0) return;

    const firstCard = slider.children[0] as HTMLElement | undefined;
    const cardEl = slider.children[targetIdx] as HTMLElement | undefined;
    if (!firstCard || !cardEl) return;

    const targetLeft = cardEl.offsetLeft - firstCard.offsetLeft;

    slider.scrollTo({
      left: Math.max(0, targetLeft),
      behavior,
    });
    setActiveSlideIndex(targetIdx);
  };

  // Check scroll position for arrow buttons & active dot using actual rendered card dimensions
  const updateScrollState = () => {
    const slider = sliderRef.current;
    if (!slider) return;
    const { scrollLeft, scrollWidth, clientWidth } = slider;
    setCanScrollLeft(scrollLeft > 10);
    setCanScrollRight(scrollLeft < scrollWidth - clientWidth - 10);

    const firstCard = slider.children[0] as HTMLElement | undefined;
    const secondCard = slider.children[1] as HTMLElement | undefined;
    const cardStep =
      firstCard && secondCard
        ? Math.max(1, secondCard.offsetLeft - firstCard.offsetLeft)
        : firstCard
        ? firstCard.offsetWidth + 10
        : 240;
    const index = Math.round(scrollLeft / Math.max(1, cardStep));
    setActiveSlideIndex(Math.min(Math.max(0, carouselVehicles.length - 1), Math.max(0, index)));
  };

  useEffect(() => {
    const slider = sliderRef.current;
    if (!slider) return;
    updateScrollState();
    slider.addEventListener('scroll', updateScrollState, { passive: true });
    window.addEventListener('resize', updateScrollState);
    return () => {
      slider.removeEventListener('scroll', updateScrollState);
      window.removeEventListener('resize', updateScrollState);
    };
  }, [carouselVehicles.length]);

  // Compute capacity-based auto-highlight matches from Passengers & Luggage
  const vehicleMatchAnalysis = useMemo(() => {
    const reqPax = typeof passengerCount === 'number' && passengerCount > 0 ? passengerCount : null;
    const reqBags = typeof luggageCount === 'number' && luggageCount >= 0 ? luggageCount : null;

    if (reqPax === null || reqBags === null || carouselVehicles.length === 0) {
      return {
        isActive: false,
        fitsMap: new Map<string, { fitsPax: boolean; fitsBags: boolean; fitsAll: boolean }>(),
        recommendedIds: new Set<string>(),
        primaryId: null as string | null,
        exceedsFleetMax: false,
        recommendedItems: [] as DisplayVehicleItem[],
      };
    }

    const fitsMap = new Map<string, { fitsPax: boolean; fitsBags: boolean; fitsAll: boolean }>();
    const fittingVehicles: DisplayVehicleItem[] = [];

    for (const veh of carouselVehicles) {
      const fitsPax = veh.passengers >= reqPax;
      const fitsBags = veh.largeLuggage >= reqBags;
      const fitsAll = fitsPax && fitsBags;
      fitsMap.set(veh.id, { fitsPax, fitsBags, fitsAll });
      if (fitsAll) {
        fittingVehicles.push(veh);
      }
    }

    if (fittingVehicles.length > 0) {
      const sortedFitting = [...fittingVehicles].sort((a, b) => {
        if (a.passengers !== b.passengers) return a.passengers - b.passengers;
        if (a.largeLuggage !== b.largeLuggage) return a.largeLuggage - b.largeLuggage;
        return (a.rawVehicle.pricePerKm || 0) - (b.rawVehicle.pricePerKm || 0);
      });

      const primary = sortedFitting[0];
      const recommendedList =
        reqPax >= 4 || reqBags >= 3
          ? sortedFitting
          : sortedFitting.filter((veh) => {
              if (veh.id === primary.id) return true;
              return veh.passengers <= primary.passengers + 1 && veh.passengers <= 4;
            });

      return {
        isActive: true,
        fitsMap,
        recommendedIds: new Set(recommendedList.map((v) => v.id)),
        primaryId: primary.id,
        exceedsFleetMax: false,
        recommendedItems: recommendedList,
      };
    }

    // Exceeds single-vehicle capacity: highlight the highest-capacity vehicle(s)
    const maxPax = Math.max(...carouselVehicles.map((v) => v.passengers));
    const maxBags = Math.max(...carouselVehicles.map((v) => v.largeLuggage));
    const sortedLargest = [...carouselVehicles].sort((a, b) => {
      const scoreA =
        (a.passengers === maxPax ? 2 : 0) +
        (a.largeLuggage === maxBags ? 2 : 0) +
        a.passengers * 0.1 +
        a.largeLuggage * 0.1;
      const scoreB =
        (b.passengers === maxPax ? 2 : 0) +
        (b.largeLuggage === maxBags ? 2 : 0) +
        b.passengers * 0.1 +
        b.largeLuggage * 0.1;
      return scoreB - scoreA;
    });
    const topVehicle = sortedLargest[0];
    const largestVehicles = sortedLargest.filter(
      (v, idx) => idx === 0 || (v.passengers === topVehicle.passengers && v.largeLuggage === topVehicle.largeLuggage)
    );

    return {
      isActive: true,
      fitsMap,
      recommendedIds: new Set(largestVehicles.map((v) => v.id)),
      primaryId: topVehicle?.id || null,
      exceedsFleetMax: true,
      recommendedItems: largestVehicles,
    };
  }, [carouselVehicles, passengerCount, luggageCount]);

  // Auto-select & display the best-fit vehicle on mobile whenever Passengers or Luggage changes
  const prevRequirementsRef = useRef<{ passengers?: number; luggage?: number }>({
    passengers: passengerCount,
    luggage: luggageCount,
  });

  useEffect(() => {
    const prev = prevRequirementsRef.current;
    const requirementsChanged = prev.passengers !== passengerCount || prev.luggage !== luggageCount;
    if (!requirementsChanged) return;

    prevRequirementsRef.current = { passengers: passengerCount, luggage: luggageCount };

    if (!vehicleMatchAnalysis.isActive || !vehicleMatchAnalysis.primaryId) return;

    const currentIsStillRecommended = vehicleMatchAnalysis.recommendedIds.has(selectedVehicleId);
    const targetId = currentIsStillRecommended ? selectedVehicleId : vehicleMatchAnalysis.primaryId;

    if (!currentIsStillRecommended) {
      onSelectVehicle(targetId);
    }

    const frameId = window.requestAnimationFrame(() => {
      scrollVehicleIntoView(targetId, 'smooth');
    });
    return () => window.cancelAnimationFrame(frameId);
  }, [
    passengerCount,
    luggageCount,
    vehicleMatchAnalysis,
    selectedVehicleId,
    onSelectVehicle,
    carouselVehicles,
  ]);

  // Keep mobile horizontal carousel aligned with the selected vehicle whenever selection changes
  const prevSelectedIdRef = useRef<string>(selectedVehicleId);
  useEffect(() => {
    if (!selectedVehicleId || carouselVehicles.length === 0) return;
    const isInitial = prevSelectedIdRef.current === selectedVehicleId;
    prevSelectedIdRef.current = selectedVehicleId;

    const frameId = window.requestAnimationFrame(() => {
      scrollVehicleIntoView(selectedVehicleId, isInitial ? 'auto' : 'smooth');
    });
    return () => window.cancelAnimationFrame(frameId);
  }, [selectedVehicleId, carouselVehicles.length]);

  // Ensure a valid vehicle is selected when vehicle list changes or updates
  useEffect(() => {
    if (carouselVehicles.length === 0) return;
    const exists = carouselVehicles.some((c) => c.id === selectedVehicleId);
    if (!exists) {
      const defaultVeh = carouselVehicles.find((c) => c.rawVehicle.isDefaultSelected) || carouselVehicles[0];
      if (defaultVeh) {
        onSelectVehicle(defaultVeh.id);
      }
    }
  }, [carouselVehicles, selectedVehicleId, onSelectVehicle]);

  // Listen for real-time live vehicle & fare rules update events across tabs & components
  const [, setTick] = useState(0);
  useEffect(() => {
    const handleVehicleSync = () => {
      setTick((t) => t + 1);
    };
    window.addEventListener('galle_taxi_vehicle_updated', handleVehicleSync);
    window.addEventListener('galle_taxi_fare_rules_updated', handleVehicleSync);
    window.addEventListener('storage', handleVehicleSync);
    return () => {
      window.removeEventListener('galle_taxi_vehicle_updated', handleVehicleSync);
      window.removeEventListener('galle_taxi_fare_rules_updated', handleVehicleSync);
      window.removeEventListener('storage', handleVehicleSync);
    };
  }, []);

  // Scroll controls
  const handleScrollBy = (direction: 'left' | 'right') => {
    if (!sliderRef.current) return;
    const scrollAmount = 280;
    sliderRef.current.scrollBy({
      left: direction === 'left' ? -scrollAmount : scrollAmount,
      behavior: 'smooth',
    });
  };

  const scrollToSlide = (index: number) => {
    const targetVehicle = carouselVehicles[index];
    if (targetVehicle) {
      scrollVehicleIntoView(targetVehicle.id, 'smooth');
      return;
    }
    if (!sliderRef.current) return;
    const cardWidth = 280;
    sliderRef.current.scrollTo({
      left: index * cardWidth,
      behavior: 'smooth',
    });
    setActiveSlideIndex(index);
  };

  // Mouse Drag Support on Desktop
  const handleMouseDown = (e: React.MouseEvent) => {
    if (!sliderRef.current) return;
    setIsMouseDown(true);
    setIsDragging(false);
    setStartX(e.pageX - sliderRef.current.offsetLeft);
    setScrollLeftState(sliderRef.current.scrollLeft);
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isMouseDown || !sliderRef.current) return;
    e.preventDefault();
    const x = e.pageX - sliderRef.current.offsetLeft;
    const walk = (x - startX) * 1.3;
    if (Math.abs(walk) > 5) {
      setIsDragging(true);
    }
    sliderRef.current.scrollLeft = scrollLeftState - walk;
  };

  const handleMouseUp = () => {
    setIsMouseDown(false);
    setTimeout(() => setIsDragging(false), 50);
  };

  const handleMouseLeave = () => {
    setIsMouseDown(false);
    setIsDragging(false);
  };

  // Authoritative Calculation for Any Vehicle based on real route distance
  const getVehicleFareResult = (rawVeh: Vehicle) => {
    const effectiveKm = routeResult?.distanceKm && routeResult.distanceKm > 0 ? routeResult.distanceKm : undefined;
    return calculateAuthoritativeFare({
      pickup: pickupLocation || 'Galle Dutch Fort',
      destination: destinationLocation || 'Bandaranaike International Airport (CMB)',
      vehicleCategoryId: rawVeh.id,
      pickupTime: pickupTime || '12:00',
      vehicles: carouselVehicles.map((c) => c.rawVehicle),
      fareRules,
      customDistanceKm: effectiveKm,
    });
  };

  // Multi-Currency Converter from LKR amount using configured rates
  const getMultiCurrencyEstimates = (amountLkr: number) => {
    const usdRate = currencies['USD']?.rateToLkr || 305;
    const eurRate = currencies['EUR']?.rateToLkr || 330;
    const inrRate = currencies['INR']?.rateToLkr || 3.65;

    return {
      lkr: `Rs. ${amountLkr.toLocaleString('en-US')}`,
      usd: `$${Math.round(amountLkr / usdRate).toLocaleString('en-US')}`,
      eur: `€${Math.round(amountLkr / eurRate).toLocaleString('en-US')}`,
      inr: `₹${Math.round(amountLkr / inrRate).toLocaleString('en-US')}`,
    };
  };

  return (
    <div className={`space-y-6 ${className}`}>
      {/* SECTION HEADER & CONTROLS */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-2 border-b border-[#27272A]/80">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#FFC400]">
            <Car className="w-4 h-4" />
            <span>Select Your Private Vehicle</span>
          </div>
          <h3 className="text-xl sm:text-2xl font-extrabold text-white font-['Outfit'] mt-1">
            Choose Your Travel Comfort
          </h3>
        </div>

        {/* Live Auto-Highlight Match Summary (Interactive Quick Switch on Mobile & Desktop) */}
        {vehicleMatchAnalysis.isActive && vehicleMatchAnalysis.recommendedItems.length > 0 && (
          <div className="self-start max-w-full inline-flex flex-nowrap sm:flex-wrap items-center gap-1 sm:gap-2 px-1.5 py-0.5 sm:px-3 sm:py-1.5 rounded-md sm:rounded-xl bg-[#F5B91B]/10 border border-[#F5B91B]/35 text-[8.5px] sm:text-xs overflow-x-auto sm:overflow-visible [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <span className="inline-flex items-center gap-0.5 sm:gap-1 font-bold text-[#FFC400] whitespace-nowrap shrink-0">
              <Sparkles className="w-2 h-2 sm:w-3.5 sm:h-3.5 shrink-0" />
              <span>
                {passengerCount} Pax · {luggageCount} {luggageCount === 1 ? 'Bag' : 'Bags'}
              </span>
            </span>
            <span className="text-slate-500 text-[8.5px] sm:text-xs shrink-0">→</span>
            <span
              className={`text-slate-300 font-medium text-[8.5px] sm:text-[11px] whitespace-nowrap shrink-0 ${
                vehicleMatchAnalysis.exceedsFleetMax ? 'inline' : 'hidden sm:inline'
              }`}
            >
              {vehicleMatchAnalysis.exceedsFleetMax ? 'Max:' : 'Best Match:'}
            </span>
            <div className="flex flex-nowrap sm:flex-wrap items-center gap-1 sm:gap-1.5 shrink-0">
              {vehicleMatchAnalysis.recommendedItems.map((recVeh) => {
                const isRecSelected = recVeh.id === selectedVehicleId;
                return (
                  <button
                    key={recVeh.id}
                    type="button"
                    onClick={() => {
                      onSelectVehicle(recVeh.id);
                      scrollVehicleIntoView(recVeh.id, 'smooth');
                    }}
                    className={`px-1.5 py-[1px] sm:px-2 sm:py-0.5 rounded sm:rounded-lg text-[8px] sm:text-[11px] font-extrabold uppercase tracking-tight sm:tracking-wide leading-tight whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      isRecSelected
                        ? 'bg-[#FFC400] text-black shadow-sm'
                        : 'bg-[#141416] text-[#FFC400] border border-[#F5B91B]/60 hover:bg-[#F5B91B]/20'
                    }`}
                  >
                    {recVeh.name}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Carousel Navigation Buttons - Hidden on mobile & responsive full-width grid */}
        <div className="hidden items-center gap-2 self-end sm:self-auto">
          <span className="text-[11px] font-mono text-slate-400 mr-2 hidden sm:inline">
            Slide or Drag Vehicles
          </span>
          <button
            type="button"
            onClick={() => handleScrollBy('left')}
            disabled={!canScrollLeft}
            aria-label="Previous vehicles"
            className={`w-10 h-10 rounded-full border flex items-center justify-center transition-all cursor-pointer ${
              canScrollLeft
                ? 'bg-[#1A1A1E] text-white hover:bg-[#FFC400] hover:text-black hover:border-[#FFC400] border-[#27272A]'
                : 'bg-[#121214] text-slate-600 border-[#1F1F23] cursor-not-allowed opacity-40'
            }`}
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => handleScrollBy('right')}
            disabled={!canScrollRight}
            aria-label="Next vehicles"
            className={`w-10 h-10 rounded-full border flex items-center justify-center transition-all cursor-pointer ${
              canScrollRight
                ? 'bg-[#1A1A1E] text-white hover:bg-[#FFC400] hover:text-black hover:border-[#FFC400] border-[#27272A]'
                : 'bg-[#121214] text-slate-600 border-[#1F1F23] cursor-not-allowed opacity-40'
            }`}
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* FULL AVAILABLE BROWSER VIEWPORT VEHICLES DISPLAY */}
      <div className="relative w-full">
        <div
          ref={sliderRef}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseLeave}
          className={`w-full flex sm:grid sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-[repeat(auto-fit,minmax(195px,1fr))] gap-2.5 sm:gap-3.5 overflow-x-auto sm:overflow-visible pb-3 sm:pb-4 pt-3.5 sm:pt-4 snap-x snap-mandatory scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${
            isMouseDown ? 'cursor-grabbing select-none' : 'cursor-grab sm:cursor-default'
          }`}
          style={{
            WebkitOverflowScrolling: 'touch',
          }}
        >
          {carouselVehicles.length === 0 && isFirebaseActive && !isPublicDataLoaded ? (
            Array.from({ length: 6 }).map((_, skeletonIdx) => (
              <div
                key={`veh-skeleton-${skeletonIdx}`}
                className="snap-start shrink-0 w-[60vw] max-w-[235px] sm:w-full sm:max-w-none rounded-2xl p-2.5 sm:p-3.5 bg-[#121216]/80 border border-white/20 space-y-2 sm:space-y-3"
              >
                <div className="h-[74px] sm:h-[105px] w-full rounded-xl bg-[#1A1A22]" />
                <div className="h-3.5 sm:h-4 w-3/4 rounded bg-[#1F1F28]" />
                <div className="h-2.5 sm:h-3 w-1/2 rounded bg-[#1A1A22]" />
                <div className="h-10 sm:h-14 w-full rounded-xl bg-[#0D0D10]" />
                <div className="h-7 sm:h-9 w-full rounded-xl bg-[#1F1F28]" />
              </div>
            ))
          ) : (
            carouselVehicles.map((veh, idx) => {
            const isSelected = veh.id === selectedVehicleId;
            const fareResult = getVehicleFareResult(veh.rawVehicle);
            const multiRates = getMultiCurrencyEstimates(fareResult.fare);
            const fitInfo = vehicleMatchAnalysis.fitsMap.get(veh.id);
            const isRecommended = vehicleMatchAnalysis.isActive && vehicleMatchAnalysis.recommendedIds.has(veh.id);
            const isPrimaryMatch = vehicleMatchAnalysis.isActive && vehicleMatchAnalysis.primaryId === veh.id;
            const isUnderCapacity = vehicleMatchAnalysis.isActive && fitInfo !== undefined && !fitInfo.fitsAll && !isRecommended;

            const isSedanCar = veh.id === 'veh-sedan-std' || veh.name.toUpperCase().includes('SEDAN') || veh.category === 'SEDAN CAR' || veh.category === 'Sedan';

            return (
              <div
                key={veh.id}
                onClick={() => {
                  if (!isDragging) {
                    onSelectVehicle(veh.id);
                  }
                }}
                className={`snap-start shrink-0 w-[60vw] max-w-[235px] sm:w-full sm:max-w-none rounded-2xl p-2.5 sm:p-3.5 flex flex-col justify-between relative select-none cursor-pointer ${
                  isSelected
                    ? 'bg-white/[0.08] border border-[#FFC400] ring-1 ring-[#FFC400] shadow-[inset_0_1px_0_rgba(255,255,255,0.16)]'
                    : isRecommended
                    ? 'bg-white/[0.07] hover:bg-white/[0.09] border border-white/30 hover:border-white/40 shadow-[inset_0_1px_0_rgba(255,255,255,0.16)]'
                    : isUnderCapacity
                    ? 'bg-white/[0.03] hover:bg-white/[0.05] border border-white/10 hover:border-white/25 opacity-60 hover:opacity-100'
                    : 'bg-white/[0.05] hover:bg-white/[0.08] border border-white/20 hover:border-white/32 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]'
                }`}
              >
                {/* Selected / Auto-Highlighted Recommended Top Tag */}
                {isSelected ? (
                  <div className="absolute -top-2.5 sm:-top-3 left-1/2 -translate-x-1/2 px-2 sm:px-3 py-0.5 bg-[#FFC400] text-black font-extrabold text-[8.5px] sm:text-[10px] uppercase tracking-wider rounded-full flex items-center gap-1 z-10 font-mono whitespace-nowrap">
                    <CheckCircle2 className="w-2.5 h-2.5 sm:w-3.5 sm:h-3.5" />
                    <span>
                      {isRecommended
                        ? vehicleMatchAnalysis.exceedsFleetMax
                          ? 'Max Capacity · Selected'
                          : isPrimaryMatch
                          ? 'Best Fit · Selected'
                          : 'Recommended · Selected'
                        : 'Selected Vehicle'}
                    </span>
                  </div>
                ) : isRecommended ? (
                  <div className="absolute -top-2.5 sm:-top-3 left-1/2 -translate-x-1/2 px-2 sm:px-3 py-0.5 bg-[#1B1B20] text-white border border-white/25 font-extrabold text-[8.5px] sm:text-[10px] uppercase tracking-wider rounded-full flex items-center gap-1 z-10 font-mono whitespace-nowrap">
                    <Sparkles className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-[#FFC400]" />
                    <span>
                      {vehicleMatchAnalysis.exceedsFleetMax
                        ? 'Max Capacity'
                        : isPrimaryMatch
                        ? 'Best Fit'
                        : 'Recommended Fit'}
                    </span>
                  </div>
                ) : null}

                <div className="space-y-2 sm:space-y-3">
                  {/* Vehicle Image Container */}
                  <div className="relative h-[74px] sm:h-[105px] w-full rounded-xl overflow-hidden bg-[#16161A]/85 flex items-center justify-center p-1.5 sm:p-2 border border-white/15">
                    <OptimizedImage
                      src={veh.imageUrl}
                      fallbackSrc={getCategoryFallbackImage(veh.category, veh.id, veh.name)}
                      alt={veh.name}
                      loading="lazy"
                      className="w-full h-full object-contain rounded-lg"
                    />
                    <div className="absolute top-1.5 right-1.5 sm:top-2 sm:right-2">
                      <span className="text-[8px] sm:text-[9px] font-bold text-emerald-300 bg-black/80 px-1.5 sm:px-2 py-0.5 rounded-full flex items-center gap-0.5 sm:gap-1 border border-emerald-500/40">
                        <Wind className="w-2 h-2 sm:w-2.5 sm:h-2.5 text-emerald-400 shrink-0" />
                        <span>A/C</span>
                      </span>
                    </div>
                  </div>

                  {/* Vehicle Title & Subtitle */}
                  <div>
                    <h4 className="text-xs sm:text-base font-extrabold text-white font-['Outfit'] uppercase tracking-tight truncate" title={veh.name}>
                      {veh.name}
                    </h4>
                    <div className="text-[9.5px] sm:text-[11px] font-mono text-[#FFC400] truncate mt-0.5 font-bold">
                      {veh.classLabel}
                    </div>
                  </div>

                  {/* Price Row with Live Distance Badge */}
                  <div className="flex items-baseline justify-between pt-1.5 sm:pt-2 border-t border-[#27272A]">
                    <div className="flex items-center gap-1 sm:gap-1.5 min-w-0">
                      <span className="text-[8.5px] sm:text-[10px] uppercase font-bold text-slate-300 truncate">
                        {isCalculatingRoute
                          ? 'Calculating...'
                          : !routeResult?.isValid
                          ? 'Route Fare'
                          : fareResult.isFixedRoute
                          ? 'Fixed Fare'
                          : 'Estimated Fare'}
                      </span>
                      {routeResult?.isValid && !fareResult.isFixedRoute && routeResult.distanceKm > 0 && (
                        <span className="shrink-0 text-[8px] sm:text-[9px] font-mono font-bold text-emerald-400 bg-emerald-500/15 px-1 sm:px-1.5 py-0.5 rounded border border-emerald-500/30">
                          {routeResult.distanceKm} KM
                        </span>
                      )}
                    </div>
                    <span className="text-sm sm:text-lg font-black text-white font-mono tracking-tight shrink-0">
                      {isCalculatingRoute ? (
                        <span className="text-[10px] sm:text-xs text-[#FFC400] flex items-center gap-1">
                          <Loader2 className="w-3 h-3 sm:w-3.5 sm:h-3.5 animate-spin inline" />
                          <span>...</span>
                        </span>
                      ) : !routeResult?.isValid ? (
                        <span className="text-[10px] sm:text-xs text-slate-400 font-normal">Enter route</span>
                      ) : (
                        formatFare(fareResult.fare)
                      )}
                    </span>
                  </div>

                  {/* Currency Estimates Grid - Clearly Readable */}
                  <div className="bg-[#0D0D10]/85 border border-white/15 rounded-lg sm:rounded-xl px-2 py-1.5 sm:px-2.5 sm:py-2 text-[9px] sm:text-[10px] font-mono">
                    <div className="grid grid-cols-2 gap-x-1.5 gap-y-0.5 sm:gap-x-2 sm:gap-y-1">
                      <div className="flex justify-between items-center text-slate-300">
                        <span className="text-slate-400 font-semibold text-[8.5px] sm:text-[9.5px]">USD</span>
                        <span className="font-bold text-white text-[9px] sm:text-[10.5px]">
                          {isCalculatingRoute ? '...' : !routeResult?.isValid ? '—' : multiRates.usd}
                        </span>
                      </div>
                      <div className="flex justify-between items-center text-slate-300">
                        <span className="text-slate-400 font-semibold text-[8.5px] sm:text-[9.5px]">EUR</span>
                        <span className="font-bold text-white text-[9px] sm:text-[10.5px]">
                          {isCalculatingRoute ? '...' : !routeResult?.isValid ? '—' : multiRates.eur}
                        </span>
                      </div>
                      <div className="flex justify-between items-center text-slate-300">
                        <span className="text-slate-400 font-semibold text-[8.5px] sm:text-[9.5px]">INR</span>
                        <span className="font-bold text-white text-[9px] sm:text-[10.5px]">
                          {isCalculatingRoute ? '...' : !routeResult?.isValid ? '—' : multiRates.inr}
                        </span>
                      </div>
                      <div className="flex justify-between items-center text-slate-300">
                        <span className="text-slate-400 font-semibold text-[8.5px] sm:text-[9.5px]">LKR</span>
                        <span className="font-bold text-white text-[8.5px] sm:text-[10px] truncate max-w-[54px] sm:max-w-[65px]">
                          {isCalculatingRoute ? '...' : !routeResult?.isValid ? '—' : multiRates.lkr}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Clear Capacities (Pax, Large Bag, Hand Bag) */}
                  <div
                    className={`flex items-center justify-around py-1.5 sm:py-2 rounded-lg sm:rounded-xl border text-[9.5px] sm:text-[11px] font-medium ${
                      isRecommended
                        ? 'border-white/25 bg-[#141418]/90'
                        : 'border-white/15 bg-[#0D0D10]/85'
                    }`}
                  >
                    <div className="flex items-center gap-1 sm:gap-1.5" title="Passengers">
                      <Users
                        className={`w-3 h-3 sm:w-3.5 sm:h-3.5 ${
                          fitInfo && !fitInfo.fitsPax ? 'text-amber-400' : 'text-[#FFC400]'
                        }`}
                      />
                      <span
                        className={`font-bold text-[10.5px] sm:text-xs ${
                          fitInfo && !fitInfo.fitsPax
                            ? 'text-amber-400'
                            : isRecommended
                            ? 'text-[#FFC400]'
                            : 'text-white'
                        }`}
                      >
                        {veh.passengers}
                      </span>
                      <span className="text-[8px] sm:text-[9px] text-slate-400 uppercase">Pax</span>
                    </div>
                    <div className="w-[1px] h-3 sm:h-3.5 bg-[#27272A]" />
                    <div className="flex items-center gap-1 sm:gap-1.5" title="Large Luggage">
                      <Briefcase
                        className={`w-3 h-3 sm:w-3.5 sm:h-3.5 ${
                          fitInfo && !fitInfo.fitsBags ? 'text-amber-400' : 'text-[#FFC400]'
                        }`}
                      />
                      <span
                        className={`font-bold text-[10.5px] sm:text-xs ${
                          fitInfo && !fitInfo.fitsBags
                            ? 'text-amber-400'
                            : isRecommended
                            ? 'text-[#FFC400]'
                            : 'text-white'
                        }`}
                      >
                        {veh.largeLuggage}
                      </span>
                      <span className="text-[8px] sm:text-[9px] text-slate-400 uppercase">Bag</span>
                    </div>
                    <div className="w-[1px] h-3 sm:h-3.5 bg-[#27272A]" />
                    <div className="flex items-center gap-1 sm:gap-1.5" title="Hand Luggage">
                      <ShoppingBag className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#FFC400]" />
                      <span className="font-bold text-white text-[10.5px] sm:text-xs">{veh.handLuggage}</span>
                      <span className="text-[8px] sm:text-[9px] text-slate-400 uppercase">Hand</span>
                    </div>
                  </div>
                </div>

                {/* Card Action Button */}
                <div className="mt-2 pt-1.5 sm:mt-3 sm:pt-2 border-t border-[#27272A]">
                  <button
                    type="button"
                    disabled={isCalculatingRoute || !routeResult?.isValid}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (!routeResult?.isValid || isCalculatingRoute) return;
                      onSelectVehicle(veh.id);
                      if (isSelected) {
                        onContinueBooking(veh.id);
                      }
                    }}
                    className={`w-full py-2 sm:py-2.5 rounded-lg sm:rounded-xl font-extrabold text-[9.5px] sm:text-[11px] tracking-wider uppercase transition-colors duration-150 flex items-center justify-center gap-1 sm:gap-1.5 ${
                      !routeResult?.isValid
                        ? 'bg-white/5 text-slate-400 border border-white/5 cursor-not-allowed'
                        : isCalculatingRoute
                        ? 'bg-[#FFC400]/20 text-[#FFC400] border border-[#FFC400]/30 cursor-wait'
                        : isSelected
                        ? 'bg-[#FFC400] text-black hover:bg-[#e6b000] cursor-pointer'
                        : 'bg-[#222228] hover:bg-[#FFC400] text-slate-100 hover:text-black border border-[#33333C] hover:border-[#FFC400] cursor-pointer'
                    }`}
                  >
                    {isCalculatingRoute ? (
                      <>
                        <Loader2 className="w-3 h-3 sm:w-3.5 sm:h-3.5 animate-spin" />
                        <span>CALCULATING...</span>
                      </>
                    ) : !routeResult?.isValid ? (
                      <span>ENTER ROUTE</span>
                    ) : isSelected ? (
                      <>
                        <CheckCircle2 className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                        <span className="inline-flex items-center gap-1">
                          <span>CONTINUE BOOKING</span>
                          <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 animate-arrow-glide shrink-0" />
                        </span>
                      </>
                    ) : (
                      <span>SELECT VEHICLE</span>
                    )}
                  </button>
                </div>
              </div>
            );
          })
          )}
        </div>

        {/* Carousel Dots Indicator - only on mobile horizontal scroll (<sm) */}
        <div className="flex sm:hidden items-center justify-center gap-1.5 mt-2">
          {carouselVehicles.map((veh, dotIdx) => {
            const isDotRecommended = vehicleMatchAnalysis.isActive && vehicleMatchAnalysis.recommendedIds.has(veh.id);
            const isDotActive = activeSlideIndex === dotIdx;
            return (
              <button
                key={veh.id}
                type="button"
                onClick={() => {
                  onSelectVehicle(veh.id);
                  scrollToSlide(dotIdx);
                }}
                aria-label={`View ${veh.name}`}
                className={`h-2 rounded-full transition-colors duration-150 cursor-pointer ${
                  isDotActive
                    ? 'w-6 bg-[#FFC400]'
                    : isDotRecommended
                    ? 'w-3 bg-[#F5B91B]/55 hover:bg-[#FFC400]'
                    : 'w-2 bg-[#27272A] hover:bg-slate-500'
                }`}
              />
            );
          })}
        </div>
      </div>

    </div>
  );
};
