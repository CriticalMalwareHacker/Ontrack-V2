const repo = 'CriticalMalwareHacker/Ontrack-V2'
export const releasesUrl = 'https://api.github.com/repos/' + repo + '/releases'
export const releasePage = 'https://github.com/' + repo + '/releases'

type Release = {
  tag_name: string
  draft: boolean
  assets: {
    name: string
    digest: string
    size: number
    state: string
    browser_download_url: string
  }[]
}
export type Update = { build: number; version: string; url: string; digest: string; size: number }

// The original beta's tag and filename both differ from its Android manifest.
const firstBeta = '6b058eb259dc24ef690d6b1beaa252234c8b59c2f2b285b8af1670567e702236'

export function latestBuild(releases: Release[]) {
  let latest: Update | undefined
  for (const release of releases) {
    if (release.draft || !/^[\w.+-]+$/.test(release.tag_name)) continue
    for (const asset of release.assets) {
      const url = releasePage + '/download/' + release.tag_name + '/' + asset.name
      if (asset.state !== 'uploaded' || asset.browser_download_url !== url) continue
      const digest = /^sha256:([a-f0-9]{64})$/.exec(asset.digest)?.[1]
      if (!digest) continue
      const match = /^OnTrack(?:V2)?-(\d+\.\d+\.\d+)-build([1-9]\d*)-arm64\.apk$/i.exec(asset.name)
      const original = digest === firstBeta && asset.name === 'OnTrackV2-1.0.1-arm64.apk'
      if (!match && !original) continue
      const build = original ? 3 : Number(match?.[2])
      if (Number.isSafeInteger(build) && (!latest || build > latest.build))
        latest = { build, version: match?.[1] ?? '1.0.2', url, digest, size: asset.size }
    }
  }
  return latest
}
