import { useEffect } from 'react'
import { isDemoMode } from '../services/demoMode'
import { agencyConfig } from '../config/agency.config'

export function usePageMetadata(title: string, description: string) {
  useEffect(() => {
    document.title = isDemoMode() ? `${title} | ${agencyConfig.copy.demoBanner}` : title
    const descriptionTag = document.querySelector<HTMLMetaElement>('meta[name="description"]')
    if (descriptionTag) descriptionTag.content = description
  }, [title, description])
}
