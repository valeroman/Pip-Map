"use client"

import { useState, type FormEvent } from "react"
import Link from "next/link"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"

export default function RegistroPage() {
  const [displayName, setDisplayName] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError(null)

    const supabase = createClient()
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { display_name: displayName },
        emailRedirectTo: `${window.location.origin}/auth/callback`,
      },
    })

    setLoading(false)

    if (error) {
      setError(error.message)
      return
    }

    setSent(true)
  }

  if (sent) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="pip-panel pip-panel-glow max-w-md w-full text-center space-y-4">
          <p className="pip-display crt-glow" style={{ fontSize: "1.6rem" }}>
            REVISÁ TU CORREO
          </p>
          <p className="text-sm text-muted-foreground">
            Enviamos un link de confirmación a <span className="text-primary">{email}</span>.
            Hacé click en el link para activar tu cuenta.
          </p>
          <Link href="/login" className="text-primary text-sm underline underline-offset-4">
            Volver a inicio de sesión
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <form onSubmit={handleSubmit} className="pip-panel pip-panel-glow max-w-md w-full space-y-5">
        <div>
          <p className="pip-panel-header">▶ REGISTRO DE VAULT DWELLER</p>
          <p className="text-xs text-muted-foreground">Creá tu cuenta para unirte a un grupo familiar.</p>
        </div>

        <div className="space-y-1">
          <label htmlFor="displayName" className="text-xs text-muted-foreground" style={{ letterSpacing: ".1em" }}>
            NOMBRE
          </label>
          <input
            id="displayName"
            className="pip-input"
            placeholder="Vault Dweller"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            required
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="email" className="text-xs text-muted-foreground" style={{ letterSpacing: ".1em" }}>
            EMAIL
          </label>
          <input
            id="email"
            type="email"
            className="pip-input"
            placeholder="dweller@vault111.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="password" className="text-xs text-muted-foreground" style={{ letterSpacing: ".1em" }}>
            CONTRASEÑA
          </label>
          <input
            id="password"
            type="password"
            className="pip-input"
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={6}
          />
        </div>

        {error && (
          <p className="text-sm" style={{ color: "var(--destructive)" }}>
            {error}
          </p>
        )}

        <Button type="submit" disabled={loading} className="w-full">
          {loading ? "CREANDO CUENTA..." : "REGISTRARME"}
        </Button>

        <p className="text-xs text-muted-foreground text-center">
          ¿Ya tenés cuenta?{" "}
          <Link href="/login" className="text-primary underline underline-offset-4">
            Iniciá sesión
          </Link>
        </p>
      </form>
    </div>
  )
}
