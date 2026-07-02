"use client"

import { useState, type FormEvent } from "react"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"

type CreatedGroup = { id: string; name: string; join_code: string }

export default function GrupoPage() {
  const router = useRouter()
  const [groupName, setGroupName] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [createdGroup, setCreatedGroup] = useState<CreatedGroup | null>(null)

  async function handleCrear(e: FormEvent) {
    e.preventDefault()
    setError(null)

    if (!groupName.trim()) {
      setError("Ingresá un nombre para el grupo.")
      return
    }

    setLoading(true)
    const supabase = createClient()
    const { data, error } = await supabase.rpc("create_group", { p_name: groupName.trim() })
    setLoading(false)

    if (error) {
      setError(error.message)
      return
    }

    const row = Array.isArray(data) ? data[0] : data
    setCreatedGroup(row as CreatedGroup)
  }

  if (createdGroup) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="pip-panel pip-panel-glow max-w-md w-full text-center space-y-4">
          <p className="pip-panel-header">▶ GRUPO CREADO</p>
          <p className="text-sm text-muted-foreground">
            Compartí este código con tu familia para que se unan a{" "}
            <span className="text-primary">{createdGroup.name}</span>.
          </p>
          <p className="pip-display crt-glow" style={{ fontSize: "2.4rem", letterSpacing: ".3em" }}>
            {createdGroup.join_code}
          </p>
          <Button className="w-full" onClick={() => router.push("/dashboard")}>
            IR A MI GRUPO
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <div className="pip-panel pip-panel-glow max-w-md w-full space-y-5">
        <div>
          <p className="pip-panel-header">▶ GRUPO FAMILIAR</p>
          <p className="text-xs text-muted-foreground">Creá un grupo o unite a uno existente.</p>
        </div>

        <Tabs defaultValue="crear">
          <TabsList className="w-full">
            <TabsTrigger value="crear">CREAR GRUPO</TabsTrigger>
            <TabsTrigger value="unirse">UNIRME CON CÓDIGO</TabsTrigger>
          </TabsList>

          <TabsContent value="crear">
            <form onSubmit={handleCrear} className="space-y-5 pt-4">
              <div className="space-y-1">
                <label htmlFor="groupName" className="text-xs text-muted-foreground" style={{ letterSpacing: ".1em" }}>
                  NOMBRE DEL GRUPO
                </label>
                <input
                  id="groupName"
                  className="pip-input"
                  placeholder="Familia Vault 111"
                  value={groupName}
                  onChange={(e) => setGroupName(e.target.value)}
                  required
                />
              </div>

              {error && (
                <p className="text-sm" style={{ color: "var(--destructive)" }}>
                  {error}
                </p>
              )}

              <Button type="submit" disabled={loading} className="w-full">
                {loading ? "CREANDO GRUPO..." : "CREAR GRUPO"}
              </Button>
            </form>
          </TabsContent>

          <TabsContent value="unirse">
            <p className="text-sm text-muted-foreground pt-4">Próximamente.</p>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  )
}
