import type { AdPlacement } from './AdService';

// Only the store build (`vite build --mode release`, see .env.release) shows real ads. Every other
// build uses Google's sample ad unit, so testing on a phone never counts as invalid traffic.
export const RELEASE_ADS = import.meta.env.VITE_ADS_RELEASE === '1';

// Google's sample rewarded ad unit for Android: always serves test ads.
const TEST_REWARDED_AD_ID = 'ca-app-pub-3940256099942544/5224354917';

// Real rewarded ad units of the "Taste Tour: Idle Restaurant" AdMob app, one per placement so
// reports show what each reward earns (names in the AdMob console in comments).
const RELEASE_AD_UNITS: Record<AdPlacement, string> = {
  rush: 'ca-app-pub-6709000702163453/2588576173', // Rush 2x
  timeSkip: 'ca-app-pub-6709000702163453/6336249495', // Extra cash
  offlineDouble: 'ca-app-pub-6709000702163453/4465985811', // Offline double
  vip: 'ca-app-pub-6709000702163453/2885310839', // VIP tip
  dailyDouble: 'ca-app-pub-6709000702163453/3965050640', // Daily double
  busDouble: 'ca-app-pub-6709000702163453/3881737270', // Tour bus double
  labSpeedUp: 'ca-app-pub-6709000702163453/4563816441', // Lab speed up
  streakSave: 'ca-app-pub-6709000702163453/8698502570', // Streak saver
  staffHelp: 'ca-app-pub-6709000702163453/6997361916', // Staff help
  nightCrew: 'ca-app-pub-6709000702163453/4372244757', // Night crew
  cateringDouble: 'ca-app-pub-6709000702163453/4699547813', // Catering double
  cafeDouble: 'ca-app-pub-6709000702163453/9764172236', // Barista special double
  musicianDouble: 'ca-app-pub-6709000702163453/3634325261', // Street musician double
  schoolDouble: 'ca-app-pub-6709000702163453/9567684936', // School graduates double
  schoolSpeedUp: 'ca-app-pub-6709000702163453/2073384475', // School speed up
  pantryRestock: 'ca-app-pub-6709000702163453/7381998583', // Pantry free restock
  chefCard: 'ca-app-pub-6709000702163453/6068916915', // Free chef card
  franchiseBonus: 'ca-app-pub-6709000702163453/9760302807', // Franchise bonus
};

export function rewardedAdUnit(placement: AdPlacement): string {
  return (RELEASE_ADS && RELEASE_AD_UNITS[placement]) || TEST_REWARDED_AD_ID;
}
