import { Layout } from "@/components/layout";
import { LocationSearch } from "@/components/location-search";
import { useGetConditions } from "@workspace/api-client-react";
import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Wind, Droplets, Thermometer, Compass, Activity, ArrowRight, MapPin, Fish, Waves } from "lucide-react";
import { LineChart, Line, ResponsiveContainer, XAxis, YAxis, Tooltip } from "recharts";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";

interface ConditionsData {
  windSpeed: number;
  windDirection: string;
  barometricPressure: number;
  waterTemp: number | null;
  tidalPhase: string;
  waveHeight: number | null;
  salinity: number | null;
  waterClarity: string;
  overallRating: number;
  activityForecast: string;
  tideChart: { time: string; heightFt: number; type: string }[];
}

interface LocationResult {
  resolvedName: string;
  latitude: number;
  longitude: number;
  waterBodyType: string;
  region: string;
  topSpecies: string[];
  conditions: ConditionsData;
}

function RatingBar({ rating }: { rating: number }) {
  return (
    <div className="flex gap-1 mt-3">
      {Array.from({ length: 10 }).map((_, i) => (
        <div
          key={i}
          className="h-2 flex-1 rounded-full transition-all"
          style={{
            backgroundColor: i < rating
              ? `hsl(${42 + (i * 6)}, 90%, ${50 + i * 2}%)`
              : "hsl(var(--muted))",
          }}
        />
      ))}
    </div>
  );
}

