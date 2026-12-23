import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle2, ShieldAlert, Navigation, Activity, X, RefreshCw, Wifi } from 'lucide-react';
import { fetchLiveTamilNaduCities, LiveCityStatus, TN_CITIES } from '../../services/liveCityTelemetry';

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
  const [hoveredDistrict, setHoveredDistrict] = useState<LiveCityStatus | null>(null);
  const [activeDistrict, setActiveDistrict] = useState<LiveCityStatus | null>(null);
  const [isSyncing, setIsSyncing] = useState(true);
  const [lastSynced, setLastSynced] = useState<string>('Syncing...');
  const [isLiveSource, setIsLiveSource] = useState(false);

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

  const handleSelectDistrict = (d: LiveCityStatus) => {
    setActiveDistrict(d);
    setHoveredDistrict(d);
  };

  const highCount = districts.filter((d) => d.risk === 'High').length;
  const medCount = districts.filter((d) => d.risk === 'Medium').length;
  const lowCount = districts.filter((d) => d.risk === 'Low').length;
  const selected = activeDistrict || hoveredDistrict;

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.6 }}
      className="glass-card p-0 overflow-hidden h-[450px] relative z-0 border border-white/10 bg-[#081120] rounded-2xl flex flex-col justify-between"
    >
      {/* Top Header Banner */}
      <div className="absolute top-3 left-3 right-3 z-20 flex flex-wrap justify-between items-start gap-2 pointer-events-none">
        <div className="bg-black/85 backdrop-blur-md px-3.5 py-2.5 rounded-xl border border-white/10 shadow-2xl pointer-events-auto">
          <h3 className="text-white font-poppins font-semibold text-xs md:text-sm flex flex-wrap items-center gap-2">
            Interactive GIS Risk Map - Tamil Nadu
            {isDeployed ? (
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-success/20 text-success border border-success/40 font-bold uppercase flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" /> Mitigated (Green)
              </span>
            ) : (
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/40 font-bold uppercase flex items-center gap-1">
                <Wifi className="w-3 h-3" /> {isLiveSource ? 'Live Open-Meteo Feed' : 'Live Sync Active'}
              </span>
            )}
          </h3>
          <p className="text-[10px] text-gray-400 font-mono mt-0.5">
            Real-time Weather, Rain, Wind & AQI across 10 districts • Synced {lastSynced}
          </p>
        </div>

        <button
          onClick={() => loadLiveTelemetry(true)}
          disabled={isSyncing}
          className="pointer-events-auto bg-black/85 hover:bg-primary/20 backdrop-blur-md px-3 py-2 rounded-xl border border-white/15 hover:border-primary/50 text-[10px] font-mono font-bold text-cyan-300 flex items-center gap-1.5 shadow-xl transition-all"
          title="Fetch latest live city conditions"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
          {isSyncing ? 'Updating...' : 'Refresh Live'}
        </button>
      </div>

      {/* Legend overlay bottom left */}
      <div className="absolute bottom-2.5 left-3 z-20 bg-black/85 backdrop-blur-md px-3 py-1.5 rounded-xl border border-white/10 text-[10px] text-gray-300 flex flex-wrap items-center gap-3 max-w-[94%]">
        <span className="font-bold text-white uppercase text-[9px] flex items-center gap-1">
          <Navigation className="w-3 h-3 text-primary" /> Live Status (10 Districts):
        </span>
        <div className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-full bg-[#EF4444] inline-block"></span>
          High Risk ({isDeployed ? 0 : highCount})
        </div>
        <div className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-full bg-[#F59E0B] inline-block"></span>
          Medium Watch ({isDeployed ? 0 : medCount})
        </div>
        <div className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-full bg-[#10B981] inline-block"></span>
          Safe / Mitigated ({isDeployed ? districts.length : lowCount})
        </div>
      </div>

      {/* Interactive Map Visual Stage */}
      <div className="w-full h-full relative overflow-hidden bg-gradient-to-br from-[#081120] via-[#0D182E] to-[#081120]">
        <div
          className="absolute inset-0 opacity-20 pointer-events-none"
          style={{
            backgroundImage: `radial-gradient(circle at 1px 1px, rgba(255,255,255,0.15) 1px, transparent 0)`,
            backgroundSize: '24px 24px',
          }}
        />

        {/* Tamil Nadu Stylized SVG State Boundary Graphic */}
        <svg className="w-full h-full absolute inset-0 pointer-events-none" viewBox="0 0 100 100" preserveAspectRatio="none">
          <defs>
            <linearGradient id="tnGradient" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#1E293B" stopOpacity="0.4" />
              <stop offset="100%" stopColor="#0F172A" stopOpacity="0.8" />
            </linearGradient>
          </defs>

          <polygon
            points="84,17 91,25 84,45 73,70 64,86 40,88 30,79 16,62 15,48 36,31 58,20"
            fill="url(#tnGradient)"
            stroke="rgba(59, 130, 246, 0.35)"
            strokeWidth="0.8"
            strokeDasharray="2,2"
          />

          <line x1="79" y1="23" x2="60" y2="25" stroke="rgba(59, 130, 246, 0.3)" strokeWidth="0.55" />
          <line x1="79" y1="23" x2="75" y2="43" stroke="rgba(59, 130, 246, 0.3)" strokeWidth="0.55" />
          <line x1="60" y1="25" x2="49" y2="38" stroke="rgba(59, 130, 246, 0.3)" strokeWidth="0.55" />
          <line x1="49" y1="38" x2="35" y2="47" stroke="rgba(59, 130, 246, 0.3)" strokeWidth="0.55" />
          <line x1="35" y1="47" x2="23" y2="58" stroke="rgba(59, 130, 246, 0.3)" strokeWidth="0.55" />
          <line x1="49" y1="38" x2="59" y2="54" stroke="rgba(59, 130, 246, 0.3)" strokeWidth="0.55" />
          <line x1="75" y1="43" x2="59" y2="54" stroke="rgba(59, 130, 246, 0.3)" strokeWidth="0.55" />
          <line x1="59" y1="54" x2="49" y2="66" stroke="rgba(59, 130, 246, 0.3)" strokeWidth="0.55" />
          <line x1="49" y1="66" x2="38" y2="76" stroke="rgba(59, 130, 246, 0.3)" strokeWidth="0.55" />
          <line x1="49" y1="66" x2="61" y2="75" stroke="rgba(59, 130, 246, 0.3)" strokeWidth="0.55" />
          <line x1="38" y1="76" x2="61" y2="75" stroke="rgba(59, 130, 246, 0.25)" strokeWidth="0.5" />
        </svg>

        {/* District Radar Nodes */}
        {districts.map((d) => {
          const isHighMitigated = isDeployed && d.risk === 'High';
          const isMediumStabilized = isDeployed && d.risk === 'Medium';

          const markerColor = isHighMitigated
            ? '#10B981'
            : isMediumStabilized
            ? '#0EA5E9'
            : d.initialColor;

          const isSelected = activeDistrict?.id === d.id || hoveredDistrict?.id === d.id;

          return (
            <div
              key={d.id}
              style={{ left: `${d.x}%`, top: `${d.y}%` }}
              className="absolute -translate-x-1/2 -translate-y-1/2 z-30 cursor-pointer p-3 group touch-manipulation"
              onClick={() => handleSelectDistrict(d)}
              onTouchStart={() => handleSelectDistrict(d)}
              onMouseEnter={() => setHoveredDistrict(d)}
              onMouseLeave={() => setHoveredDistrict(null)}
            >
              <motion.div
                animate={{ scale: [1, 2.3, 1], opacity: [0.85, 0, 0.85] }}
                transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
                className="absolute inset-2 rounded-full pointer-events-none"
                style={{ backgroundColor: markerColor }}
              />

              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center border-2 border-white shadow-xl transition-all duration-300 ${
                  isSelected ? 'scale-125 ring-4 ring-white/50' : 'group-hover:scale-110'
                }`}
                style={{ backgroundColor: markerColor, boxShadow: `0 0 20px ${markerColor}` }}
              >
                <Activity className="w-4 h-4 text-black font-extrabold" />
              </div>

              <div
                className={`absolute top-10 left-1/2 -translate-x-1/2 whitespace-nowrap px-2.5 py-0.5 rounded-lg border text-[11px] font-mono font-bold text-white shadow-xl transition-all ${
                  isSelected ? 'bg-primary border-white scale-110' : 'bg-black/90 border-white/20'
                }`}
              >
                {d.name}
              </div>
            </div>
          );
        })}

        {/* Interactive Selected / Hover Telemetry Card Overlay */}
        <AnimatePresence>
          {selected && (
            <motion.div
              initial={{ opacity: 0, y: 15, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 15, scale: 0.95 }}
              className="absolute top-16 right-3 md:right-4 z-40 bg-[#0F172A]/95 border-2 border-primary/60 text-white rounded-2xl p-4 shadow-2xl max-w-xs w-full backdrop-blur-xl"
            >
              <button
                onClick={() => {
                  setActiveDistrict(null);
                  setHoveredDistrict(null);
                }}
                className="absolute top-3 right-3 text-gray-400 hover:text-white p-1 rounded-lg bg-white/10 hover:bg-white/20 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="font-bold text-sm mb-1.5 flex items-center justify-between gap-2 border-b border-white/10 pb-1.5 pr-6">
                <span className="text-white font-poppins">{selected.name} District</span>
                <span
                  className="text-[9px] px-2 py-0.5 rounded font-mono font-bold uppercase"
                  style={{
                    backgroundColor: `${isDeployed && selected.risk !== 'Low' ? '#10B981' : selected.initialColor}33`,
                    color: isDeployed && selected.risk !== 'Low' ? '#10B981' : selected.initialColor,
                  }}
                >
                  {isDeployed && selected.risk === 'High'
                    ? 'MITIGATED (GREEN)'
                    : isDeployed && selected.risk === 'Medium'
                    ? 'STABILIZED'
                    : `${selected.risk} RISK`}
                </span>
              </div>

              <div className="text-xs text-amber-300 font-semibold mb-1.5 flex items-start gap-1.5">
                <ShieldAlert className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>Live Situation: {selected.problem}</span>
              </div>
              <div className="text-[11px] text-gray-300 font-mono mb-2.5 bg-black/40 p-2 rounded-lg border border-white/10">
                {selected.telemetry}
              </div>

              {isDeployed && selected.risk !== 'Low' ? (
                <div className="bg-emerald-950/80 p-2.5 rounded-xl border border-emerald-500/40 text-xs space-y-1">
                  <div className="font-bold flex items-center gap-1.5 text-emerald-400">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Solution Deployed:
                  </div>
                  <div className="font-bold text-white text-[11px]">{selected.solution}</div>
                  <div className="text-[10px] text-emerald-200 font-mono">{selected.deployedMsg}</div>
                </div>
              ) : (
                <div className="p-2 bg-primary/10 rounded-xl border border-primary/30 text-xs text-primary">
                  <div className="font-bold uppercase text-[9px] tracking-wider mb-0.5 text-primary">
                    Recommended Action:
                  </div>
                  <div className="font-semibold text-white text-[11px]">{selected.solution}</div>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}
