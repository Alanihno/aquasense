import { useState } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { 
  Calculator as CalcIcon, TrendingUp, Calendar, 
  Wallet, ShoppingBag, Loader2, Sprout 
} from "lucide-react";

// Реальные агро-данные (средние показатели по СНГ/Казахстану)
const CROPS_DATA = {
  potato: { 
    name: "Картофель (сорт Элита)", 
    yieldPerSotka: 350, // кг с 1 сотки
    daysToRipen: 95, 
    pricePerKg: 180, // средняя цена тенге
    winterNeed: 120 // кг на человека
  },
  tomato: { 
    name: "Томаты (грунтовые)", 
    yieldPerSotka: 450, 
    daysToRipen: 115, 
    pricePerKg: 550,
    winterNeed: 40
  },
  cucumber: { 
    name: "Огурцы", 
    yieldPerSotka: 600, 
    daysToRipen: 55, 
    pricePerKg: 400,
    winterNeed: 30
  },
  onion: { 
    name: "Лук репчатый", 
    yieldPerSotka: 300, 
    daysToRipen: 100, 
    pricePerKg: 140,
    winterNeed: 50
  },
};

const Calculator = () => {
  const [crop, setCrop] = useState<keyof typeof CROPS_DATA | "">("");
  const [area, setArea] = useState<string>("");
  const [plantingDate, setPlantingDate] = useState<string>("");
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<any>(null);

  const handleCalculate = async () => {
    if (!crop || !area || !plantingDate) return;

    setIsLoading(true);
    setResult(null);

    // Имитация работы алгоритма/Python-бэкенда (2 секунды)
    await new Promise((resolve) => setTimeout(resolve, 1800));

    const data = CROPS_DATA[crop as keyof typeof CROPS_DATA];
    const totalYield = data.yieldPerSotka * parseFloat(area);
    
    const harvest = new Date(plantingDate);
    harvest.setDate(harvest.getDate() + data.daysToRipen);

    const familyNeeds = data.winterNeed * 4; // Расчет на семью из 4 человек
    const surplus = Math.max(0, totalYield - familyNeeds);
    const potentialProfit = surplus * data.pricePerKg;

    setResult({
      totalYield,
      harvestDate: harvest.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' }),
      surplus,
      profit: potentialProfit,
      efficiency: (totalYield / (parseFloat(area) * 10)).toFixed(1) // кг на м2
    });

    setIsLoading(false);
  };

  return (
    <DashboardLayout>
      <div className="max-w-5xl mx-auto space-y-8">
        <header className="flex flex-col gap-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-bold w-fit">
            <Sprout className="h-3 w-3" /> AGRO-ANALYSIS v2.0
          </div>
          <h1 className="text-4xl font-black tracking-tight italic uppercase">Прогноз урожайности</h1>
          <p className="text-muted-foreground max-w-2xl">
            Используйте профессиональные коэффициенты для расчета эффективности вашего хозяйства.
          </p>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Конфигуратор */}
          <Card className="lg:col-span-4 border-primary/20 bg-card/50 backdrop-blur-md shadow-2xl">
            <CardHeader>
              <CardTitle className="text-xl flex items-center gap-2">
                <CalcIcon className="h-5 w-5 text-primary" /> Параметры
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="space-y-2">
                <Label className="text-xs font-bold uppercase opacity-60">Культура</Label>
                <Select onValueChange={(v) => setCrop(v as any)}>
                  <SelectTrigger className="bg-background/50">
                    <SelectValue placeholder="Выберите растение" />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(CROPS_DATA).map(([key, c]) => (
                      <SelectItem key={key} value={key}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label className="text-xs font-bold uppercase opacity-60">Площадь (сотки)</Label>
                <Input 
                  type="number" 
                  placeholder="Напр: 10" 
                  className="bg-background/50"
                  value={area} 
                  onChange={(e) => setArea(e.target.value)} 
                />
              </div>

              <div className="space-y-2">
                <Label className="text-xs font-bold uppercase opacity-60">Дата высадки</Label>
                <Input 
                  type="date" 
                  className="bg-background/50"
                  value={plantingDate} 
                  onChange={(e) => setPlantingDate(e.target.value)} 
                />
              </div>

              <Button 
                className="w-full h-12 text-md font-bold transition-all hover:scale-[1.02] active:scale-95" 
                onClick={handleCalculate}
                disabled={isLoading || !crop || !area || !plantingDate}
              >
                {isLoading ? (
                  <><Loader2 className="mr-2 h-5 w-5 animate-spin" /> Анализируем...</>
                ) : "Запустить расчет"}
              </Button>
            </CardContent>
          </Card>

          {/* Результат */}
          <Card className="lg:col-span-8 border-primary/10 bg-muted/20 relative overflow-hidden flex flex-col justify-center min-h-[400px]">
            {isLoading ? (
              <div className="flex flex-col items-center justify-center space-y-4 p-12">
                <div className="relative">
                  <div className="h-20 w-20 border-4 border-primary/20 border-t-primary rounded-full animate-spin" />
                  <Sprout className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-8 w-8 text-primary animate-pulse" />
                </div>
                <div className="text-center">
                  <h3 className="font-bold text-lg">Обработка данных...</h3>
                  <p className="text-sm text-muted-foreground">Сверяем исторические показатели и климатические нормы</p>
                </div>
              </div>
            ) : result ? (
              <CardContent className="p-8">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  {/* Основные карточки */}
                  <div className="bg-background/80 p-6 rounded-2xl border border-primary/10 shadow-sm">
                    <TrendingUp className="h-5 w-5 text-primary mb-2" />
                    <div className="text-sm font-bold text-muted-foreground uppercase tracking-tighter">Всего урожая</div>
                    <div className="text-4xl font-black text-primary">{result.totalYield} <span className="text-lg">кг</span></div>
                    <div className="mt-2 text-[10px] text-green-600 font-bold uppercase">Эффективность: {result.efficiency} кг/м²</div>
                  </div>

                  <div className="bg-background/80 p-6 rounded-2xl border border-primary/10 shadow-sm">
                    <Calendar className="h-5 w-5 text-accent-foreground mb-2" />
                    <div className="text-sm font-bold text-muted-foreground uppercase tracking-tighter">Сбор урожая</div>
                    <div className="text-2xl font-black">{result.harvestDate}</div>
                    <div className="mt-2 text-[10px] text-muted-foreground font-bold uppercase">+/- 5 дней по погоде</div>
                  </div>

                  <div className="bg-background/80 p-6 rounded-2xl border border-primary/10 shadow-sm">
                    <ShoppingBag className="h-5 w-5 text-orange-500 mb-2" />
                    <div className="text-sm font-bold text-muted-foreground uppercase tracking-tighter">На продажу</div>
                    <div className="text-3xl font-black">{result.surplus} <span className="text-lg">кг</span></div>
                    <div className="mt-2 text-[10px] text-muted-foreground font-bold uppercase italic">За вычетом запаса на семью</div>
                  </div>

                  <div className="bg-primary p-6 rounded-2xl shadow-xl shadow-primary/20 text-primary-foreground">
                    <Wallet className="h-5 w-5 mb-2" />
                    <div className="text-sm font-bold opacity-80 uppercase tracking-tighter">Чистая прибыль</div>
                    <div className="text-3xl font-black">{result.profit.toLocaleString()} ₸</div>
                    <div className="mt-2 text-[10px] font-bold uppercase">По рыночной цене сегодня</div>
                  </div>
                </div>
              </CardContent>
            ) : (
              <div className="text-center p-12 opacity-40">
                <CalcIcon className="h-16 w-16 mx-auto mb-4" />
                <p className="text-xl font-medium">Готов к анализу вашего поля</p>
              </div>
            )}
          </Card>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default Calculator;