import { AIRLINES, BOOKING_PROVIDERS } from '../data/airlinesAndProviders';
import { AIRPORT_MAP, AIRPORTS } from '../data/airports';
import type {
  Airline,
  CabinClass,
  DatePricePoint,
  FlightLeg,
  FlightOffer,
  ProviderQuote,
  SearchParams,
} from '../types/travel';
import { haversineKm } from '../utils/currency';

// Deterministic seeded PRNG so prices stay consistent for the same route & date
function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function makeRng(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

const CABIN_MULTIPLIER: Record<CabinClass, number> = {
  economy: 1,
  premium: 1.55,
  business: 2.85,
  first: 4.6,
};

function formatClock(totalMinutes: number): { clock: string; nextDay: boolean } {
  const nextDay = totalMinutes >= 1440;
  const wrapped = ((totalMinutes % 1440) + 1440) % 1440;
  const hh = String(Math.floor(wrapped / 60)).padStart(2, '0');
  const mm = String(wrapped % 60).padStart(2, '0');
  return { clock: `${hh}:${mm}`, nextDay };
}

function chooseRelevantAirlines(originCode: string, destCode: string, distanceKm: number): Airline[] {
  const scored = AIRLINES.map((airline) => {
    let relevance = 1;
    if (airline.hubs.includes(originCode)) relevance += 6;
    if (airline.hubs.includes(destCode)) relevance += 5;
    if (airline.isLowCost && distanceKm > 4600) relevance -= 4;
    if (['WY', 'EK', 'QR', 'TK', 'SV', 'EY'].includes(airline.code)) relevance += 2.5;
    return { airline, relevance };
  })
    .filter((x) => x.relevance > 0)
    .sort((a, b) => b.relevance - a.relevance);

  return scored.slice(0, 9).map((x) => x.airline);
}

export function getBaseRouteOneWaySar(originCode: string, destCode: string): number {
  const o = AIRPORT_MAP[originCode] ?? AIRPORTS[0];
  const d = AIRPORT_MAP[destCode] ?? AIRPORTS[4];
  const dist = Math.max(450, haversineKm(o.lat, o.lng, d.lat, d.lng));
  // Realistic SAR pricing curve from GCC / global distances
  const base = 240 + dist * 0.255;
  const regionBoost = d.region === 'islands' ? 240 : d.region === 'americas' ? 350 : 0;
  return Math.round((base + regionBoost) / 10) * 10;
}

export function generateDatePriceMatrix(
  originCode: string,
  destCode: string,
  centerDateStr: string,
  tripType: 'roundtrip' | 'oneway',
  cabin: CabinClass
): DatePricePoint[] {
  const baseDate = new Date(`${centerDateStr}T12:00:00`);
  const baseOneWay = getBaseRouteOneWaySar(originCode, destCode);
  const tripFactor = tripType === 'roundtrip' ? 1.78 : 1.0;
  const cabinMult = CABIN_MULTIPLIER[cabin];

  const daysAr = ['أحد', 'إثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'];
  const daysEn = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const monthsAr = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  const monthsEn = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  const rawPoints: Array<{ date: Date; price: number }> = [];
  for (let offset = -5; offset <= 9; offset++) {
    const dt = new Date(baseDate);
    dt.setDate(baseDate.getDate() + offset);
    const iso = dt.toISOString().slice(0, 10);
    const rng = makeRng(hashSeed(`${originCode}-${destCode}-${iso}-cal`));
    const dow = dt.getDay();
    // Midweek Tuesday/Wednesday are usually cheaper; Thursday/Friday weekend spikes
    const dowFactor = dow === 2 || dow === 3 ? 0.84 : dow === 4 || dow === 5 ? 1.15 : 0.98;
    const jitter = 0.88 + rng() * 0.26;
    const price = Math.round((baseOneWay * tripFactor * cabinMult * dowFactor * jitter) / 5) * 5;
    rawPoints.push({ date: dt, price });
  }

  const prices = rawPoints.map((p) => p.price);
  const minP = Math.min(...prices);
  const maxP = Math.max(...prices);
  const range = Math.max(1, maxP - minP);

  return rawPoints.map(({ date, price }) => {
    const ratio = (price - minP) / range;
    const level: 'cheap' | 'mid' | 'high' =
      ratio <= 0.34 ? 'cheap' : ratio <= 0.7 ? 'mid' : 'high';
    return {
      date: date.toISOString().slice(0, 10),
      dayShortAr: daysAr[date.getDay()],
      dayShortEn: daysEn[date.getDay()],
      dayNum: String(date.getDate()),
      monthShortAr: monthsAr[date.getMonth()],
      monthShortEn: monthsEn[date.getMonth()],
      priceSar: price,
      level,
    };
  });
}

export function searchFlights(params: SearchParams): {
  offers: FlightOffer[];
  distanceKm: number;
  cheapestOverallSar: number;
  averageMarketSar: number;
  aiBuyAdvice: {
    action: 'buy_now' | 'wait';
    percentDiff: number;
    headlineAr: string;
    headlineEn: string;
    detailAr: string;
    detailEn: string;
  };
} {
  const origin = AIRPORT_MAP[params.originCode] ?? AIRPORTS[0];
  const dest = AIRPORT_MAP[params.destinationCode] ?? AIRPORTS[4];
  const distanceKm = Math.max(450, haversineKm(origin.lat, origin.lng, dest.lat, dest.lng));
  const airlines = chooseRelevantAirlines(origin.code, dest.code, distanceKm);
  const baseOneWay = getBaseRouteOneWaySar(origin.code, dest.code);
  const tripFactor = params.tripType === 'roundtrip' ? 1.76 : 1.0;
  const cabinMult = CABIN_MULTIPLIER[params.cabin];

  const seedBase = hashSeed(
    `${origin.code}-${dest.code}-${params.departDate}-${params.returnDate}-${params.tripType}-${params.cabin}`
  );
  const rng = makeRng(seedBase);

  const layoverHubs = ['MCT', 'DXB', 'DOH', 'IST', 'RUH', 'CAI'].filter(
    (h) => h !== origin.code && h !== dest.code
  );

  const rawOffers: FlightOffer[] = [];

  airlines.forEach((airline, idx) => {
    // Generate 1-2 flights for top airlines so we get ~11-13 varied offers
    const variants = idx < 3 ? 2 : 1;

    for (let v = 0; v < variants; v++) {
      const canBeDirect =
        distanceKm < 6600 ||
        airline.hubs.includes(origin.code) ||
        airline.hubs.includes(dest.code);

      let stops = 0;
      if (!canBeDirect) {
        stops = 1;
      } else if (v === 1 || (!airline.hubs.includes(origin.code) && !airline.hubs.includes(dest.code) && rng() > 0.35)) {
        stops = 1;
      }

      const cruiseSpeedKmH = 815;
      const directDuration = Math.round((distanceKm / cruiseSpeedKmH) * 60 + 38);
      const layoverMin = stops === 0 ? 0 : 75 + Math.floor(rng() * 145);
      const totalDuration = directDuration + (stops === 1 ? layoverMin + 35 : 0);

      const depHour = [1, 3, 6, 8, 10, 13, 15, 18, 20, 22, 23][Math.floor(rng() * 11)];
      const depMin = [0, 10, 15, 25, 30, 40, 45, 55][Math.floor(rng() * 8)];
      const depTotal = depHour * 60 + depMin;
      const depClock = formatClock(depTotal);
      const arrClock = formatClock(depTotal + totalDuration);

      const layoverCode =
        stops === 1
          ? airline.hubs.find((h) => h !== origin.code && h !== dest.code) ||
            layoverHubs[Math.floor(rng() * layoverHubs.length)]
          : undefined;

      const flightNum = `${airline.code}${102 + Math.floor(rng() * 880)}`;
      const aircraft = airline.aircrafts[Math.floor(rng() * airline.aircrafts.length)];

      const outbound: FlightLeg = {
        flightNumber: flightNum,
        originCode: origin.code,
        destinationCode: dest.code,
        departureTime: depClock.clock,
        arrivalTime: arrClock.clock,
        nextDayArrival: arrClock.nextDay,
        durationMinutes: totalDuration,
        stops,
        layoverCode,
        layoverMinutes: stops === 1 ? layoverMin : undefined,
        aircraft,
      };

      let inbound: FlightLeg | undefined;
      if (params.tripType === 'roundtrip') {
        const retDepTotal = (8 + Math.floor(rng() * 14)) * 60 + [0, 15, 30, 45][Math.floor(rng() * 4)];
        const retDur = totalDuration + Math.floor((rng() - 0.5) * 24);
        const rDep = formatClock(retDepTotal);
        const rArr = formatClock(retDepTotal + retDur);
        inbound = {
          flightNumber: `${airline.code}${103 + Math.floor(rng() * 880)}`,
          originCode: dest.code,
          destinationCode: origin.code,
          departureTime: rDep.clock,
          arrivalTime: rArr.clock,
          nextDayArrival: rArr.nextDay,
          durationMinutes: retDur,
          stops,
          layoverCode,
          layoverMinutes: stops === 1 ? Math.max(65, layoverMin - 10) : undefined,
          aircraft,
        };
      }

      // Compute realistic fare
      const airlineFactor = airline.isLowCost
        ? 0.77
        : airline.rating >= 4.8
        ? 1.14
        : 0.96 + rng() * 0.14;
      const stopDiscount = stops === 0 ? 1.12 : 0.87;
      const dateNoise = 0.89 + rng() * 0.24;
      const baseFare = Math.max(
        260,
        Math.round((baseOneWay * tripFactor * cabinMult * airlineFactor * stopDiscount * dateNoise) / 5) * 5
      );

      // Compare across 5-6 Wego-style booking providers
      const selectedProviders = BOOKING_PROVIDERS.slice(0, 5 + (rng() > 0.5 ? 1 : 0));
      const quotes: ProviderQuote[] = selectedProviders
        .map((provider) => {
          const pJitter = 0.95 + rng() * 0.11;
          const priceSar = Math.round((baseFare * provider.feeFactor * pJitter) / 5) * 5;
          return {
            provider,
            priceSar,
            freeCancel: provider.id === 'official' || provider.id === 'booking-flights' || rng() > 0.65,
            seatsLeft: 2 + Math.floor(rng() * 7),
          };
        })
        .sort((a, b) => a.priceSar - b.priceSar);

      const cheapestPriceSar = quotes[0].priceSar;
      const avgMarketPriceSar = Math.round(
        (quotes.reduce((acc, q) => acc + q.priceSar, 0) / quotes.length) * 1.12
      );
      const savingsSar = Math.max(45, avgMarketPriceSar - cheapestPriceSar);
      const savingsPercent = Math.min(34, Math.max(6, Math.round((savingsSar / avgMarketPriceSar) * 100)));

      const baggageKg =
        params.cabin === 'business' || params.cabin === 'first'
          ? 40
          : airline.baggageIncludedKg;

      const co2Kg = Math.round(distanceKm * (stops === 0 ? 0.115 : 0.138) * (params.tripType === 'roundtrip' ? 2 : 1));

      // Smart score balancing price, duration, stops, and airline quality
      const rawScore =
        96 -
        stops * 11 -
        (cheapestPriceSar / (baseOneWay * tripFactor * cabinMult)) * 16 +
        airline.rating * 3.5;
      const score = Math.max(68, Math.min(99, Math.round(rawScore)));

      rawOffers.push({
        id: `${flightNum}-${v}-${seedBase % 997}`,
        airline,
        outbound,
        inbound,
        cabin: params.cabin,
        providers: quotes,
        cheapestPriceSar,
        avgMarketPriceSar,
        savingsSar,
        savingsPercent,
        baggageKg,
        carryOnKg: 7,
        hasWifi: !airline.isLowCost || rng() > 0.5,
        hasMeal: !airline.isLowCost || params.cabin !== 'economy',
        co2Kg,
        score,
        badge: null,
      });
    }
  });

  // Tag cheapest, fastest, best value
  if (rawOffers.length > 0) {
    const cheapest = [...rawOffers].sort((a, b) => a.cheapestPriceSar - b.cheapestPriceSar)[0];
    const fastest = [...rawOffers].sort(
      (a, b) => a.outbound.durationMinutes - b.outbound.durationMinutes
    )[0];
    const best = [...rawOffers].sort((a, b) => b.score - a.score)[0];

    cheapest.badge = 'cheapest';
    if (fastest.id !== cheapest.id) fastest.badge = 'fastest';
    if (best.id !== cheapest.id && best.id !== fastest.id) best.badge = 'best';
  }

  rawOffers.sort((a, b) => a.cheapestPriceSar - b.cheapestPriceSar);

  const cheapestOverallSar = rawOffers[0]?.cheapestPriceSar ?? baseOneWay;
  const averageMarketSar = Math.round(
    rawOffers.reduce((sum, o) => sum + o.cheapestPriceSar, 0) / Math.max(1, rawOffers.length)
  );
  const pctBelowAvg = Math.max(
    8,
    Math.min(28, Math.round(((averageMarketSar - cheapestOverallSar) / Math.max(1, averageMarketSar)) * 100) + 7)
  );

  return {
    offers: rawOffers,
    distanceKm,
    cheapestOverallSar,
    averageMarketSar,
    aiBuyAdvice: {
      action: pctBelowAvg >= 12 ? 'buy_now' : 'wait',
      percentDiff: pctBelowAvg,
      headlineAr:
        pctBelowAvg >= 12
          ? `الأسعار الآن أقل بـ ${pctBelowAvg}% من المعتاد — يُنصح بالحجز الآن`
          : `الأسعار مستقرة — يمكنك تفعيل تنبيه السعر لفرصة توفير إضافية`,
      headlineEn:
        pctBelowAvg >= 12
          ? `Prices are ${pctBelowAvg}% below typical fares — Book Now`
          : `Fares are steady — Set a price alert to catch a drop`,
      detailAr: `رصدنا ${rawOffers.length} رحلة عبر ${BOOKING_PROVIDERS.length} مواقع حجز عالمية ومحلية لضمان أرخص تذكرة متاحة.`,
      detailEn: `Scanned ${rawOffers.length} itineraries across ${BOOKING_PROVIDERS.length} global & regional booking partners.`,
    },
  };
}

// Used by the 3D Globe Explorer to compute cheapest ticket from origin to every other destination
export function getExploreDeals(originCode: string): Array<{
  destinationCode: string;
  cheapestRoundTripSar: number;
  directAvailable: boolean;
  flightTimeMin: number;
  distanceKm: number;
  discountPercent: number;
}> {
  const origin = AIRPORT_MAP[originCode] ?? AIRPORTS[0];
  return AIRPORTS.filter((a) => a.code !== origin.code)
    .map((dest) => {
      const dist = haversineKm(origin.lat, origin.lng, dest.lat, dest.lng);
      const rng = makeRng(hashSeed(`explore-${origin.code}-${dest.code}`));
      const oneWay = getBaseRouteOneWaySar(origin.code, dest.code);
      const roundTrip = Math.round((oneWay * 1.56 * (0.88 + rng() * 0.22)) / 10) * 10;
      const flightTimeMin = Math.round((dist / 815) * 60 + 35);
      const directAvailable = dist < 6400 || ['LHR', 'CDG', 'IST', 'DXB', 'DOH', 'CAI', 'RUH', 'JED', 'KUL', 'BKK', 'MLE', 'SIN'].includes(dest.code);
      const discountPercent = 14 + Math.floor(rng() * 24);
      return {
        destinationCode: dest.code,
        cheapestRoundTripSar: roundTrip,
        directAvailable,
        flightTimeMin,
        distanceKm: dist,
        discountPercent,
      };
    })
    .sort((a, b) => a.cheapestRoundTripSar - b.cheapestRoundTripSar);
}
