import { AIRPORT_MAP, AIRPORTS } from '../data/airports';
import { getCuratedPackForDestination } from '../data/destinationGuides';
import { getBaseRouteOneWaySar } from './flightEngine';
import type {
  BudgetTier,
  HotelOption,
  ItineraryActivity,
  ItineraryDay,
  PackingItem,
  TripPlan,
  TripStyle,
} from '../types/travel';

interface GeneratePlanInput {
  originCode: string;
  destinationCode: string;
  startDate: string;
  daysCount: number;
  travelers: number;
  budgetTier: BudgetTier;
  styles: TripStyle[];
  halalOnly: boolean;
  flightCostPerPersonSar?: number;
  selectedAirlineAr?: string;
  selectedAirlineEn?: string;
}

const DAY_THEMES: Array<{ ar: string; en: string }> = [
  { ar: 'الوصول، التسكين واستكشاف أولي ساحر', en: 'Arrival, Check-In & First Impressions' },
  { ar: 'قلب المدينة وأشهر المعالم الأيقونية', en: 'Heart of the City & Signature Icons' },
  { ar: 'مغامرة الطبيعة والإطلالات البانورامية', en: 'Nature Escape & Panoramic Views' },
  { ar: 'التسوق الراقي، الثقافة وتجارب التذوق', en: 'Curated Shopping, Culture & Gastronomy' },
  { ar: 'استرخاء، جواهر مخفية وأمسية لا تُنسى', en: 'Hidden Gems, Relaxation & Sunset Magic' },
  { ar: 'رحلة خارجية مميزة وتجارب محلية أصيلة', en: 'Day Excursion & Authentic Local Flavors' },
  { ar: 'جولة حرة وتصوير في أجمل الأحياء', en: 'Free-Flow Discovery & Scenic Quarters' },
];

const EXTRA_FILLER_ACTIVITIES = (
  cityAr: string,
  cityEn: string,
  costIndex: number,
  dayIdx: number
): ItineraryActivity[] => {
  const tierFactor = Math.max(0.7, costIndex);
  return [
    {
      id: `fill-m-${dayIdx}`,
      time: '09:30',
      period: 'morning',
      titleAr: `قهوة الصباح وجولة حرة في الأحياء الهادئة بـ ${cityAr}`,
      titleEn: `Specialty Coffee & Neighborhood Walk in ${cityEn}`,
      descAr: `استمتع بفطور محلي طازج ثم تمشّ في الشوارع الجانبية الساحرة والمقاهي المستقلة.`,
      descEn: `Start slow with local pastries and artisan coffee before exploring charming backstreets.`,
      locationAr: `الأحياء المحلية — ${cityAr}`,
      locationEn: `Local Quarter, ${cityEn}`,
      costSar: Math.round(55 * tierFactor),
      tipAr: 'الصباح الباكر هو الأفضل لالتقاط صور خالية من الزحام.',
      tipEn: 'Early morning offers soft lighting and quiet streets for photography.',
      halalFriendly: true,
      category: 'lifestyle',
    },
    {
      id: `fill-a-${dayIdx}`,
      time: '14:30',
      period: 'afternoon',
      titleAr: `زيارة متحف أو معرض تفاعلي واستراحة في حديقة ${cityAr}`,
      titleEn: `Interactive Museum & Scenic Park Break in ${cityEn}`,
      descAr: `توازن مريح بين الاستكشاف الثقافي والاسترخاء وسط المساحات الخضراء.`,
      descEn: `Balanced afternoon pairing cultural discovery with a breezy park coffee break.`,
      locationAr: `وسط ${cityAr}`,
      locationEn: `Central ${cityEn}`,
      costSar: Math.round(85 * tierFactor),
      tipAr: 'خصّص ساعة استراحة في منتصف اليوم لتجديد نشاطك للمساء.',
      tipEn: 'A 1-hour afternoon recharge keeps evening energy high!',
      category: 'culture',
    },
    {
      id: `fill-d-${dayIdx}`,
      time: '19:45',
      period: 'dining',
      titleAr: `عشاء مميز في أحد أبرز مطاعم ${cityAr} (خيارات حلال)`,
      titleEn: `Curated Dinner at a Top-Rated ${cityEn} Spot (Halal Options)`,
      descAr: `تجربة طعام شهية تجمع بين النكهات المحلية الأصيلة والأجواء الراقية.`,
      descEn: `Memorable dinner showcasing local culinary artistry in a welcoming atmosphere.`,
      locationAr: `منطقة المطاعم — ${cityAr}`,
      locationEn: `Dining District, ${cityEn}`,
      costSar: Math.round(145 * tierFactor),
      tipAr: 'اسأل النادل عن طبق الشيف اليومي المميز!',
      tipEn: 'Ask your server for the daily chef specialty!',
      halalFriendly: true,
      category: 'food',
    },
  ];
};

