// @ts-nocheck
import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AlertTriangle, Info, Droplets, Zap, Activity, ArrowRight, ShieldCheck, X, Play, RefreshCw } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useToast } from '../../contexts/ToastContext';
import { fetchLiveTamilNaduCities, LiveCityStatus } from '../../services/liveCityTelemetry';

function buildAlertsFromLiveCities(cities: LiveCityStatus[]) {
  const rankWeight = { High: 3, Medium: 2, Low: 1 };
  const sorted = [...cities].sort((a, b) => {
    if (rankWeight[b.risk] !== rankWeight[a.risk]) {
      return rankWeight[b.risk] - rankWeight[a.risk];
    }
    return b.metrics.rainMm * 10 + b.metrics.aqi * 0.2 + b.metrics.tempC - (a.metrics.rainMm * 10 + a.metrics.aqi * 0.2 + a.metrics.tempC);
  });

  return sorted.slice(0, 5).map((city, idx) => {
    const type = city.risk === 'High' ? 'critical' : city.risk === 'Medium' ? 'warning' : 'info';
    const icon =
      city.scenario === 'flood'
        ? Droplets
        : city.scenario === 'power'
        ? Zap
        : city.risk === 'Low'
        ? Info
        : AlertTriangle;

    const probability =
      city.risk === 'High'
        ? Math.min(98, Math.round(78 + city.metrics.rainMm * 0.6 + city.metrics.aqi * 0.08))
        : city.risk === 'Medium'
        ? Math.min(82, Math.round(52 + city.metrics.windKmh * 0.5 + city.metrics.aqi * 0.12))
        : Math.max(18, Math.round(22 + city.metrics.aqi * 0.15));

    return {
      id: city.id,
      scenario: city.scenario,
      minsAgo: idx * 2,
      type,
      icon,
      title: `${city.name}: ${city.problem}`,
      desc: `Live sensors in ${city.name} report ${city.metrics.tempC.toFixed(1)}°C ambient temperature, ${city.metrics.humidityPct.toFixed(0)}% humidity, ${city.metrics.rainMm.toFixed(1)} mm/h rainfall, ${city.metrics.windKmh.toFixed(0)} km/h wind, and US AQI ${Math.round(city.metrics.aqi)}.`,
      probability,
      telemetry: city.telemetry,
      action: city.solution,
    };
  });
}

