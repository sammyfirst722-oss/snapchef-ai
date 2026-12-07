import type { Metadata } from 'next'
import { SnapChefClient } from '@/components/snapchef-client'

export const metadata: Metadata = {
  alternates: { canonical: '/' },
}

export default function Home() {
  return <SnapChefClient />
}