function addDaysIso(startIso: string, add: number): string {
  const dt = new Date(`${startIso}T12:00:00`);
  dt.setDate(dt.getDate() + add);
  return dt.toISOString().slice(0, 10);
}

export function generatePackingList(
  destCode: string,
  daysCount: number,
  styles: TripStyle[]
): PackingItem[] {
  const dest = AIRPORT_MAP[destCode] ?? AIRPORTS[4];
  const items: Array<Omit<PackingItem, 'id' | 'checked'>> = [
    { category: 'docs', labelAr: 'جواز سفر ساري لأكثر من 6 أشهر + نسخة رقمية', labelEn: 'Passport (6+ months validity) + digital scan' },
    { category: 'docs', labelAr: 'تذاكر الطيران + تأكيد الفندق + تأمين السفر', labelEn: 'Flight e-tickets, hotel vouchers & travel insurance' },
    { category: 'docs', labelAr: `التأشيرة / تصريح الدخول (${dest.cityAr})`, labelEn: `Visa / Entry Authorization (${dest.cityEn})` },
    { category: 'docs', labelAr: 'بطاقة بنكية للسفر بدون رسوم عملات + كاش احتياطي', labelEn: 'Zero-FX travel card + small local cash' },
    { category: 'tech', labelAr: `تفعيل شريحة eSIM لـ ${dest.cityAr} قبل الإقلاع`, labelEn: `Pre-activate ${dest.cityEn} eSIM before departure` },
    { category: 'tech', labelAr: `محوّل كهرباء عالمي (${dest.plugType})`, labelEn: `Universal power adapter (${dest.plugType})` },
    { category: 'tech', labelAr: 'شاحن متنقل Power Bank (أقل من 20,000mAh للطائرة)', labelEn: 'Carry-on Power Bank (< 20,000mAh)' },
    { category: 'clothes', labelAr: `ملابس مريحة تكفي ${daysCount} أيام + حذاء مشي ممتاز`, labelEn: `Comfortable outfits for ${daysCount} days + walking shoes` },
    {
      category: 'clothes',
      labelAr:
        dest.climate === 'cool'
          ? 'جاكيت دافئ مقاوم للمطر ومظلة صغيرة قابلة للطي'
          : dest.climate === 'tropical'
          ? 'ملابس قطنية خفيفة + نظارة شمسية + واقي شمس SPF50'
          : 'جاكيت خفيف للمساء + نظارة شمسية أنيقة',
      labelEn:
        dest.climate === 'cool'
          ? 'Warm water-resistant jacket & compact umbrella'
          : dest.climate === 'tropical'
          ? 'Breathable linen/cotton wear, sunglasses & SPF50 sunscreen'
          : 'Light evening jacket & sunglasses',
    },
    { category: 'essentials', labelAr: 'وسادة رقبة للطائرة + سماعات عزل ضوضاء', labelEn: 'Flight neck pillow & noise-canceling headphones' },
    { category: 'essentials', labelAr: 'أدوية شخصية أساسية ومعقم يدين', labelEn: 'Personal essentials, pain reliever & sanitizer' },
  ];

  if (dest.climate === 'tropical' || styles.includes('relax')) {
    items.push({
      category: 'clothes',
      labelAr: 'ملابس سباحة + حافظة هاتف مقاومة للماء للشاطئ',
      labelEn: 'Swimwear & waterproof phone pouch for beach/boat days',
    });
  }
  if (styles.includes('shopping')) {
    items.push({
      category: 'essentials',
      labelAr: 'شنطة إضافية قابلة للطي للمشتريات والهدايا + ميزان حقائب',
      labelEn: 'Foldable extra duffel for shopping + digital luggage scale',
    });
  }
  if (styles.includes('family')) {
    items.push({
      category: 'essentials',
      labelAr: 'وجبات خفيفة للأطفال + أنشطة ترفيهية لرحلة الطائرة',
      labelEn: 'Kid-friendly flight snacks & in-flight entertainment',
    });
  }

  return items.map((item, idx) => ({
    ...item,
    id: `pack-${idx + 1}`,
    checked: idx < 2, // Pre-check first 2 essentials to demonstrate interactivity
  }));
}

