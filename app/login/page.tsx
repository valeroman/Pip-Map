"use client"

import { useState, type FormEvent } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"

function traducirError(message: string): string {
  if (message.includes("Invalid login credentials")) {
    return "Credenciales incorrectas."
  }
  if (message.includes("Email not confirmed")) {
    return "Tu email todavía no fue confirmado. Revisá tu correo."
  }
  return message
}

export default function LoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError(null)

    const supabase = createClient()
    const { error } = await supabase.auth.signInWithPassword({ email, password })

    if (error) {
      setLoading(false)
      setError(traducirError(error.message))
      return
    }

    router.push("/dashboard")
    router.refresh()
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <form onSubmit={handleSubmit} className="pip-panel pip-panel-glow max-w-md w-full space-y-5">
        <div>
          <p className="pip-panel-header">▶ ACCESO VAULT-TEC</p>
          <p className="text-xs text-muted-foreground">Iniciá sesión para ver tu grupo.</p>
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
          />
        </div>

        {error && (
          <p className="text-sm" style={{ color: "var(--destructive)" }}>
            {error}
          </p>
        )}

        <Button type="submit" disabled={loading} className="w-full">
          {loading ? "VERIFICANDO..." : "INICIAR SESIÓN"}
        </Button>

        <p className="text-xs text-muted-foreground text-center">
          ¿No tenés cuenta?{" "}
          <Link href="/registro" className="text-primary underline underline-offset-4">
            Registrate
          </Link>
        </p>
      </form>
    </div>
  )
}
