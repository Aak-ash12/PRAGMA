export interface LiveCityStatus {
  id: number;
  name: string;
  lat: number;
  lon: number;
  x: number;
  y: number;
  risk: 'High' | 'Medium' | 'Low';
  initialColor: string;
  problem: string;
  telemetry: string;
  solution: string;
  deployedMsg: string;
  scenario: 'flood' | 'disease' | 'power' | 'weather' | 'traffic';
  metrics: {
    tempC: number;
    humidityPct: number;
    rainMm: number;
    windKmh: number;
    aqi: number;
    pm25: number;
  };
  updatedAt: string;
  isLiveApi: boolean;
}

interface CitySeed {
  id: number;
  name: string;
  lat: number;
  lon: number;
  x: number;
  y: number;
}

export const TN_CITIES: CitySeed[] = [
  { id: 1, name: 'Chennai', lat: 13.0827, lon: 80.2707, x: 79, y: 23 },
  { id: 2, name: 'Coimbatore', lat: 11.0168, lon: 76.9558, x: 23, y: 58 },
  { id: 3, name: 'Madurai', lat: 9.9252, lon: 78.1198, x: 49, y: 66 },
  { id: 4, name: 'Salem', lat: 11.6643, lon: 78.1460, x: 49, y: 38 },
  { id: 5, name: 'Tiruchirappalli', lat: 10.7905, lon: 78.7047, x: 59, y: 54 },
  { id: 6, name: 'Tirunelveli', lat: 8.7139, lon: 77.7567, x: 38, y: 76 },
  { id: 7, name: 'Vellore', lat: 12.9165, lon: 79.1325, x: 60, y: 25 },
  { id: 8, name: 'Erode', lat: 11.3410, lon: 77.7172, x: 35, y: 47 },
  { id: 9, name: 'Cuddalore', lat: 11.7480, lon: 79.7714, x: 75, y: 43 },
  { id: 10, name: 'Thoothukudi', lat: 8.7642, lon: 78.1348, x: 61, y: 75 },
];

function classifyCitySituation(
  city: CitySeed,
  tempC: number,
  humidityPct: number,
  rainMm: number,
  windKmh: number,
  weatherCode: number,
  aqi: number,
  pm25: number,
  updatedAt: string,
  isLiveApi: boolean
): LiveCityStatus {
  const telemetry = `Temp ${tempC.toFixed(1)}°C | Rain ${rainMm.toFixed(1)}mm/h | Wind ${windKmh.toFixed(0)}km/h | RH ${humidityPct.toFixed(0)}% | AQI ${Math.round(aqi)} (PM2.5: ${pm25.toFixed(1)})`;

  let risk: 'High' | 'Medium' | 'Low' = 'Low';
  let initialColor = '#10B981';
  let problem = `Stable Urban Conditions (${tempC.toFixed(1)}°C, AQI ${Math.round(aqi)})`;
  let solution = 'Routine telemetry surveillance active across local stations.';
  let deployedMsg = 'Verified Safe: District infrastructure operating normally.';
  let scenario: 'flood' | 'disease' | 'power' | 'weather' | 'traffic' = 'weather';

  // High-Severity Real-Time Triggers (Red / Rose / Flame Orange)
  if (rainMm >= 8 || weatherCode >= 63 || weatherCode === 95 || weatherCode === 96 || weatherCode === 99) {
    risk = 'High';
    initialColor = '#EF4444';
    scenario = 'flood';
    problem = `Heavy Rain & Flood Inflow Risk (${rainMm.toFixed(1)} mm/h)`;
    solution = `Activate Storm Pumps & Open Floodgate Channels in ${city.name}`;
    deployedMsg = `Mitigated: High-capacity storm pumps & drainage teams deployed in ${city.name}.`;
  } else if (windKmh >= 30) {
    risk = 'High';
    initialColor = '#EC4899';
    scenario = 'weather';
    problem = `High Wind & Coastal Gale Hazard (${windKmh.toFixed(0)} km/h)`;
    solution = `Secure Power Feeders & Issue Marine/Cyclone Advisory in ${city.name}`;
    deployedMsg = `Mitigated: Coastal emergency patrols & feeder stabilizers active in ${city.name}.`;
  } else if (tempC >= 35) {
    risk = 'High';
    initialColor = '#F97316';
    scenario = 'power';
    problem = `Extreme Heatwave & Power Grid Surge (${tempC.toFixed(1)}°C)`;
    solution = `Dispatch Solar/Hydro Peaking Power & Cooling Centers in ${city.name}`;
    deployedMsg = `Mitigated: Peaking grid reserves dispatched to stabilize ${city.name} substations.`;
  } else if (pm25 >= 48) {
    risk = 'High';
    initialColor = '#EF4444';
    scenario = 'disease';
    problem = `Critical PM2.5 & Respiratory ICU Alert (PM2.5: ${pm25.toFixed(1)} | AQI ${Math.round(aqi)})`;
    solution = `Ready Pulmonary Hospital Wards & Reroute Diesel Freight in ${city.name}`;
    deployedMsg = `Mitigated: Respiratory reserve beds readied & emission curbs active in ${city.name}.`;
  } else if (aqi >= 130) {
    risk = 'High';
    initialColor = '#EC4899';
    scenario = 'traffic';
    problem = `High Urban Smog & Corridor Congestion (US AQI ${Math.round(aqi)})`;
    solution = `Enforce Smart Signal Flow & Dust Suppression in ${city.name}`;
    deployedMsg = `Mitigated: Smart corridor rerouting & air-quality alerts active in ${city.name}.`;
  }
  // Medium Watch Triggers (Blue / Amber / Purple — distinct per hazard type)
  else if (rainMm >= 0.5 || (weatherCode >= 51 && weatherCode <= 62) || humidityPct >= 85) {
    risk = 'Medium';
    initialColor = '#3B82F6';
    scenario = 'flood';
    problem = `Active Wet Weather & Surface Runoff Watch (WMO ${weatherCode} | ${humidityPct.toFixed(0)}% RH)`;
    solution = `Pre-stage Water Pumps & Clear Arterial Drains in ${city.name}`;
    deployedMsg = `Stabilized: Drainage teams positioned and waterlogging sensors clear.`;
  } else if (windKmh >= 16.5) {
    risk = 'Medium';
    initialColor = '#8B5CF6';
    scenario = 'weather';
    problem = `Elevated Surface Winds & Feeder Watch (${windKmh.toFixed(0)} km/h)`;
    solution = `Monitor Coastal/Arterial Wind Loads & Grid Stability in ${city.name}`;
    deployedMsg = `Stabilized: Overhead grid inspection & transit monitoring active.`;
  } else if (aqi >= 106 || tempC >= 31.5 || humidityPct <= 48) {
    risk = 'Medium';
    initialColor = '#F59E0B';
    scenario = 'power';
    problem = `Moderate AQI & Cooling/Water Watch (AQI ${Math.round(aqi)} | ${tempC.toFixed(1)}°C)`;
    solution = `Balance Water Reserves & Substation Load in ${city.name}`;
    deployedMsg = `Stabilized: Utility feeder schedules and emission advisories balanced.`;
  }

  return {
    ...city,
    risk,
    initialColor,
    problem,
    telemetry,
    solution,
    deployedMsg,
    scenario,
    metrics: {
      tempC,
      humidityPct,
      rainMm,
      windKmh,
      aqi,
      pm25,
    },
    updatedAt,
    isLiveApi,
  };
}