export function generateAtoZTripPlan(input: GeneratePlanInput): TripPlan {
  const dest = AIRPORT_MAP[input.destinationCode] ?? AIRPORTS[4];
  const pack = getCuratedPackForDestination(
    dest.code,
    dest.cityAr,
    dest.cityEn,
    dest.baseCostIndex
  );

  const hotels: HotelOption[] = pack.hotels.map((h, idx) => ({
    ...h,
    id: `hotel-${dest.code}-${idx}`,
  }));

  const matchedHotel =
    hotels.find((h) => h.tier === input.budgetTier) ?? hotels[1] ?? hotels[0];

  const flightCostPerPersonSar =
    input.flightCostPerPersonSar ??
    Math.round(getBaseRouteOneWaySar(input.originCode, dest.code) * 1.65);

  // Rank curated spots by matching user styles
  const scoredSpots = [...pack.spots].sort((a, b) => {
    const aMatch = a.styles.filter((s) => input.styles.includes(s)).length;
    const bMatch = b.styles.filter((s) => input.styles.includes(s)).length;
    return bMatch - aMatch;
  });

  const nonDiningSpots = scoredSpots.filter((s) => s.period !== 'dining');
  const diningSpots = scoredSpots.filter((s) => s.period === 'dining');

  const tierCostMultiplier =
    input.budgetTier === 'budget' ? 0.8 : input.budgetTier === 'luxury' ? 1.45 : 1.0;

  const days: ItineraryDay[] = [];
  let spotCursor = 0;

  for (let d = 1; d <= input.daysCount; d++) {
    const dateLabel = addDaysIso(input.startDate, d - 1);
    const activities: ItineraryActivity[] = [];

    if (d === 1) {
      // Day 1: Arrival from A
      activities.push({
        id: `d1-arrival`,
        time: '13:00',
        period: 'afternoon',
        titleAr: `الوصول إلى ${dest.airportNameAr} والانتقال للفندق`,
        titleEn: `Arrive at ${dest.airportNameEn} & Hotel Transfer`,
        descAr: dest.airportTransferAr,
        descEn: dest.airportTransferEn,
        locationAr: dest.airportNameAr,
        locationEn: dest.airportNameEn,
        costSar: dest.airportTransferCostSar,
        tipAr: dest.esimTipAr,
        tipEn: dest.esimTipEn,
        category: 'transfer',
      });

      activities.push({
        id: `d1-checkin`,
        time: '15:30',
        period: 'afternoon',
        titleAr: `تسجيل الدخول في ${matchedHotel.nameAr} وراحة سريعة`,
        titleEn: `Check-In at ${matchedHotel.nameEn} & Freshen Up`,
        descAr: `تسكين مريح في ${matchedHotel.areaAr} — ${matchedHotel.highlightAr}.`,
        descEn: `Settle in at ${matchedHotel.areaEn} — ${matchedHotel.highlightEn}.`,
        locationAr: matchedHotel.areaAr,
        locationEn: matchedHotel.areaEn,
        costSar: 0,
        tipAr: 'اطلب من الاستقبال غرفة في طابق علوي لإطلالة أهدأ وأجمل!',
        tipEn: 'Ask reception for a higher-floor room for quieter views!',
        category: 'hotel',
      });

      const firstEvening =
        nonDiningSpots.find((s) => s.period === 'evening') ?? nonDiningSpots[0];
      if (firstEvening) {
        activities.push({
          id: `d1-eve`,
          time: '18:00',
          period: 'evening',
          titleAr: firstEvening.titleAr,
          titleEn: firstEvening.titleEn,
          descAr: firstEvening.descAr,
          descEn: firstEvening.descEn,
          locationAr: firstEvening.locationAr,
          locationEn: firstEvening.locationEn,
          costSar: Math.round(firstEvening.costSar * tierCostMultiplier),
          tipAr: firstEvening.tipAr,
          tipEn: firstEvening.tipEn,
          category: firstEvening.category,
        });
      }

      const welcomeDinner = diningSpots[0];
      if (welcomeDinner) {
        activities.push({
          id: `d1-din`,
          time: '20:30',
          period: 'dining',
          titleAr: welcomeDinner.titleAr,
          titleEn: welcomeDinner.titleEn,
          descAr: welcomeDinner.descAr,
          descEn: welcomeDinner.descEn,
          locationAr: welcomeDinner.locationAr,
          locationEn: welcomeDinner.locationEn,
          costSar: Math.round(welcomeDinner.costSar * tierCostMultiplier),
          tipAr: welcomeDinner.tipAr,
          tipEn: welcomeDinner.tipEn,
          halalFriendly: true,
          category: 'food',
        });
      }
    } else if (d === input.daysCount) {
      // Last Day: Departure to Z
      activities.push({
        id: `dlast-breakfast`,
        time: '09:30',
        period: 'morning',
        titleAr: `إفطار أخير وجولة تسوق هدايا في ${dest.cityAr}`,
        titleEn: `Final Breakfast & Souvenir Shopping in ${dest.cityEn}`,
        descAr: `اقتناء الهدايا التذكارية والحلويات المحلية وتجهيز فواتير الـ Tax-Free قبل المطار.`,
        descEn: `Pick up artisanal souvenirs, local sweets, and organize Tax-Free receipts before heading out.`,
        locationAr: `وسط ${dest.cityAr}`,
        locationEn: `Central ${dest.cityEn}`,
        costSar: Math.round(140 * dest.baseCostIndex),
        tipAr: 'تأكد من وزن الحقائب ومطابقتها للوزن المسموح على تذكرتك قبل التوجه للمطار.',
        tipEn: 'Double-check baggage weight against your airline allowance before checkout.',
        category: 'shopping',
      });

      activities.push({
        id: `dlast-checkout`,
        time: '13:00',
        period: 'afternoon',
        titleAr: `تسجيل المغادرة والانطلاق إلى ${dest.airportNameAr}`,
        titleEn: `Hotel Checkout & Transfer to ${dest.airportNameEn}`,
        descAr: `يُنصح بالوصول للمطار قبل الرحلة الدولية بـ 3 ساعات لإتمام استرداد الضريبة والصعود المريح.`,
        descEn: `Arrive 3 hours ahead for stress-free VAT refund processing, duty-free & boarding.`,
        locationAr: dest.airportNameAr,
        locationEn: dest.airportNameEn,
        costSar: dest.airportTransferCostSar,
        tipAr: 'رحلة عودة سعيدة وآمنة! لا تنسَ الاحتفاظ ببطاقة الصعود الرقمية.',
        tipEn: 'Safe travels home! Keep your mobile boarding pass ready.',
        category: 'transfer',
      });
    } else {
      // Full exploration day
      const fillers = EXTRA_FILLER_ACTIVITIES(dest.cityAr, dest.cityEn, dest.baseCostIndex, d);
      const morningSpot = nonDiningSpots[spotCursor % nonDiningSpots.length];
      spotCursor++;
      const afternoonSpot = nonDiningSpots[spotCursor % nonDiningSpots.length];
      spotCursor++;

      if (morningSpot && spotCursor <= nonDiningSpots.length + 2) {
        activities.push({
          id: `d${d}-m`,
          time: '09:30',
          period: 'morning',
          titleAr: morningSpot.titleAr,
          titleEn: morningSpot.titleEn,
          descAr: morningSpot.descAr,
          descEn: morningSpot.descEn,
          locationAr: morningSpot.locationAr,
          locationEn: morningSpot.locationEn,
          costSar: Math.round(morningSpot.costSar * tierCostMultiplier),
          tipAr: morningSpot.tipAr,
          tipEn: morningSpot.tipEn,
          category: morningSpot.category,
        });
      } else {
        activities.push(fillers[0]);
      }

      if (afternoonSpot && afternoonSpot.titleEn !== morningSpot?.titleEn) {
        activities.push({
          id: `d${d}-a`,
          time: '14:30',
          period: 'afternoon',
          titleAr: afternoonSpot.titleAr,
          titleEn: afternoonSpot.titleEn,
          descAr: afternoonSpot.descAr,
          descEn: afternoonSpot.descEn,
          locationAr: afternoonSpot.locationAr,
          locationEn: afternoonSpot.locationEn,
          costSar: Math.round(afternoonSpot.costSar * tierCostMultiplier),
          tipAr: afternoonSpot.tipAr,
          tipEn: afternoonSpot.tipEn,
          category: afternoonSpot.category,
        });
      } else {
        activities.push(fillers[1]);
      }

      const dinnerSpot = diningSpots[(d - 1) % Math.max(1, diningSpots.length)];
      if (dinnerSpot && d === 2) {
        activities.push({
          id: `d${d}-d`,
          time: '20:00',
          period: 'dining',
          titleAr: dinnerSpot.titleAr,
          titleEn: dinnerSpot.titleEn,
          descAr: dinnerSpot.descAr,
          descEn: dinnerSpot.descEn,
          locationAr: dinnerSpot.locationAr,
          locationEn: dinnerSpot.locationEn,
          costSar: Math.round(dinnerSpot.costSar * tierCostMultiplier),
          tipAr: dinnerSpot.tipAr,
          tipEn: dinnerSpot.tipEn,
          halalFriendly: true,
          category: 'food',
        });
      } else {
        activities.push(fillers[2]);
      }
    }

    const themeObj =
      d === 1
        ? DAY_THEMES[0]
        : d === input.daysCount
        ? { ar: 'التسوق الأخير والعودة بالسلامة', en: 'Last-Minute Gems & Smooth Departure' }
        : DAY_THEMES[((d - 1) % (DAY_THEMES.length - 1)) + 1];

    days.push({
      dayNumber: d,
      dateLabel,
      themeAr: themeObj.ar,
      themeEn: themeObj.en,
      activities,
    });
  }

  return {
    id: `plan-${dest.code}-${Date.now()}`,
    createdAt: new Date().toISOString(),
    originCode: input.originCode,
    destinationCode: dest.code,
    startDate: input.startDate,
    daysCount: input.daysCount,
    travelers: input.travelers,
    budgetTier: input.budgetTier,
    styles: input.styles,
    halalOnly: input.halalOnly,
    flightCostPerPersonSar,
    selectedAirlineAr: input.selectedAirlineAr,
    selectedAirlineEn: input.selectedAirlineEn,
    selectedHotelId: matchedHotel.id,
    hotels,
    days,
    packingList: generatePackingList(dest.code, input.daysCount, input.styles),
  };
}

