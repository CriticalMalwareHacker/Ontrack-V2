import { setTimeout as delay } from 'node:timers/promises'

const defaultEndpoint = 'https://ai.api.nvidia.com/v1/cv/baidu/paddleocr'

export async function readPage(image, { token, signal, request = fetch }) {
  const endpoint = new URL(process.env.PADDLEOCR_API_URL || defaultEndpoint)
  if (endpoint.origin !== 'https://ai.api.nvidia.com' || endpoint.username || endpoint.password) {
    throw Error('PADDLEOCR_API_URL must point to ai.api.nvidia.com.')
  }

  const headers = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    Authorization: 'Bearer ' + token,
  }
  let response
  try {
    response = await request(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        input: [{ type: 'image_url', url: 'data:image/jpeg;base64,' + image.toString('base64') }],
      }),
      redirect: 'error',
      signal,
    })
    while (response.status === 202) {
      const requestId = response.headers.get('NVCF-REQID')
      await response.body?.cancel()
      if (!/^[a-f\d-]{36}$/i.test(requestId ?? '')) throw Error('Missing request ID')
      await delay(1200, undefined, { signal })
      response = await request(new URL('/v1/v2/nvcf/pexec/status/' + requestId, endpoint), {
        headers,
        signal,
        redirect: 'error',
      })
    }
  } catch (error) {
    if (signal.aborted) throw error
    throw Error('Could not complete the request to PaddleOCR on NVIDIA NIM.')
  }

  if (!response.ok) {
    await response.body?.cancel()
    if ([401, 403].includes(response.status))
      throw Error('NVIDIA rejected the key or model access. Check .env.ocr.')
    if (response.status === 404) throw Error('NVIDIA returned 404 for the PaddleOCR endpoint.')
    if (response.status === 429) throw Error('NVIDIA is rate limiting OCR. Try again shortly.')
    throw Error('PaddleOCR returned an error (' + response.status + '). Try a clearer PDF.')
  }

  const result = await response.json()
  const detections = result?.data?.[0]?.text_detections
  if (!Array.isArray(detections)) throw Error('PaddleOCR returned an unexpected response.')
  return detections
}
