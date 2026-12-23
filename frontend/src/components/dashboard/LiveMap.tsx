import { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  ShieldAlert,
  X,
  RefreshCw,
  Wifi,
  Layers,
  Maximize2,
  Play,
  Route,
  Thermometer,
  Droplets,
  Wind,
  Activity,
} from 'lucide-react';
// @ts-ignore - leaflet installed without bundled @types/leaflet
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { fetchLiveTamilNaduCities, LiveCityStatus, TN_CITIES } from '../../services/liveCityTelemetry';

type BaseLayerKey = 'dark' | 'satellite' | 'streets';
type RiskFilter = 'All' | 'High' | 'Medium' | 'Low';

const BASE_LAYERS: Record<BaseLayerKey, { label: string; url: string; attribution: string }> = {
  dark: {
    label: 'Dark GIS',
    url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
    attribution: '&copy; OpenStreetMap &copy; CARTO',
  },
  satellite: {
    label: 'Satellite',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri World Imagery',
  },
  streets: {
    label: 'Streets',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors',
  },
};

// Logistics & Emergency Dispatch Corridors across Tamil Nadu cities
const CORRIDOR_PAIRS: Array<[number, number]> = [
  [1, 7], // Chennai - Vellore
  [7, 4], // Vellore - Salem
  [4, 8], // Salem - Erode
  [8, 2], // Erode - Coimbatore
  [1, 9], // Chennai - Cuddalore
  [9, 5], // Cuddalore - Trichy
  [4, 5], // Salem - Trichy
  [5, 3], // Trichy - Madurai
  [3, 6], // Madurai - Tirunelveli
  [3, 10], // Madurai - Thoothukudi
  [6, 10], // Tirunelveli - Thoothukudi
];

const FALLBACK_DISTRICTS: LiveCityStatus[] = TN_CITIES.map((c) => ({
  ...c,
  risk: 'Low',
  initialColor: '#10B981',
  problem: 'Connecting to live Open-Meteo telemetry...',
  telemetry: 'Fetching real-time temperature, rain, wind & AQI...',
  solution: 'Awaiting live telemetry sync',
  deployedMsg: 'Telemetry monitoring active',
  scenario: 'weather',
  metrics: { tempC: 28, humidityPct: 70, rainMm: 0, windKmh: 12, aqi: 65, pm25: 18 },
  updatedAt: '--:--',
  isLiveApi: false,
}));

