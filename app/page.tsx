"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"

const MEMBERS = [
  { id: 1, name: "Vault Dweller #001", status: "ACTIVO" },
  { id: 2, name: "Vault Dweller #042", status: "INACTIVO" },
  { id: 3, name: "Vault Dweller #013", status: "ALERTA" },
  { id: 4, name: "Raider Pete",        status: "PELIGRO" },
]

function StatusBadge({ status }: { status: string }) {
  if (status === "ACTIVO")   return <Badge variant="default">{status}</Badge>
  if (status === "INACTIVO") return <Badge variant="outline">{status}</Badge>
  if (status === "ALERTA")   return <Badge className="border-warning bg-warning/20 text-warning">{status}</Badge>
  if (status === "PELIGRO")  return <Badge variant="destructive">{status}</Badge>
  return <Badge>{status}</Badge>
}

export default function Page() {
  const [transmitting, setTransmitting] = useState(false)
  const [dialogOpen, setDialogOpen] = useState(false)

  return (
    <div className="scanlines crt-vignette min-h-screen p-8">
      <div className="mx-auto max-w-4xl space-y-12">

        <header className="border-b border-border pb-4">
          <h1 className="text-2xl font-bold crt-glow">Pip-Boy UI Kit</h1>
          <p className="text-muted-foreground text-sm mt-1">Vault-Tec Component Library v1.0</p>
        </header>

        <section className="space-y-4">
          <h2 className="text-lg border-b border-border pb-2">[ Botones ]</h2>
          <div className="flex flex-wrap gap-3">
            <Button variant="default" className="crt-glow">Transmitir</Button>
            <Button variant="secondary">Secundario</Button>
            <Button variant="outline">Contorno</Button>
            <Button variant="ghost">Fantasma</Button>
            <Button variant="destructive">Detener</Button>
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="text-lg border-b border-border pb-2">[ Switch de Estado ]</h2>
          <div className="flex items-center gap-4">
            <Switch
              checked={transmitting}
              onCheckedChange={setTransmitting}
              id="tx-switch"
            />
            <label htmlFor="tx-switch" className="text-sm cursor-pointer select-none">
              {transmitting ? (
                <span className="crt-glow text-primary">Transmitiendo</span>
              ) : (
                <span className="text-muted-foreground">Inactivo</span>
              )}
            </label>
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="text-lg border-b border-border pb-2">[ Código de Grupo ]</h2>
          <div className="max-w-xs">
            <Input placeholder="GRP-____" />
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="text-lg border-b border-border pb-2">[ Badges de Estado ]</h2>
          <div className="flex flex-wrap gap-3">
            <Badge variant="default">Activo</Badge>
            <Badge variant="outline">Inactivo</Badge>
            <Badge className="border-warning bg-warning/20 text-warning">Alerta</Badge>
            <Badge variant="destructive">Peligro</Badge>
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="text-lg border-b border-border pb-2">[ Grupo Activo ]</h2>
          <Card className="clip-chamfer">
            <CardHeader>
              <CardTitle className="text-base">Miembros del Grupo</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2">
                {MEMBERS.map((m) => (
                  <li
                    key={m.id}
                    className="flex items-center justify-between border-b border-border/40 pb-2 last:border-0 last:pb-0"
                  >
                    <span className="text-sm">{m.name}</span>
                    <StatusBadge status={m.status} />
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </section>

        <section className="space-y-4">
          <h2 className="text-lg border-b border-border pb-2">[ Panel de Control ]</h2>
          <Tabs defaultValue="estado">
            <TabsList>
              <TabsTrigger value="estado">Estado</TabsTrigger>
              <TabsTrigger value="miembros">Miembros</TabsTrigger>
              <TabsTrigger value="ajustes">Ajustes</TabsTrigger>
            </TabsList>
            <TabsContent value="estado" className="mt-4 text-sm text-muted-foreground">
              Sistema operativo. Señal estable. Frecuencia: 87.4 MHz.
            </TabsContent>
            <TabsContent value="miembros" className="mt-4 text-sm text-muted-foreground">
              4 miembros registrados. 1 fuera de cobertura.
            </TabsContent>
            <TabsContent value="ajustes" className="mt-4 text-sm text-muted-foreground">
              Configuración de canal, cifrado y zona de cobertura.
            </TabsContent>
          </Tabs>
        </section>

        <section className="space-y-4">
          <h2 className="text-lg border-b border-border pb-2">[ Confirmación ]</h2>
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button variant="outline">Abrir Confirmación</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Confirmar Acción</DialogTitle>
                <DialogDescription>
                  Esta operación afecta al grupo activo. ¿Deseas continuar?
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button variant="ghost" onClick={() => setDialogOpen(false)}>
                  Cancelar
                </Button>
                <Button className="crt-glow" onClick={() => setDialogOpen(false)}>
                  Confirmar
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </section>

      </div>
    </div>
  )
}