export function calculateTripBudget(plan: TripPlan) {
  const dest = AIRPORT_MAP[plan.destinationCode] ?? AIRPORTS[4];
  const hotel =
    plan.hotels.find((h) => h.id === plan.selectedHotelId) ?? plan.hotels[0];
  const nights = Math.max(1, plan.daysCount - 1);
  const rooms = Math.max(1, Math.ceil(plan.travelers / 2));

  const tierFoodMult =
    plan.budgetTier === 'budget' ? 0.78 : plan.budgetTier === 'luxury' ? 1.55 : 1.0;

  const flightsTotal = plan.flightCostPerPersonSar * plan.travelers;
  const hotelsTotal = hotel.pricePerNightSar * nights * rooms;
  const activitiesTotal =
    plan.days.reduce(
      (sum, day) => sum + day.activities.reduce((aSum, act) => aSum + act.costSar, 0),
      0
    ) * plan.travelers;
  const foodTotal = Math.round(
    dest.dailyFoodBaseSar * tierFoodMult * plan.daysCount * plan.travelers
  );
  const transportTotal = Math.round(
    (dest.dailyTransportBaseSar * plan.daysCount + dest.airportTransferCostSar * 2) *
      Math.max(1, Math.ceil(plan.travelers / 2))
  );

  const grandTotal =
    flightsTotal + hotelsTotal + activitiesTotal + foodTotal + transportTotal;

  return {
    flightsTotal,
    hotelsTotal,
    activitiesTotal,
    foodTotal,
    transportTotal,
    grandTotal,
    perPerson: Math.round(grandTotal / Math.max(1, plan.travelers)),
    nights,
    rooms,
    hotel,
  };
}