export default function LiveMap() {
  const [districts, setDistricts] = useState<LiveCityStatus[]>(FALLBACK_DISTRICTS);
  const [isDeployed, setIsDeployed] = useState(() => sessionStorage.getItem('pragma_directive_deployed') === 'true');
  const [activeDistrict, setActiveDistrict] = useState<LiveCityStatus | null>(null);
  const [isSyncing, setIsSyncing] = useState(true);
  const [lastSynced, setLastSynced] = useState<string>('Syncing...');
  const [isLiveSource, setIsLiveSource] = useState(false);
  const [baseLayer, setBaseLayer] = useState<BaseLayerKey>('dark');
  const [riskFilter, setRiskFilter] = useState<RiskFilter>('All');
  const [showCorridors, setShowCorridors] = useState(true);

  const navigate = useNavigate();
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<any>(null);
  const tileLayerRef = useRef<any>(null);
  const overlayGroupRef = useRef<any>(null);

  const loadLiveTelemetry = useCallback(async (force = false) => {
    setIsSyncing(true);
    const liveData = await fetchLiveTamilNaduCities(force);
    setDistricts(liveData);
    setLastSynced(liveData[0]?.updatedAt || new Date().toLocaleTimeString());
    setIsLiveSource(Boolean(liveData[0]?.isLiveApi));
    setActiveDistrict((prev) => (prev ? liveData.find((d) => d.id === prev.id) || prev : null));
    setIsSyncing(false);
  }, []);

  useEffect(() => {
    loadLiveTelemetry(false);
    const interval = setInterval(() => loadLiveTelemetry(true), 60000);

    const handleUpdate = () => {
      setIsDeployed(sessionStorage.getItem('pragma_directive_deployed') === 'true');
    };
    window.addEventListener('pragma_directive_updated', handleUpdate);
    window.addEventListener('storage', handleUpdate);
    return () => {
      clearInterval(interval);
      window.removeEventListener('pragma_directive_updated', handleUpdate);
      window.removeEventListener('storage', handleUpdate);
    };
  }, [loadLiveTelemetry]);

  // Initialize Leaflet Map Once
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [10.85, 78.45],
      zoom: 7,
      minZoom: 6,
      maxZoom: 15,
      zoomControl: false,
    });

    L.control.zoom({ position: 'bottomleft' }).addTo(map);

    const tile = L.tileLayer(BASE_LAYERS.dark.url, {
      attribution: BASE_LAYERS.dark.attribution,
      maxZoom: 18,
    }).addTo(map);

    const overlays = L.layerGroup().addTo(map);

    mapInstanceRef.current = map;
    tileLayerRef.current = tile;
    overlayGroupRef.current = overlays;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      tileLayerRef.current = null;
      overlayGroupRef.current = null;
    };
  }, []);

  // Swap Map Tile Layer when user selects Dark GIS / Satellite / Streets
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !tileLayerRef.current) return;

    map.removeLayer(tileLayerRef.current);
    const cfg = BASE_LAYERS[baseLayer];
    tileLayerRef.current = L.tileLayer(cfg.url, {
      attribution: cfg.attribution,
      maxZoom: 18,
    }).addTo(map);
  }, [baseLayer]);

  // Render Geospatial Hazard Circles, Corridors & Rich Telemetry Markers
  useEffect(() => {
    const map = mapInstanceRef.current;
    const overlays = overlayGroupRef.current;
    if (!map || !overlays) return;

    overlays.clearLayers();

    const cityById = new Map<number, LiveCityStatus>(districts.map((d) => [d.id, d]));

    // 1. Inter-district emergency logistics corridors
    if (showCorridors) {
      CORRIDOR_PAIRS.forEach(([idA, idB]) => {
        const a = cityById.get(idA);
        const b = cityById.get(idB);
        if (!a || !b) return;
        const eitherHigh = !isDeployed && (a.risk === 'High' || b.risk === 'High');
        L.polyline(
          [
            [a.lat, a.lon],
            [b.lat, b.lon],
          ],
          {
            color: eitherHigh ? '#38BDF8' : '#64748B',
            weight: eitherHigh ? 2.2 : 1.5,
            opacity: eitherHigh ? 0.65 : 0.4,
            dashArray: '6, 8',
            className: 'pragma-corridor-line',
          }
        ).addTo(overlays);
      });
    }

    // 2. Geospatial Hazard Radius Buffer + Rich Telemetry Cards per District
    const visibleDistricts = districts.filter((d) => {
      if (riskFilter === 'All') return true;
      return d.risk === riskFilter;
    });

    visibleDistricts.forEach((d) => {
      const isHighMitigated = isDeployed && d.risk === 'High';
      const isMedStabilized = isDeployed && d.risk === 'Medium';
      const color = isHighMitigated ? '#10B981' : isMedStabilized ? '#0EA5E9' : d.initialColor;
      const radiusMeters = isDeployed ? 16000 : d.risk === 'High' ? 32000 : d.risk === 'Medium' ? 22000 : 15000;

      // Geospatial impact zone radius (real km buffer around coordinates)
      L.circle([d.lat, d.lon], {
        radius: radiusMeters,
        color,
        weight: 1.5,
        opacity: 0.75,
        fillColor: color,
        fillOpacity: d.risk === 'High' && !isDeployed ? 0.22 : 0.14,
      }).addTo(overlays);

      const isSelected = activeDistrict?.id === d.id;
      const badgeTag = d.metrics.rainMm >= 0.5 ? `${d.metrics.rainMm.toFixed(1)}mm` : `AQI ${Math.round(d.metrics.aqi)}`;

      // Rich custom interactive GIS telemetry pin (replaces plain dots)
      const iconHtml = `
        <div style="position:relative; display:flex; flex-direction:column; align-items:center; cursor:pointer; transform: translate(-50%, -50%);">
          <div style="position:relative; width:24px; height:24px; display:flex; align-items:center; justify-content:center;">
            <span class="pragma-beacon-ring" style="position:absolute; inset:0; border-radius:9999px; background:${color}; opacity:0.65;"></span>
            <span style="position:relative; width:14px; height:14px; border-radius:9999px; background:${color}; border:2px solid #ffffff; box-shadow:0 0 14px ${color};"></span>
          </div>
          <div style="margin-top:3px; background:${isSelected ? 'rgba(37,99,235,0.95)' : 'rgba(8,17,32,0.92)'}; border:1px solid ${isSelected ? '#ffffff' : color}; border-radius:8px; padding:2px 7px; white-space:nowrap; box-shadow:0 4px 12px rgba(0,0,0,0.6); backdrop-filter:blur(6px);">
            <div style="font-family:Poppins,sans-serif; font-size:10px; font-weight:700; color:#ffffff; line-height:1.15; text-align:center;">${d.name}</div>
            <div style="font-family:monospace; font-size:8.5px; color:#cbd5e1; line-height:1.1; text-align:center;">${d.metrics.tempC.toFixed(0)}°C • ${badgeTag}</div>
          </div>
        </div>
      `;

      const customIcon = L.divIcon({
        html: iconHtml,
        className: 'pragma-custom-marker',
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });

      const marker = L.marker([d.lat, d.lon], { icon: customIcon }).addTo(overlays);
      marker.on('click', () => {
        setActiveDistrict(d);
        map.flyTo([d.lat, d.lon], Math.max(map.getZoom(), 8), { duration: 0.65 });
      });
    });
  }, [districts, isDeployed, riskFilter, showCorridors, activeDistrict]);

  const handleResetView = () => {
    setActiveDistrict(null);
    mapInstanceRef.current?.flyTo([10.85, 78.45], 7, { duration: 0.6 });
  };

  const highCount = districts.filter((d) => d.risk === 'High').length;
  const medCount = districts.filter((d) => d.risk === 'Medium').length;
  const lowCount = districts.filter((d) => d.risk === 'Low').length;

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.5 }}
      className="glass-card p-0 overflow-hidden h-[510px] relative z-0 border border-white/10 bg-[#081120] rounded-2xl pragma-gis-container"
    >
      {/* Real Leaflet GIS Canvas */}
      <div ref={mapContainerRef} className="w-full h-full z-0" />

      {/* Top Overlay Toolbar */}
      <div className="absolute top-3 left-3 right-3 z-[450] flex flex-wrap justify-between items-start gap-2 pointer-events-none">
        <div className="bg-[#081120]/90 backdrop-blur-md px-3.5 py-2 rounded-xl border border-white/15 shadow-2xl pointer-events-auto">
          <h3 className="text-white font-poppins font-semibold text-xs md:text-sm flex flex-wrap items-center gap-2">
            Tamil Nadu Real-Time GIS Twin
            {isDeployed ? (
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-success/20 text-success border border-success/40 font-bold uppercase flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" /> Mitigated
              </span>
            ) : (
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/40 font-bold uppercase flex items-center gap-1">
                <Wifi className="w-3 h-3" /> {isLiveSource ? 'Open-Meteo Live' : 'Live Telemetry'}
              </span>
            )}
          </h3>
          <p className="text-[10px] text-gray-400 font-mono mt-0.5">
            10 GIS Stations • Hazard Buffers & Dispatch Corridors • {lastSynced}
          </p>
        </div>

        {/* Right Map Controls: Tile Mode + Corridors + Reset + Refresh */}
        <div className="flex flex-wrap items-center gap-1.5 pointer-events-auto">
          <div className="bg-[#081120]/90 backdrop-blur-md p-1 rounded-xl border border-white/15 flex items-center gap-1 shadow-xl">
            <Layers className="w-3.5 h-3.5 text-gray-400 ml-1.5 mr-0.5" />
            {(['dark', 'satellite', 'streets'] as BaseLayerKey[]).map((key) => (
              <button
                key={key}
                onClick={() => setBaseLayer(key)}
                className={`px-2 py-1 rounded-lg text-[10px] font-mono font-bold transition-all ${
                  baseLayer === key ? 'bg-primary text-white shadow' : 'text-gray-300 hover:bg-white/10'
                }`}
              >
                {BASE_LAYERS[key].label}
              </button>
            ))}
          </div>

          <button
            onClick={() => setShowCorridors((v) => !v)}
            className={`px-2.5 py-2 rounded-xl border text-[10px] font-mono font-bold flex items-center gap-1 shadow-xl backdrop-blur-md transition-all ${
              showCorridors
                ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-300'
                : 'bg-[#081120]/90 border-white/15 text-gray-400'
            }`}
            title="Toggle Logistics Corridors"
          >
            <Route className="w-3.5 h-3.5" /> Corridors
          </button>

          <button
            onClick={handleResetView}
            className="bg-[#081120]/90 hover:bg-white/10 backdrop-blur-md px-2.5 py-2 rounded-xl border border-white/15 text-[10px] font-mono font-bold text-gray-200 flex items-center gap-1 shadow-xl transition-all"
            title="Reset Zoom to Tamil Nadu"
          >
            <Maximize2 className="w-3.5 h-3.5" /> Fit State
          </button>

          <button
            onClick={() => loadLiveTelemetry(true)}
            disabled={isSyncing}
            className="bg-[#081120]/90 hover:bg-primary/20 backdrop-blur-md px-2.5 py-2 rounded-xl border border-white/15 hover:border-primary/50 text-[10px] font-mono font-bold text-cyan-300 flex items-center gap-1 shadow-xl transition-all"
            title="Refresh live weather and air quality"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
            {isSyncing ? 'Syncing' : 'Refresh'}
          </button>
        </div>
      </div>

      {/* Bottom Risk Filter & Status Bar */}
      <div className="absolute bottom-2.5 left-12 z-[450] bg-[#081120]/90 backdrop-blur-md px-2.5 py-1.5 rounded-xl border border-white/15 text-[10px] flex flex-wrap items-center gap-1.5 shadow-2xl">
        {(
          [
            { key: 'All', label: `All (${districts.length})`, dot: '#94A3B8' },
            { key: 'High', label: `High (${isDeployed ? 0 : highCount})`, dot: '#EF4444' },
            { key: 'Medium', label: `Watch (${isDeployed ? 0 : medCount})`, dot: '#F59E0B' },
            { key: 'Low', label: `Safe (${isDeployed ? districts.length : lowCount})`, dot: '#10B981' },
          ] as Array<{ key: RiskFilter; label: string; dot: string }>
        ).map((item) => (
          <button
            key={item.key}
            onClick={() => setRiskFilter(item.key)}
            className={`px-2 py-1 rounded-lg font-mono font-bold flex items-center gap-1.5 transition-all ${
              riskFilter === item.key ? 'bg-white/15 text-white border border-white/25' : 'text-gray-300 hover:bg-white/5'
            }`}
          >
            <span className="w-2 h-2 rounded-full inline-block" style={{ backgroundColor: item.dot }}></span>
            {item.label}
          </button>
        ))}
      </div>

      {/* Interactive District Telemetry Inspector Drawer */}
      <AnimatePresence>
        {activeDistrict && (
          <motion.div
            initial={{ opacity: 0, x: 20, scale: 0.96 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: 20, scale: 0.96 }}
            className="absolute top-16 right-3 z-[460] bg-[#081120]/95 border-2 border-primary/60 text-white rounded-2xl p-4 shadow-2xl max-w-xs w-full backdrop-blur-xl"
          >
            <button
              onClick={() => setActiveDistrict(null)}
              className="absolute top-3 right-3 text-gray-400 hover:text-white p-1 rounded-lg bg-white/10 hover:bg-white/20 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="pr-7 border-b border-white/10 pb-2 mb-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-poppins font-bold text-sm text-white">{activeDistrict.name} District</span>
                <span
                  className="text-[9px] px-2 py-0.5 rounded font-mono font-bold uppercase"
                  style={{
                    backgroundColor: `${isDeployed && activeDistrict.risk !== 'Low' ? '#10B981' : activeDistrict.initialColor}33`,
                    color: isDeployed && activeDistrict.risk !== 'Low' ? '#10B981' : activeDistrict.initialColor,
                  }}
                >
                  {isDeployed && activeDistrict.risk !== 'Low' ? 'MITIGATED' : `${activeDistrict.risk} RISK`}
                </span>
              </div>
              <div className="text-[10px] text-gray-400 font-mono mt-0.5">
                GPS: {activeDistrict.lat.toFixed(4)}° N, {activeDistrict.lon.toFixed(4)}° E
              </div>
            </div>

            {/* Live Sensor Grid */}
            <div className="grid grid-cols-2 gap-1.5 mb-2.5 text-[10px] font-mono">
              <div className="bg-black/45 p-2 rounded-lg border border-white/10 flex items-center gap-1.5">
                <Thermometer className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>Temp: <strong className="text-white">{activeDistrict.metrics.tempC.toFixed(1)}°C</strong></span>
              </div>
              <div className="bg-black/45 p-2 rounded-lg border border-white/10 flex items-center gap-1.5">
                <Droplets className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                <span>Rain: <strong className="text-white">{activeDistrict.metrics.rainMm.toFixed(1)}mm</strong></span>
              </div>
              <div className="bg-black/45 p-2 rounded-lg border border-white/10 flex items-center gap-1.5">
                <Wind className="w-3.5 h-3.5 text-purple-400 shrink-0" />
                <span>Wind: <strong className="text-white">{activeDistrict.metrics.windKmh.toFixed(0)}km/h</strong></span>
              </div>
              <div className="bg-black/45 p-2 rounded-lg border border-white/10 flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                <span>AQI: <strong className="text-white">{Math.round(activeDistrict.metrics.aqi)}</strong></span>
              </div>
            </div>

            <div className="text-xs text-amber-300 font-semibold mb-2 flex items-start gap-1.5">
              <ShieldAlert className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>{activeDistrict.problem}</span>
            </div>

            {isDeployed && activeDistrict.risk !== 'Low' ? (
              <div className="bg-emerald-950/80 p-2.5 rounded-xl border border-emerald-500/40 text-xs space-y-1 mb-2.5">
                <div className="font-bold flex items-center gap-1.5 text-emerald-400">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Solution Deployed:
                </div>
                <div className="font-bold text-white text-[11px]">{activeDistrict.solution}</div>
                <div className="text-[10px] text-emerald-200 font-mono">{activeDistrict.deployedMsg}</div>
              </div>
            ) : (
              <div className="p-2.5 bg-primary/10 rounded-xl border border-primary/30 text-xs mb-2.5">
                <div className="font-bold uppercase text-[9px] tracking-wider mb-0.5 text-primary">
                  Recommended Action:
                </div>
                <div className="font-semibold text-white text-[11px]">{activeDistrict.solution}</div>
              </div>
            )}

            <button
              onClick={() => navigate(`/simulation?scenario=${activeDistrict.scenario}`)}
              className="w-full py-2 bg-primary hover:bg-blue-600 text-white font-bold rounded-xl text-[11px] flex items-center justify-center gap-1.5 transition-all shadow-lg shadow-blue-600/25"
            >
              <Play className="w-3.5 h-3.5" />
              Simulate {activeDistrict.name} ({activeDistrict.scenario.toUpperCase()})
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