export default function LiveAlerts() {
  const [liveAlerts, setLiveAlerts] = useState<any[]>([]);
  const [selectedAlert, setSelectedAlert] = useState<any | null>(null);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [isRefreshing, setIsRefreshing] = useState(true);

  const navigate = useNavigate();
  const { addToast } = useToast();

  const loadAlerts = useCallback(async (force = false) => {
    setIsRefreshing(true);
    const cities = await fetchLiveTamilNaduCities(force);
    setLiveAlerts(buildAlertsFromLiveCities(cities));
    setCurrentTime(new Date());
    setIsRefreshing(false);
  }, []);

  useEffect(() => {
    loadAlerts(false);
    const timer = setInterval(() => loadAlerts(true), 60000);
    return () => clearInterval(timer);
  }, [loadAlerts]);

  const formatTimeAgo = (mins: number) => {
    const d = new Date(currentTime.getTime() - mins * 60000);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const handleAlertClick = (alert: any) => {
    setSelectedAlert(alert);
  };

  const handleNavigateToSimulation = (scenario: string) => {
    setSelectedAlert(null);
    const targetScenario = scenario || 'flood';
    navigate(`/simulation?scenario=${targetScenario}`);
    addToast(`Navigating to Predictive Simulation for '${targetScenario}'...`, 'info');
  };

  const handleExecuteAction = (alert: any) => {
    addToast(`AI Action Executed: ${alert.action}`, 'success');
    setSelectedAlert(null);
  };

  return (
    <>
      <motion.div
        initial={{ opacity: 0, x: 20 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.6 }}
        className="glass-card h-[510px] flex flex-col relative"
      >
        <div className="flex justify-between items-center mb-4">
          <div>
            <h3 className="text-white font-poppins font-medium flex items-center gap-2">
              Live AI Telemetry Alerts
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
            </h3>
            <p className="text-[10px] text-gray-400 uppercase tracking-wider">
              Live current conditions from Open-Meteo • Click to inspect
            </p>
          </div>
          <button
            onClick={() => loadAlerts(true)}
            disabled={isRefreshing}
            className="flex items-center gap-1.5 text-[10px] font-mono text-emerald-400 bg-emerald-950/60 hover:bg-emerald-900/60 border border-emerald-500/30 px-2.5 py-1 rounded transition-colors"
            title="Refresh live alerts"
          >
            <RefreshCw className={`w-3 h-3 ${isRefreshing ? 'animate-spin' : ''}`} />
            {isRefreshing ? 'SYNCING...' : 'LIVE STREAM'}
          </button>
        </div>

        <div className="flex-1 overflow-y-auto custom-scrollbar pr-2 space-y-3">
          {liveAlerts.map((alert, i) => {
            const isCritical = alert.type === 'critical';
            const Icon = alert.icon || Activity;

            return (
              <motion.div
                key={alert.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.08 }}
                onClick={() => handleAlertClick(alert)}
                className={`p-3 rounded-xl border ${
                  isCritical
                    ? 'border-danger/40 bg-danger/10 hover:border-danger/80'
                    : alert.type === 'warning'
                    ? 'border-amber-500/30 bg-amber-950/20 hover:border-amber-500/70'
                    : 'border-white/10 bg-white/5 hover:border-blue-500/50'
                } flex gap-3 group hover:bg-black/60 transition-all cursor-pointer shadow-lg hover:scale-[1.01]`}
              >
                <div
                  className={`mt-1 flex-shrink-0 ${
                    isCritical ? 'text-danger animate-pulse' : alert.type === 'warning' ? 'text-warning' : 'text-secondary'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <div className="flex-1">
                  <div className="flex justify-between items-start mb-1 gap-2">
                    <h4
                      className={`text-xs font-bold ${
                        isCritical
                          ? 'text-red-300 group-hover:text-red-200'
                          : alert.type === 'warning'
                          ? 'text-amber-200 group-hover:text-amber-100'
                          : 'text-white'
                      }`}
                    >
                      {alert.title}
                    </h4>
                    <span className="text-[9px] text-gray-400 font-mono shrink-0 bg-black/40 px-1.5 py-0.5 rounded border border-white/5">
                      {formatTimeAgo(alert.minsAgo)}
                    </span>
                  </div>
                  <p className="text-[11px] text-gray-300 leading-snug mb-2">{alert.desc}</p>

                  <div className="flex items-center justify-between pt-1 border-t border-white/5">
                    <span className="text-[9px] font-mono text-gray-400 flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-blue-400"></span> Risk Score:{' '}
                      <strong className="text-white">{alert.probability}%</strong>
                    </span>
                    <span className="text-[10px] font-mono font-bold text-primary flex items-center gap-1 opacity-80 group-hover:opacity-100 transition-opacity">
                      Inspect Alert <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
                    </span>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      </motion.div>

      {/* INTERACTIVE ALERT DEEP INSPECTION MODAL */}
      <AnimatePresence>
        {selectedAlert && (
          <div className="fixed inset-0 z-[999] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="bg-[#0b1324] border border-white/20 rounded-2xl p-6 max-w-lg w-full shadow-2xl relative overflow-hidden"
            >
              <button
                onClick={() => setSelectedAlert(null)}
                className="absolute top-4 right-4 text-gray-400 hover:text-white p-1 rounded-lg hover:bg-white/10 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="flex items-center gap-3 mb-4">
                <div
                  className={`p-2.5 rounded-xl ${
                    selectedAlert.type === 'critical' ? 'bg-danger/20 text-danger' : 'bg-warning/20 text-warning'
                  }`}
                >
                  <AlertTriangle className="w-6 h-6 animate-pulse" />
                </div>
                <div>
                  <span
                    className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded uppercase border ${
                      selectedAlert.type === 'critical'
                        ? 'bg-danger/20 text-danger border-danger/40'
                        : 'bg-warning/20 text-warning border-warning/40'
                    }`}
                  >
                    {selectedAlert.type} STATUS DETECTED
                  </span>
                  <h3 className="text-lg font-bold text-white mt-1">{selectedAlert.title}</h3>
                </div>
              </div>

              <div className="space-y-4 mb-6 text-xs">
                <div className="p-3 bg-black/40 rounded-xl border border-white/10">
                  <div className="text-[10px] text-gray-400 uppercase tracking-wider mb-1 font-mono">
                    Live Telemetry Ingested
                  </div>
                  <div className="text-white font-mono font-bold text-xs">{selectedAlert.telemetry}</div>
                </div>

                <div className="p-3 bg-black/40 rounded-xl border border-white/10">
                  <div className="text-[10px] text-gray-400 uppercase tracking-wider mb-1 font-mono">
                    Current City Condition
                  </div>
                  <p className="text-gray-300 leading-relaxed text-xs">{selectedAlert.desc}</p>
                </div>

                <div className="p-3 bg-emerald-950/30 rounded-xl border border-emerald-500/30">
                  <div className="text-[10px] text-emerald-400 font-bold uppercase tracking-wider mb-1 font-mono flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" /> Prescriptive AI Action Plan
                  </div>
                  <p className="text-emerald-200 text-xs leading-relaxed">{selectedAlert.action}</p>
                </div>
              </div>

              <div className="flex flex-wrap gap-3 justify-end pt-2 border-t border-white/10">
                <button
                  onClick={() => handleExecuteAction(selectedAlert)}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-xs flex items-center gap-2 transition-all shadow-lg shadow-emerald-600/30"
                >
                  <ShieldCheck className="w-4 h-4" />
                  Execute AI Mitigation
                </button>

                <button
                  onClick={() => handleNavigateToSimulation(selectedAlert.scenario)}
                  className="px-4 py-2 bg-primary hover:bg-blue-600 text-white font-bold rounded-xl text-xs flex items-center gap-2 transition-all shadow-lg shadow-blue-600/30"
                >
                  <Play className="w-4 h-4" />
                  Run Predictive Simulation
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
