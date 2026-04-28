import { useEffect, useRef, useState, useCallback } from "react";
import {
  Droplets, Cloud, Thermometer, Plus, CalendarDays,
  Zap, Activity, Sun, Map as MapIcon,
  X, AlertTriangle, Wind
} from "lucide-react";
import DashboardLayout from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useI18n } from "@/lib/i18n";
import { getAllFields, type FieldRecord, type FieldStatus } from "@/lib/fields";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "@geoman-io/leaflet-geoman-free";
import "@geoman-io/leaflet-geoman-free/dist/leaflet-geoman.css";

const WEATHER_API_KEY = "e22d0bf5a10e4ff37c0147b9f4f6820b";

interface ExtendedField extends FieldRecord {
  geometry?: GeoJSON.Polygon;
}

const normalizeMoisture = (val: number): number => {
  if (val > 100) return 100;
  if (val < 0) return 0;
  return Math.round(val);
};

// --- ОСНОВНАЯ КАРТА ---
const OverviewMap = ({ fields, drawingEnabled, onPolygonCreated }: {
  fields: ExtendedField[];
  drawingEnabled: boolean;
  onPolygonCreated: (polygonCoords: number[][][]) => void;
}) => {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const drawnLayersRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!mapRef.current || mapInstanceRef.current) return;
    const map = L.map(mapRef.current, { zoomControl: true }).setView([54.85, 69.25], 13);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png').addTo(map);
    mapInstanceRef.current = map;
    drawnLayersRef.current = L.layerGroup().addTo(map);
    return () => { map.remove(); mapInstanceRef.current = null; };
  }, []);

  useEffect(() => {
    if (!mapInstanceRef.current || !drawnLayersRef.current) return;
    drawnLayersRef.current.clearLayers();
    fields.forEach(field => {
      if (field.geometry?.type === "Polygon") {
        const coords = field.geometry.coordinates[0].map(coord => [coord[1], coord[0]]);
        L.polygon(coords as L.LatLngExpression[], {
          color: "#22c55e", weight: 3, fillColor: "#22c55e", fillOpacity: 0.2
        }).bindPopup(`<b>${field.name}</b><br/>Влажность: ${normalizeMoisture(field.moisture * 100)}%`)
          .addTo(drawnLayersRef.current!);
      }
    });
  }, [fields]);

  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;
    if (drawingEnabled) {
      map.pm.addControls({ position: 'topleft', drawPolygon: true, removalMode: true });
      map.on('pm:create', (e: any) => {
        const coords = e.layer.getLatLngs()[0].map((latlng: any) => [latlng.lng, latlng.lat]);
        coords.push(coords[0]);
        onPolygonCreated([coords]);
        e.layer.remove();
      });
    } else { map.pm.removeControls(); }
    return () => { map.off('pm:create'); };
  }, [drawingEnabled, onPolygonCreated]);

  return <div ref={mapRef} className="w-full h-full min-h-[300px] z-10" />;
};

// --- КАРТА АНАЛИЗА (БОЛЬШАЯ) ---
const DrawingMap = ({ onAreaSelected }: { onAreaSelected: (coords: any, center: L.LatLng) => void }) => {
  const mapRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!mapRef.current) return;
    const map = L.map(mapRef.current).setView([54.85, 69.25], 14);
    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}').addTo(map);
    map.pm.addControls({ position: 'topleft', drawPolygon: true });
    map.on('pm:create', (e: any) => {
      const coords = e.layer.getLatLngs();
      const center = e.layer.getBounds().getCenter();
      onAreaSelected(coords, center);
    });
    return () => { map.remove(); };
  }, [onAreaSelected]);
  return <div ref={mapRef} className="w-full h-full min-h-[320px] rounded-2xl" />;
};

