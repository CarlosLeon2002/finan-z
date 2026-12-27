import { useEffect, useState } from 'react'

/** Reloj lento: solo se actualiza cada minuto (contadores de medianoche y saludos del día). */
export function useNow(intervalMs = 60_000): Date {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), intervalMs)
    return () => window.clearInterval(timer)
  }, [intervalMs])
  return now
}
