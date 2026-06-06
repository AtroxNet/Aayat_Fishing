import { Layout } from "@/components/layout";
import { useListCatches, useGetCatchStats, useCreateCatch, getListCatchesQueryKey, getGetCatchStatsQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { format } from "date-fns";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Plus } from "lucide-react";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";

export default function CatchLog() {
  const { data: catches, isLoading: loadingCatches } = useListCatches();
  const { data: stats, isLoading: loadingStats } = useGetCatchStats();
  const createCatch = useCreateCatch();
  const queryClient = useQueryClient();

  const [open, setOpen] = useState(false);
  const [species, setSpecies] = useState("");
  const [weight, setWeight] = useState("");
  const [length, setLength] = useState("");
  const [waterType, setWaterType] = useState("pier");
  const [rig, setRig] = useState("");
  
  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    createCatch.mutate({
      data: {
        species,
        weightKg: parseFloat(weight) || 0,
        lengthCm: parseFloat(length) || 0,
        waterBodyType: waterType,
        rigUsed: rig
      }
    }, {
      onSuccess: () => {
        setOpen(false);
        setSpecies(""); setWeight(""); setLength(""); setRig("");
        queryClient.invalidateQueries({ queryKey: getListCatchesQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetCatchStatsQueryKey() });
      }
    });
  };

  return (
    <Layout>
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <div>
            <h2 className="text-3xl font-serif font-bold text-foreground">Catch Log</h2>
            <p className="text-muted-foreground">Your personal fishing journal</p>
          </div>
          
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="w-4 h-4 mr-2" /> Log Catch
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[425px]">
              <DialogHeader>
                <DialogTitle>Log a New Catch</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleAdd} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="species">Species</Label>
                  <Input id="species" required value={species} onChange={(e) => setSpecies(e.target.value)} />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="weight">Weight (kg)</Label>
                    <Input id="weight" type="number" step="any" value={weight} onChange={(e) => setWeight(e.target.value)} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="length">Length (cm)</Label>
                    <Input id="length" type="number" step="any" value={length} onChange={(e) => setLength(e.target.value)} />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="water">Water Type</Label>
                    <Input id="water" value={waterType} onChange={(e) => setWaterType(e.target.value)} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="rig">Rig Used</Label>
                    <Input id="rig" value={rig} onChange={(e) => setRig(e.target.value)} />
                  </div>
                </div>
                <DialogFooter className="mt-4">
                  <Button type="submit" disabled={createCatch.isPending}>
                    {createCatch.isPending ? "Saving..." : "Save Catch"}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        {loadingStats ? (
          <Skeleton className="h-24 w-full bg-card" />
        ) : stats && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Card className="bg-card">
              <CardContent className="p-4 flex flex-col items-center justify-center text-center h-full">
                <p className="text-xs uppercase text-muted-foreground font-bold mb-1">Total Catches</p>
                <p className="text-3xl font-bold text-foreground">{stats.totalCatches}</p>
              </CardContent>
            </Card>
            <Card className="bg-card">
              <CardContent className="p-4 flex flex-col items-center justify-center text-center h-full">
                <p className="text-xs uppercase text-muted-foreground font-bold mb-1">Heaviest (kg)</p>
                <p className="text-3xl font-bold text-foreground">{stats.heaviestCatch || 0}</p>
              </CardContent>
            </Card>
            <Card className="bg-card md:col-span-2">
              <CardContent className="p-4 flex flex-col justify-center h-full">
                <p className="text-xs uppercase text-muted-foreground font-bold mb-2">Top Species</p>
                <div className="flex flex-wrap gap-2">
                  {stats.topSpecies.length > 0 ? stats.topSpecies.map(sp => (
                    <span key={sp} className="bg-primary/10 text-primary border border-primary/20 px-2 py-1 rounded text-xs font-bold">
                      {sp}
                    </span>
                  )) : <span className="text-sm text-muted-foreground">No data</span>}
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        <Card className="bg-card border-card-border shadow-sm">
          <CardHeader>
            <CardTitle>Recent Catches</CardTitle>
          </CardHeader>
          <CardContent>
            {loadingCatches ? (
              <div className="space-y-2">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
            ) : catches && catches.length > 0 ? (
              <div className="rounded-md border border-border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Species</TableHead>
                      <TableHead>Weight (kg)</TableHead>
                      <TableHead>Length (cm)</TableHead>
                      <TableHead className="hidden md:table-cell">Water Type</TableHead>
                      <TableHead className="hidden md:table-cell">Rig</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {catches.map((entry) => (
                      <TableRow key={entry.id}>
                        <TableCell className="font-medium">
                          {format(new Date(entry.caughtAt), "MMM d, yyyy")}
                        </TableCell>
                        <TableCell>{entry.species}</TableCell>
                        <TableCell>{entry.weightKg}</TableCell>
                        <TableCell>{entry.lengthCm}</TableCell>
                        <TableCell className="hidden md:table-cell capitalize">{entry.waterBodyType}</TableCell>
                        <TableCell className="hidden md:table-cell text-muted-foreground text-sm">{entry.rigUsed || "-"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ) : (
              <div className="text-center py-12">
                <p className="text-muted-foreground">No catches logged yet — get out there.</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
}