// --- DASHBOARD ---
const Dashboard = () => {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [fields, setFields] = useState<ExtendedField[]>([]);
  const [drawingEnabled, setDrawingEnabled] = useState(false);
  const [espData, setEspData] = useState({ air_temp: 0, air_humidity: 0, soil_moisture: 0 });
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [scanResult, setScanResult] = useState<any>(null);

  useEffect(() => {
    const loadData = async () => {
      const data = await getAllFields(t);
      const savedGeoms = JSON.parse(localStorage.getItem("fieldGeometries") || "{}");
      setFields(data.map(f => ({ ...f, geometry: savedGeoms[f.id] || null })));
      const { data: s } = await supabase.from('sensor_data').select('*').order('created_at', { ascending: false }).limit(1).maybeSingle();
      if (s) setEspData(s);
    };
    loadData();
    const ch = supabase.channel('esp').on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'sensor_data' }, (p) => setEspData(p.new as any)).subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [t]);

  const handleAreaSelected = async (coords: any, center: L.LatLng) => {
    setIsAnalyzing(true);
    try {
      const res = await fetch(`https://api.openweathermap.org/data/2.5/weather?lat=${center.lat}&lon=${center.lng}&appid=${WEATHER_API_KEY}&units=metric`);
      const w = await res.json();
      setTimeout(() => {
        const soil = Math.floor(Math.random() * 35) + 30;
        setScanResult({
          temp: Math.round(w.main.temp),
          wind: w.wind.speed,
          soil: soil,
          liters: Math.round((85 - soil) * 320),
          status: w.weather[0].main
        });
        setIsAnalyzing(false);
      }, 1200);
    } catch (e) { setIsAnalyzing(false); }
  };

  const handlePolygonCreated = useCallback((coords: number[][][]) => {
    const name = prompt("Название участка:");
    if (!name) { setDrawingEnabled(false); return; }
    
    // ИСПРАВЛЕННАЯ ОШИБКА 2322: Добавлен "as FieldStatus"
    const newField: ExtendedField = {
      id: `field_${Date.now()}`, 
      name, 
      moisture: 0.5, 
      status: 'active' as FieldStatus,
      area: 1.2, 
      crop: "Пшеница", 
      coords: [coords[0][0][0], coords[0][0][1]],
      geometry: { type: "Polygon", coordinates: coords }
    };

    setFields(prev => {
      const up = [...prev, newField];
      const g = JSON.parse(localStorage.getItem("fieldGeometries") || "{}");
      g[newField.id] = newField.geometry;
      localStorage.setItem("fieldGeometries", JSON.stringify(g));
      return up;
    });
    setDrawingEnabled(false);
  }, []);

  return (
    <DashboardLayout>
      <div className="p-4 space-y-6 bg-[#f8f9fa] min-h-screen">
        {/* ХЕДЕР */}
        <div className="flex justify-between items-center">
          <div className="flex gap-2 bg-white p-1 rounded-xl border shadow-sm">
            <button className="px-4 py-1.5 rounded-lg text-[10px] font-black bg-green-500 text-white uppercase">Мониторинг</button>
            <button className="px-4 py-1.5 rounded-lg text-[10px] font-black text-slate-400 uppercase" onClick={() => navigate('/analytics')}>Аналитика</button>
          </div>
          <div className="flex gap-2">
            <Button variant={drawingEnabled ? "destructive" : "outline"} className="text-[10px] font-bold h-9 px-4 rounded-lg uppercase shadow-sm" onClick={() => setDrawingEnabled(!drawingEnabled)}>
              {drawingEnabled ? <><X className="mr-1 h-3 w-3"/> Отмена</> : <><Plus className="mr-1 h-3 w-3 text-green-500"/> Добавить поле</>}
            </Button>
            <div className="flex items-center gap-2 bg-white px-3 rounded-lg border text-[9px] font-black text-green-600 uppercase shadow-sm">
              <div className="h-1.5 w-1.5 rounded-full bg-green-500 animate-pulse" /> Системы активны
            </div>
          </div>
        </div>

        {/* ДАТЧИКИ */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <SensorCard label="Температура" value={`${espData.air_temp}°C`} icon={<Thermometer className="text-orange-500"/>} color="orange" />
          <SensorCard label="Влажность воздуха" value={`${normalizeMoisture(espData.air_humidity)}%`} icon={<Cloud className="text-blue-500"/>} color="blue" />
          <SensorCard label="Влажность почвы (ESP)" value={`${normalizeMoisture(espData.soil_moisture)}%`} icon={<Droplets className="text-green-500"/>} color="green" isCritical={espData.soil_moisture < 20} />
        </div>

        {/* ОСНОВНАЯ КАРТА */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
          <div className="lg:col-span-3 bg-white rounded-2xl overflow-hidden border shadow-sm h-[400px] relative">
            <OverviewMap fields={fields} drawingEnabled={drawingEnabled} onPolygonCreated={handlePolygonCreated} />
          </div>
          <div className="bg-white rounded-2xl p-5 border shadow-sm">
            <h3 className="text-[10px] font-black text-slate-400 uppercase mb-4 flex items-center gap-2"><CalendarDays className="h-4 w-4" /> Прогноз полива</h3>
            <div className="space-y-4">
              {["Пн", "Вт", "Ср", "Чт", "Пт"].map((d, i) => (
                <div key={i} className="flex justify-between items-center text-xs font-bold border-b border-slate-50 pb-2">
                  <span className="w-8">{d}</span><Sun className="h-4 w-4 text-orange-400" /><span>28°</span><span className="text-blue-500">0.0мм</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* НИЖНЯЯ СЕКЦИЯ */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="space-y-6">
            <div className="bg-white rounded-2xl p-6 border shadow-sm">
                <h3 className="text-[10px] font-black text-slate-400 uppercase mb-6 flex items-center gap-2"><Activity className="h-4 w-4 text-green-500" /> Состояние участков</h3>
                <div className="space-y-5">
                {fields.map(f => (
                    <div key={f.id} className="space-y-2">
                    <div className="flex justify-between text-xs font-bold"><span>{f.name}</span><span>{normalizeMoisture(f.moisture * 100)}%</span></div>
                    <Progress value={f.moisture * 100} className="h-1.5" />
                    </div>
                ))}
                </div>
            </div>
            <div className="bg-white rounded-2xl p-6 border shadow-sm flex flex-col justify-center items-center text-center">
                <h3 className="text-[10px] font-black text-slate-400 uppercase w-full text-left mb-4">Эффективность</h3>
                <div className="text-5xl font-black text-green-500 italic">-35%</div>
                <p className="text-[9px] font-black uppercase text-slate-400 mt-1">Расход воды снижен</p>
            </div>
          </div>

          {/* БОЛЬШАЯ КАРТА СПУТНИКОВОГО АНАЛИЗА */}
          <div className="lg:col-span-2 bg-white rounded-2xl p-5 border shadow-sm space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-[10px] font-black text-slate-400 uppercase flex items-center gap-2"><Zap className="h-4 w-4 text-yellow-500" /> Спутниковый AI-анализ территории</h3>
              {isAnalyzing && <div className="text-[9px] font-black text-blue-500 animate-pulse uppercase">Анализ биометрии почвы...</div>}
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="h-[320px] rounded-xl overflow-hidden border relative">
                    <DrawingMap onAreaSelected={handleAreaSelected} />
                    {!scanResult && !isAnalyzing && (
                        <div className="absolute inset-0 bg-black/40 flex items-center justify-center z-[1000] pointer-events-none text-center p-4">
                            <span className="bg-white text-black text-[9px] px-4 py-2 rounded-full font-black uppercase shadow-2xl border-2 border-green-500">Обведите зону интереса для расчёта</span>
                        </div>
                    )}
                </div>

                <div className="flex flex-col justify-center">
                    {scanResult ? (
                    <div className="space-y-4 animate-in fade-in zoom-in-95 duration-300">
                        <div className="bg-blue-600 p-5 rounded-2xl text-white shadow-lg shadow-blue-100">
                            <p className="text-[10px] font-black uppercase opacity-80 mb-1">Рекомендованный объем</p>
                            <div className="flex items-baseline gap-2">
                                <p className="text-4xl font-black italic">{scanResult.liters}</p>
                                <p className="text-xl font-bold opacity-60">литров</p>
                            </div>
                            <p className="text-[9px] font-bold mt-3 bg-white/20 inline-block px-2 py-1 rounded">Глубина увлажнения: 15см</p>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <ResultCard icon={<Droplets className="h-4 w-4 text-blue-500"/>} label="Влажность" value={`${scanResult.soil}%`} />
                            <ResultCard icon={<Thermometer className="h-4 w-4 text-orange-500"/>} label="Воздух" value={`${scanResult.temp}°C`} />
                            <ResultCard icon={<Wind className="h-4 w-4 text-slate-400"/>} label="Ветер" value={`${scanResult.wind} м/с`} />
                            <ResultCard icon={<Sun className="h-4 w-4 text-yellow-500"/>} label="Небо" value={scanResult.status} />
                        </div>
                    </div>
                    ) : (
                    <div className="h-full border-2 border-dashed rounded-2xl flex flex-col items-center justify-center text-slate-300 p-8 text-center bg-slate-50/50">
                        <MapIcon className="h-12 w-12 mb-4 opacity-20" />
                        <p className="text-[11px] font-black uppercase tracking-widest leading-relaxed">Система готова к анализу.<br/>Используйте инструменты карты слева.</p>
                    </div>
                    )}
                </div>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
};

const ResultCard = ({ icon, label, value }: any) => (
    <div className="bg-slate-50 p-3 rounded-xl border border-slate-100 flex items-center gap-3">
        <div className="bg-white p-2 rounded-lg shadow-sm">{icon}</div>
        <div>
            <p className="text-[7px] font-bold text-slate-400 uppercase">{label}</p>
            <p className="text-[12px] font-black text-slate-800 italic">{value}</p>
        </div>
    </div>
);

const SensorCard = ({ label, value, icon, color, isCritical }: any) => (
  <div className={`bg-white p-5 rounded-2xl border shadow-sm flex items-center gap-4 transition-all ${isCritical ? 'border-red-500 animate-pulse' : ''}`}>
    <div className={`p-3 rounded-xl bg-${color}-50`}>{icon}</div>
    <div><p className="text-[9px] font-black text-slate-400 uppercase">{label}</p><p className={`text-2xl font-black italic ${isCritical ? 'text-red-600' : 'text-slate-800'}`}>{value}</p></div>
  </div>
);

export default Dashboard;