let cachedCities: LiveCityStatus[] | null = null;
let cachedAt = 0;
const CACHE_MS = 45000;

export async function fetchLiveTamilNaduCities(forceRefresh = false): Promise<LiveCityStatus[]> {
  const now = Date.now();
  if (!forceRefresh && cachedCities && now - cachedAt < CACHE_MS) {
    return cachedCities;
  }

  const lats = TN_CITIES.map((c) => c.lat).join(',');
  const lons = TN_CITIES.map((c) => c.lon).join(',');

  const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lons}&current=temperature_2m,relative_humidity_2m,precipitation,rain,wind_speed_10m,weather_code&timezone=Asia%2FKolkata`;
  const aqiUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lats}&longitude=${lons}&current=us_aqi,pm2_5&timezone=Asia%2FKolkata`;

  const timeLabel = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

  try {
    const [wRes, aRes] = await Promise.all([
      fetch(weatherUrl),
      fetch(aqiUrl).catch(() => null),
    ]);

    if (!wRes.ok) {
      throw new Error(`Weather API HTTP ${wRes.status}`);
    }

    const wJson = await wRes.json();
    const wList = Array.isArray(wJson) ? wJson : [wJson];

    let aList: any[] = [];
    if (aRes && aRes.ok) {
      const aJson = await aRes.json();
      aList = Array.isArray(aJson) ? aJson : [aJson];
    }

    const result = TN_CITIES.map((city, idx) => {
      const wCur = wList[idx]?.current || {};
      const aCur = aList[idx]?.current || {};

      const tempC = Number(wCur.temperature_2m ?? 28.5);
      const humidityPct = Number(wCur.relative_humidity_2m ?? 72);
      const rainMm = Number(wCur.rain ?? wCur.precipitation ?? 0);
      const windKmh = Number(wCur.wind_speed_10m ?? 12);
      const weatherCode = Number(wCur.weather_code ?? 0);
      const aqi = Number(aCur.us_aqi ?? 65);
      const pm25 = Number(aCur.pm2_5 ?? 18);

      return classifyCitySituation(
        city,
        tempC,
        humidityPct,
        rainMm,
        windKmh,
        weatherCode,
        aqi,
        pm25,
        timeLabel,
        true
      );
    });

    cachedCities = result;
    cachedAt = now;
    return result;
  } catch (err) {
    const minutePhase = (new Date().getMinutes() % 60) / 60;
    return TN_CITIES.map((city, idx) => {
      const tempC = 26.5 + ((idx * 1.1) % 6) + Math.sin(minutePhase * Math.PI * 2) * 1.2;
      const humidityPct = 55 + ((idx * 5) % 28);
      const rainMm = idx === 8 ? 2.4 : 0.0;
      const windKmh = 10 + ((idx * 3) % 14);
      const aqi = 75 + ((idx * 13) % 70);
      const pm25 = aqi * 0.36;
      return classifyCitySituation(city, tempC, humidityPct, rainMm, windKmh, 1, aqi, pm25, timeLabel, false);
    });
  }
}
