import { Layout } from "@/components/layout";
import { SpotSelector } from "@/components/spot-selector";
import { useGetConditions } from "@workspace/api-client-react";
import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Wind, Droplets, Thermometer, Compass, Activity, ArrowRight } from "lucide-react";
import { LineChart, Line, ResponsiveContainer, XAxis, YAxis, Tooltip } from "recharts";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";

export default function Dashboard() {
  const [location, setLocation] = useState({ lat: 29.28, lon: -94.78, type: "pier" });
  const getConditions = useGetConditions();

  useEffect(() => {
    getConditions.mutate({
      data: {
        latitude: location.lat,
        longitude: location.lon,
        waterBodyType: location.type
      }
    });
  }, [location.lat, location.lon, location.type]);

  const conditions = getConditions.data;

  return (
    <Layout>
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <h2 className="text-3xl font-serif font-bold text-foreground">Current Conditions</h2>
            <p className="text-muted-foreground">Real-time data for your location</p>
          </div>
          <SpotSelector onLocationChange={(lat, lon, type) => setLocation({ lat, lon, type })} />
        </div>

        {getConditions.isPending ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            <Skeleton className="h-48 w-full bg-card" />
            <Skeleton className="h-48 w-full bg-card" />
            <Skeleton className="h-48 w-full bg-card" />
          </div>
        ) : conditions ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            <Card className="bg-card border-card-border shadow-sm">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                  <Activity className="w-4 h-4 text-primary" />
                  Activity Rating
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-end gap-2">
                  <span className="text-5xl font-bold text-foreground">{conditions.overallRating}</span>
                  <span className="text-xl text-muted-foreground mb-1">/10</span>
                </div>
                <p className="text-sm text-foreground mt-2 font-medium">{conditions.activityForecast}</p>
              </CardContent>
            </Card>

            <Card className="bg-card border-card-border shadow-sm">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                  <Wind className="w-4 h-4 text-secondary" />
                  Wind
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-end gap-2">
                  <span className="text-4xl font-bold text-foreground">{conditions.windSpeed}</span>
                  <span className="text-xl text-muted-foreground mb-1">mph</span>
                </div>
                <div className="flex items-center gap-2 mt-2">
                  <Compass className="w-4 h-4 text-muted-foreground" />
                  <span className="text-sm text-foreground">{conditions.windDirection}</span>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-card border-card-border shadow-sm">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                  <Thermometer className="w-4 h-4 text-destructive" />
                  Atmosphere
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs text-muted-foreground mb-1">Water Temp</p>
                    <p className="text-2xl font-bold text-foreground">{conditions.waterTemp ? `${conditions.waterTemp}°F` : "--"}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground mb-1">Pressure</p>
                    <p className="text-2xl font-bold text-foreground">{conditions.barometricPressure} inHg</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="md:col-span-2 lg:col-span-3 bg-card border-card-border shadow-sm">
              <CardHeader className="pb-2 flex flex-row items-center justify-between">
                <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                  <Droplets className="w-4 h-4 text-accent" />
                  Tide Chart
                </CardTitle>
                <span className="text-xs font-medium text-foreground bg-accent/20 text-accent-foreground px-2 py-1 rounded">
                  {conditions.tidalPhase}
                </span>
              </CardHeader>
              <CardContent>
                {conditions.tideChart && conditions.tideChart.length > 0 ? (
                  <div className="h-48 w-full mt-4">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={conditions.tideChart}>
                        <XAxis dataKey="time" stroke="hsl(var(--muted-foreground))" fontSize={12} tickLine={false} axisLine={false} />
                        <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} tickLine={false} axisLine={false} />
                        <Tooltip 
                          contentStyle={{ backgroundColor: 'hsl(var(--popover))', borderColor: 'hsl(var(--border))', borderRadius: '4px' }}
                          itemStyle={{ color: 'hsl(var(--foreground))' }}
                        />
                        <Line type="monotone" dataKey="heightFt" stroke="hsl(var(--accent))" strokeWidth={3} dot={{ r: 4, fill: "hsl(var(--background))", strokeWidth: 2 }} activeDot={{ r: 6 }} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <div className="h-48 flex items-center justify-center text-muted-foreground text-sm">
                    No tide data available for this location
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        ) : (
          <div className="text-center py-12 text-muted-foreground">Failed to load conditions</div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-8">
          <Link href="/rig-planner">
            <Button variant="outline" className="w-full h-auto py-6 justify-between text-lg group">
              Rig & Bait Planner
              <ArrowRight className="w-5 h-5 text-muted-foreground group-hover:text-foreground transition-colors" />
            </Button>
          </Link>
          <Link href="/fish-id">
            <Button variant="outline" className="w-full h-auto py-6 justify-between text-lg group">
              Identify Catch
              <ArrowRight className="w-5 h-5 text-muted-foreground group-hover:text-foreground transition-colors" />
            </Button>
          </Link>
          <Link href="/catch-log">
            <Button variant="outline" className="w-full h-auto py-6 justify-between text-lg group">
              Log a Catch
              <ArrowRight className="w-5 h-5 text-muted-foreground group-hover:text-foreground transition-colors" />
            </Button>
          </Link>
          <Link href="/water-map">
            <Button variant="outline" className="w-full h-auto py-6 justify-between text-lg group">
              Analyze Water
              <ArrowRight className="w-5 h-5 text-muted-foreground group-hover:text-foreground transition-colors" />
            </Button>
          </Link>
        </div>
      </div>
    </Layout>
  );
}
