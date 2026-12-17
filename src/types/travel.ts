export type Language = 'ar' | 'en';

export type CurrencyCode = 'OMR' | 'SAR' | 'AED' | 'KWD' | 'USD' | 'EUR';

export type CabinClass = 'economy' | 'premium' | 'business' | 'first';

export type TripType = 'roundtrip' | 'oneway';

export type BudgetTier = 'budget' | 'comfort' | 'luxury';

export type TripStyle =
  | 'family'
  | 'adventure'
  | 'shopping'
  | 'culture'
  | 'relax'
  | 'honeymoon';

export interface LocalPhrase {
  meaningAr: string;
  meaningEn: string;
  local: string;
  pronunciation: string;
}

export interface AirportDestination {
  code: string;
  cityAr: string;
  cityEn: string;
  countryAr: string;
  countryEn: string;
  airportNameAr: string;
  airportNameEn: string;
  lat: number;
  lng: number;
  region: 'gulf' | 'mena' | 'europe' | 'asia' | 'islands' | 'americas';
  baseCostIndex: number; // 0.6 to 1.8 multiplier for hotel/food costs
  avgTempC: number;
  climate: 'warm' | 'mild' | 'cool' | 'tropical';
  bestMonthsAr: string;
  bestMonthsEn: string;
  taglineAr: string;
  taglineEn: string;
  heroGradient: string;
  accentHex: string;
  imageUrl: string;
  visaAr: string;
  visaEn: string;
  localCurrency: string;
  plugType: string;
  emergencyNumber: string;
  esimTipAr: string;
  esimTipEn: string;
  airportTransferAr: string;
  airportTransferEn: string;
  airportTransferCostSar: number;
  localTransportAr: string;
  localTransportEn: string;
  dailyFoodBaseSar: number;
  dailyTransportBaseSar: number;
  phrases: LocalPhrase[];
}

export interface Airline {
  code: string;
  nameAr: string;
  nameEn: string;
  primaryColor: string;
  secondaryColor: string;
  rating: number;
  hubs: string[];
  baggageIncludedKg: number;
  isLowCost?: boolean;
  aircrafts: string[];
}

export interface BookingProvider {
  id: string;
  nameAr: string;
  nameEn: string;
  badgeAr: string;
  badgeEn: string;
  accentColor: string;
  rating: number;
  instantConfirm: boolean;
  feeFactor: number;
}

export interface ProviderQuote {
  provider: BookingProvider;
  priceSar: number;
  freeCancel: boolean;
  seatsLeft: number;
}

export interface FlightLeg {
  flightNumber: string;
  originCode: string;
  destinationCode: string;
  departureTime: string;
  arrivalTime: string;
  nextDayArrival?: boolean;
  durationMinutes: number;
  stops: number;
  layoverCode?: string;
  layoverMinutes?: number;
  aircraft: string;
}

export interface FlightOffer {
  id: string;
  airline: Airline;
  outbound: FlightLeg;
  inbound?: FlightLeg;
  cabin: CabinClass;
  providers: ProviderQuote[];
  cheapestPriceSar: number;
  avgMarketPriceSar: number;
  savingsSar: number;
  savingsPercent: number;
  baggageKg: number;
  carryOnKg: number;
  hasWifi: boolean;
  hasMeal: boolean;
  co2Kg: number;
  score: number; // 0 - 100 smart score
  badge: 'cheapest' | 'best' | 'fastest' | null;
}

export interface DatePricePoint {
  date: string; // YYYY-MM-DD
  dayShortAr: string;
  dayShortEn: string;
  dayNum: string;
  monthShortAr: string;
  monthShortEn: string;
  priceSar: number;
  level: 'cheap' | 'mid' | 'high';
}

export interface HotelOption {
  id: string;
  nameAr: string;
  nameEn: string;
  areaAr: string;
  areaEn: string;
  tier: BudgetTier;
  stars: number;
  rating: number;
  pricePerNightSar: number;
  amenitiesAr: string[];
  amenitiesEn: string[];
  highlightAr: string;
  highlightEn: string;
}

export interface ItineraryActivity {
  id: string;
  time: string;
  period: 'morning' | 'afternoon' | 'evening' | 'dining';
  titleAr: string;
  titleEn: string;
  descAr: string;
  descEn: string;
  locationAr: string;
  locationEn: string;
  costSar: number;
  tipAr: string;
  tipEn: string;
  halalFriendly?: boolean;
  category: string;
  completed?: boolean;
}

export interface ItineraryDay {
  dayNumber: number;
  dateLabel: string;
  themeAr: string;
  themeEn: string;
  activities: ItineraryActivity[];
}

export interface PackingItem {
  id: string;
  category: 'docs' | 'clothes' | 'tech' | 'essentials';
  labelAr: string;
  labelEn: string;
  checked: boolean;
}

export interface TripPlan {
  id: string;
  createdAt: string;
  originCode: string;
  destinationCode: string;
  startDate: string;
  daysCount: number;
  travelers: number;
  budgetTier: BudgetTier;
  styles: TripStyle[];
  halalOnly: boolean;
  flightCostPerPersonSar: number;
  selectedAirlineAr?: string;
  selectedAirlineEn?: string;
  selectedHotelId: string;
  hotels: HotelOption[];
  days: ItineraryDay[];
  packingList: PackingItem[];
}

export interface PriceAlert {
  id: string;
  originCode: string;
  destinationCode: string;
  targetPriceSar: number;
  currentPriceSar: number;
  createdAt: string;
}

export interface SearchParams {
  tripType: TripType;
  originCode: string;
  destinationCode: string;
  departDate: string;
  returnDate: string;
  passengers: number;
  cabin: CabinClass;
}
