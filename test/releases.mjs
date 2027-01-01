import { test } from 'node:test'
import assert from 'node:assert/strict'
import { latestBuild, releasePage } from '../src/releases.ts'

function release(build) {
  const tag_name = 'v1.0.' + build + '-beta.1'
  const name = 'OnTrack-1.0.' + build + '-build' + build + '-arm64.apk'
  return {
    tag_name,
    prerelease: true,
    assets: [
      {
        name,
        state: 'uploaded',
        size: 43000000,
        digest: 'sha256:' + 'a'.repeat(64),
        browser_download_url: releasePage + '/download/' + tag_name + '/' + name,
      },
    ],
  }
}

test('selects the highest published Android build including prereleases', () => {
  assert.equal(latestBuild([release(5), { ...release(6), draft: true }, release(4)]).build, 5)
  assert.equal(latestBuild([]), undefined)
})
test('ignores a missing digest, a different repository and unrecognized assets', () => {
  for (const patch of [
    { digest: null },
    { browser_download_url: 'https://example.com/app.apk' },
    { name: 'other.apk' },
  ]) {
    const item = release(5)
    Object.assign(item.assets[0], patch)
    assert.equal(latestBuild([item]), undefined)
  }
})
test('original beta resolves to the verified manifest version', () => {
  const name = 'OnTrackV2-1.0.1-arm64.apk'
  const latest = latestBuild([
    {
      tag_name: 'v1.0.0-beta.1',
      assets: [
        {
          name,
          state: 'uploaded',
          digest: 'sha256:6b058eb259dc24ef690d6b1beaa252234c8b59c2f2b285b8af1670567e702236',
          browser_download_url: releasePage + '/download/v1.0.0-beta.1/' + name,
        },
      ],
    },
  ])
  assert.equal(latest.build, 3)
  assert.equal(latest.version, '1.0.2')
})