function ConditionsGrid({ conditions, resolvedName, topSpecies }: {
  conditions: ConditionsData;
  resolvedName?: string;
  topSpecies?: string[];
}) {
  return (
    <div className="space-y-4">
      {resolvedName && (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <MapPin className="w-3.5 h-3.5 text-primary" />
          <span>{resolvedName}</span>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <Card className="bg-card border-card-border shadow-sm" data-testid="card-activity-rating">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-widest flex items-center gap-2">
              <Activity className="w-3.5 h-3.5 text-primary" />
              Activity Rating
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-end gap-2">
              <span className="text-5xl font-bold text-foreground">{conditions.overallRating}</span>
              <span className="text-lg text-muted-foreground mb-1">/10</span>
            </div>
            <RatingBar rating={conditions.overallRating} />
            <p className="text-sm text-foreground mt-3 leading-snug">{conditions.activityForecast}</p>
          </CardContent>
        </Card>

        <Card className="bg-card border-card-border shadow-sm" data-testid="card-wind">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-widest flex items-center gap-2">
              <Wind className="w-3.5 h-3.5 text-secondary" />
              Wind
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-end gap-2">
              <span className="text-4xl font-bold text-foreground">{conditions.windSpeed}</span>
              <span className="text-lg text-muted-foreground mb-1">mph</span>
            </div>
            <div className="flex items-center gap-2 mt-2">
              <Compass className="w-4 h-4 text-muted-foreground" />
              <span className="text-sm font-medium text-foreground">{conditions.windDirection}</span>
            </div>
            {conditions.waveHeight != null && (
              <div className="flex items-center gap-2 mt-2">
                <Waves className="w-4 h-4 text-muted-foreground" />
                <span className="text-sm text-foreground">{conditions.waveHeight} ft waves</span>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="bg-card border-card-border shadow-sm" data-testid="card-atmosphere">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-widest flex items-center gap-2">
              <Thermometer className="w-3.5 h-3.5 text-destructive" />
              Water & Pressure
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-xs text-muted-foreground mb-1">Water Temp</p>
                <p className="text-2xl font-bold text-foreground">{conditions.waterTemp != null ? `${conditions.waterTemp}°F` : "--"}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground mb-1">Pressure</p>
                <p className="text-2xl font-bold text-foreground">{conditions.barometricPressure}</p>
                <p className="text-xs text-muted-foreground">inHg</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground mb-1">Clarity</p>
                <p className="text-sm font-medium text-foreground capitalize">{conditions.waterClarity}</p>
              </div>
              {conditions.salinity != null && (
                <div>
                  <p className="text-xs text-muted-foreground mb-1">Salinity</p>
                  <p className="text-sm font-medium text-foreground">{conditions.salinity} ppt</p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        <Card className="md:col-span-2 lg:col-span-2 bg-card border-card-border shadow-sm" data-testid="card-tide">
          <CardHeader className="pb-2 flex flex-row items-center justify-between">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-widest flex items-center gap-2">
              <Droplets className="w-3.5 h-3.5 text-accent" />
              Tide Chart
            </CardTitle>
            <span className="text-xs font-medium text-foreground bg-primary/10 text-primary px-2 py-1 rounded-full">
              {conditions.tidalPhase}
            </span>
          </CardHeader>
          <CardContent>
            {conditions.tideChart && conditions.tideChart.length > 0 ? (
              <div className="h-40 w-full mt-2">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={conditions.tideChart}>
                    <XAxis dataKey="time" stroke="hsl(var(--muted-foreground))" fontSize={11} tickLine={false} axisLine={false} />
                    <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} tickLine={false} axisLine={false} width={30} />
                    <Tooltip
                      contentStyle={{ backgroundColor: "hsl(var(--popover))", borderColor: "hsl(var(--border))", borderRadius: "6px", fontSize: 12 }}
                      itemStyle={{ color: "hsl(var(--foreground))" }}
                      formatter={(v: number) => [`${v} ft`, "Height"]}
                    />
                    <Line type="monotone" dataKey="heightFt" stroke="hsl(var(--primary))" strokeWidth={2.5} dot={{ r: 3, fill: "hsl(var(--background))", strokeWidth: 2 }} activeDot={{ r: 5 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-40 flex items-center justify-center text-muted-foreground text-sm">
                No tide data available for this location
              </div>
            )}
          </CardContent>
        </Card>

        {topSpecies && topSpecies.length > 0 && (
          <Card className="bg-card border-card-border shadow-sm" data-testid="card-top-species">
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-widest flex items-center gap-2">
                <Fish className="w-3.5 h-3.5 text-primary" />
                Top Species Here
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-2">
                {topSpecies.map(s => (
                  <Badge key={s} variant="secondary" className="text-xs font-medium" data-testid={`badge-species-${s.replace(/\s+/g, "-").toLowerCase()}`}>
                    {s}
                  </Badge>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}

export default function Dashboard() {
  const [activeLocation, setActiveLocation] = useState<LocationResult | null>(null);
  const getConditions = useGetConditions();

  useEffect(() => {
    getConditions.mutate({
      data: { latitude: 29.28, longitude: -94.78, waterBodyType: "pier" }
    });
  }, []);

  const handleSearchResult = (result: LocationResult) => {
    setActiveLocation(result);
  };

  const defaultConditions = getConditions.data as ConditionsData | undefined;
  const displayConditions = activeLocation ? activeLocation.conditions : defaultConditions;

  return (
    <Layout>
      <div className="space-y-6">
        <div>
          <h2 className="text-3xl font-serif font-bold text-foreground">Current Conditions</h2>
          <p className="text-muted-foreground mt-1">Search any body of water for live fishing intel</p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
          <LocationSearch onResult={handleSearchResult} />
          {activeLocation && (
            <Button
              variant="ghost"
              size="sm"
              className="text-muted-foreground shrink-0"
              data-testid="button-reset-location"
              onClick={() => setActiveLocation(null)}
            >
              Reset to Galveston
            </Button>
          )}
        </div>

        {activeLocation && (
          <div className="flex items-center gap-2 px-3 py-2 bg-primary/5 border border-primary/20 rounded-lg">
            <MapPin className="w-4 h-4 text-primary shrink-0" />
            <div>
              <p className="text-sm font-semibold text-foreground">{activeLocation.resolvedName}</p>
              <p className="text-xs text-muted-foreground">{activeLocation.region} &middot; {activeLocation.waterBodyType}</p>
            </div>
          </div>
        )}

        {getConditions.isPending && !activeLocation ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3, 4, 5].map(i => <Skeleton key={i} className="h-40 w-full bg-card" />)}
          </div>
        ) : displayConditions ? (
          <ConditionsGrid
            conditions={displayConditions}
            resolvedName={activeLocation?.resolvedName}
            topSpecies={activeLocation?.topSpecies}
          />
        ) : (
          <div className="text-center py-12 text-muted-foreground">
            Search a location above to see conditions
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
          {[
            { href: "/rig-planner", label: "Rig & Bait Planner" },
            { href: "/fish-id", label: "Identify Catch" },
            { href: "/water-map", label: "Analyze Water" },
            { href: "/catch-log", label: "Log a Catch" },
          ].map(({ href, label }) => (
            <Link key={href} href={href}>
              <Button variant="outline" className="w-full h-auto py-4 justify-between text-sm group hover-elevate" data-testid={`button-nav-${label.replace(/\s+/g, "-").toLowerCase()}`}>
                {label}
                <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-foreground transition-colors" />
              </Button>
            </Link>
          ))}
        </div>
      </div>
    </Layout>
  );
}
